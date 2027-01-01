-- SPDX-License-Identifier: 0BSD
import LibLib.ConsumerLock

/-!
# Declaration-level removal receipts

An adapter checks one fixed proof before, during and after removing the donor.
A separate run omits an unrelated declaration and must still pass.
The register checks agreement of reports,
leaving authentication, digest calculation and kernel execution to the adapter.
This records dependence of a particular proof, with no claim that a different
proof could not succeed or that a different repository implies a new author.
-/

namespace LibLib

/-- Report a missing donor only if the target type still checks and the
kernel rejects the proof because the named declaration is unavailable. -/
inductive RemovalOutcome where
  | pass
  | missing (donor : ArtifactId)
  | timeout
  | inconclusive
  deriving DecidableEq, Repr

/-- The input digest binds the unchanged proof and fixed environment before
applying the explicitly listed omissions. -/
structure RemovalRun where
  caller : ArtifactId
  inputDigest : String
  omitted : List ArtifactId
  outcome : RemovalOutcome
  deriving DecidableEq, Repr

/-- Keep the four runs together so partial reports cannot jointly pass. -/
structure RemovalTrial where
  observation : UseObservation
  baseline : RemovalRun
  withoutDonor : RemovalRun
  restored : RemovalRun
  controlDonor : ArtifactId
  control : RemovalRun
  deriving Repr

namespace Ledger

/-- Equality of entire run records rules out changes of caller, proof digest,
omission set or outcome. The restoration must reproduce the baseline. -/
def ControlledRemoval (t : RemovalTrial) : Prop :=
  let e := t.observation.receipt.edge
  let d := t.baseline.inputDigest
  d ≠ "" ∧ e.caller ≠ e.callee ∧ e.caller.toolchain = e.callee.toolchain ∧
  t.baseline = ⟨e.caller, d, [], .pass⟩ ∧
  t.withoutDonor = ⟨e.caller, d, [e.callee], .missing e.callee⟩ ∧
  t.restored = t.baseline ∧
  t.controlDonor.declaration ≠ e.callee.declaration ∧
  t.controlDonor.declaration ≠ e.caller.declaration ∧
  t.controlDonor.dependencyDigest = e.caller.dependencyDigest ∧
  t.controlDonor.toolchain = e.caller.toolchain ∧
  t.control = ⟨e.caller, d, [t.controlDonor], .pass⟩

instance (t : RemovalTrial) : Decidable (ControlledRemoval t) := by
  unfold ControlledRemoval
  infer_instance

/-- A type-only dependency cannot witness use inside a proof. Both endpoints
require a build, a standard axiom audit and a kernel replay at their exact keys. -/
def ValidRemoval (xs : List Evidence) (t : RemovalTrial) : Prop :=
  let e := t.observation.receipt.edge
  ControlledRemoval t ∧ t.observation.kind = .compiledBody ∧
  Qualifies t.observation e ∧
  HasRequiredEvidence xs e.caller ∧ HasRequiredEvidence xs e.callee

def validRemoval (xs : List Evidence) (t : RemovalTrial) : Bool :=
  let e := t.observation.receipt.edge
  decide (ControlledRemoval t) && decide (t.observation.kind = .compiledBody) &&
  qualifies t.observation e &&
  hasRequiredEvidence xs e.caller && hasRequiredEvidence xs e.callee

theorem validRemoval_iff (xs : List Evidence) (t : RemovalTrial) :
    validRemoval xs t = true ↔ ValidRemoval xs t := by
  simp [validRemoval, ValidRemoval, qualifies_iff, hasRequiredEvidence_iff, and_assoc]

/-- A timeout, an unrelated error and a surviving proof all fail this gate. -/
theorem invalid_of_other_outcome {xs : List Evidence} {t : RemovalTrial}
    (h : t.withoutDonor.outcome ≠ .missing t.observation.receipt.edge.callee) :
    ¬ ValidRemoval xs t := by
  intro ht
  exact h (congrArg RemovalRun.outcome ht.1.2.2.2.2.1)

/-- Every cross-repository removal receipt also meets the original compiled
promotion gate. Within-repository dependence is tracked separately. -/
theorem promotion_of_removal_iff {xs : List Evidence} {t : RemovalTrial}
    (ht : ValidRemoval xs t) :
    HasPromotion xs [t.observation.receipt] [t.observation] t.observation.receipt.edge ↔
      t.observation.receipt.edge.caller.library ≠ t.observation.receipt.edge.callee.library := by
  constructor
  · exact fun h => h.1.1
  · intro h
    exact ⟨⟨h, (mem_distinctReuseEdges _ _).mpr ⟨_, List.mem_singleton_self _, rfl⟩,
        ht.2.2.2⟩, ⟨_, List.mem_singleton_self _, ht.2.2.1⟩⟩

/-- Count each exact edge once, even with several successful trials or issuers. -/
def removalEdges (xs : List Evidence) (ts : List RemovalTrial) : List ReuseEdge :=
  distinctReuseEdges ((ts.filter (validRemoval xs)).map fun t => t.observation.receipt)

theorem removalEdges_nodup (xs : List Evidence) (ts : List RemovalTrial) :
    (removalEdges xs ts).Nodup :=
  distinctReuseEdges_nodup _

theorem mem_removalEdges (xs : List Evidence) (ts : List RemovalTrial) (e : ReuseEdge) :
    e ∈ removalEdges xs ts ↔
      ∃ t ∈ ts, ValidRemoval xs t ∧ t.observation.receipt.edge = e := by
  simp [removalEdges, distinctReuseEdges, mem_dedup, List.mem_map, List.mem_filter,
    validRemoval_iff, and_assoc]

end Ledger
end LibLib
