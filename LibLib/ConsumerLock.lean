/-
Copyright (c) 2026 Sven Hardy Benson.
SPDX-License-Identifier: 0BSD
-/
import LibLib.Registry

/-! # Exact consumer-lock reuse promotion

A source occurrence and a historical receipt are not compiled direct dependency
exports. This layer consumes adapter-supplied observations; it does not inspect
a Lean environment, validate hashes, or authenticate issuers. A compiled
observation must refer to both endpoints in the same consumer lock environment.
Direct type and value references qualify; transitive and import-only references
do not. The existing receipt bundle is still required.
-/

namespace LibLib

/-- Strength and kind of reported use. A compiled export of a wrapper may
report a transitive dependency, which cannot be promoted as a direct edge. -/
inductive UseKind where
  | historical
  | sourceChecked
  | compiledType
  | compiledBody
  | compiledTransitive
  | importOnly
  deriving DecidableEq, Repr

/-- An observation from a source check or compiled dependency reader.
The consumer lock is the dependency digest of the environment in which the
reader checked the declaration. It is a claimed digest, not a trusted hash. -/
structure UseObservation where
  receipt : ReuseReceipt
  kind : UseKind
  consumerLock : String
  deriving DecidableEq, Repr

namespace Ledger

/-- Only an actual reported immediate type/body reference qualifies. -/
def DirectKind (k : UseKind) : Prop :=
  k = .compiledType ∨ k = .compiledBody

/-- The exact edge and consumer lock, including the imported declaration's
evaluation environment, must match. -/
def Qualifies (w : UseObservation) (e : ReuseEdge) : Prop :=
  w.receipt.edge = e ∧
  w.consumerLock = e.caller.dependencyDigest ∧
  w.consumerLock = e.callee.dependencyDigest ∧ DirectKind w.kind

def qualifies (w : UseObservation) (e : ReuseEdge) : Bool :=
  decide (w.receipt.edge = e ∧
    w.consumerLock = e.caller.dependencyDigest ∧
    w.consumerLock = e.callee.dependencyDigest ∧
    (w.kind = .compiledType ∨ w.kind = .compiledBody))

theorem qualifies_iff (w : UseObservation) (e : ReuseEdge) :
    qualifies w e = true ↔ Qualifies w e := by
  simp [qualifies, Qualifies, DirectKind]

/-- Existence of a qualifying exact compiled direct observation. -/
def HasCompiledDirect (ws : List UseObservation) (e : ReuseEdge) : Prop :=
  ∃ w, w ∈ ws ∧ Qualifies w e

def hasCompiledDirect (ws : List UseObservation) (e : ReuseEdge) : Bool :=
  ws.any (fun w => qualifies w e)

theorem hasCompiledDirect_iff (ws : List UseObservation) (e : ReuseEdge) :
    hasCompiledDirect ws e = true ↔ HasCompiledDirect ws e := by
  simp [hasCompiledDirect, HasCompiledDirect, List.any_eq_true, qualifies_iff]

/-- Promotion adds an exact compiled-dependency observation to the original
cross-repository receipt gate. This remains a claim-completeness check. -/
def HasPromotion (xs : List Evidence) (rs : List ReuseReceipt)
    (ws : List UseObservation) (e : ReuseEdge) : Prop :=
  HasCrossRepositoryReuseBundle xs rs e ∧ HasCompiledDirect ws e

def hasPromotion (xs : List Evidence) (rs : List ReuseReceipt)
    (ws : List UseObservation) (e : ReuseEdge) : Bool :=
  decide (e.caller.library ≠ e.callee.library) &&
  decide (e ∈ distinctReuseEdges rs) &&
  hasRequiredEvidence xs e.caller &&
  hasRequiredEvidence xs e.callee &&
  hasCompiledDirect ws e

theorem hasPromotion_iff (xs : List Evidence) (rs : List ReuseReceipt)
    (ws : List UseObservation) (e : ReuseEdge) :
    hasPromotion xs rs ws e = true ↔ HasPromotion xs rs ws e := by
  simp [hasPromotion, HasPromotion, HasCrossRepositoryReuseBundle,
    Bool.and_eq_true_iff, hasRequiredEvidence_iff, hasCompiledDirect_iff, and_assoc]

/-- Gate monotonicity under arbitrary inclusion, not just a specific merger. -/
theorem covers_mono {xs ys : List Evidence} (h : ∀ v, v ∈ xs → v ∈ ys)
    {a : ArtifactId} {k : EvidenceKind} (hc : Covers xs a k) : Covers ys a k := by
  obtain ⟨v, hv, ha, hk⟩ := hc
  exact ⟨v, h v hv, ha, hk⟩

theorem required_mono {xs ys : List Evidence} (h : ∀ v, v ∈ xs → v ∈ ys)
    {a : ArtifactId} (hc : HasRequiredEvidence xs a) : HasRequiredEvidence ys a :=
  ⟨covers_mono h hc.1, covers_mono h hc.2.1, covers_mono h hc.2.2⟩

theorem promotion_mono {xs ys : List Evidence} {rs ss : List ReuseReceipt}
    {ws vs : List UseObservation} {e : ReuseEdge}
    (hx : ∀ v, v ∈ xs → v ∈ ys) (hr : ∀ v, v ∈ rs → v ∈ ss)
    (hw : ∀ v, v ∈ ws → v ∈ vs) (h : HasPromotion xs rs ws e) :
    HasPromotion ys ss vs e := by
  obtain ⟨v, hv, hve⟩ := (mem_distinctReuseEdges rs e).mp h.1.2.1
  obtain ⟨w, hw', hwe⟩ := h.2
  exact ⟨⟨h.1.1, (mem_distinctReuseEdges ss e).mpr ⟨v, hr v hv, hve⟩,
    required_mono hx h.1.2.2.1, required_mono hx h.1.2.2.2⟩,
    ⟨w, hw w hw', hwe⟩⟩

/-- If the reader ran under a different consumer lock, no such observation
can promote the edge, regardless of the receipt bundle. -/
theorem not_promotion_of_wrong_lock (xs : List Evidence) (rs : List ReuseReceipt)
    (ws : List UseObservation) (e : ReuseEdge)
    (h : ∀ w, w ∈ ws → w.consumerLock ≠ e.caller.dependencyDigest) :
    ¬ HasPromotion xs rs ws e := by
  rintro ⟨_, w, hw, hq⟩
  exact h w hw hq.2.1

theorem not_promotion_of_no_direct_kind (xs : List Evidence) (rs : List ReuseReceipt)
    (ws : List UseObservation) (e : ReuseEdge)
    (h : ∀ w, w ∈ ws → ¬ DirectKind w.kind) :
    ¬ HasPromotion xs rs ws e := by
  rintro ⟨_, w, hw, hq⟩
  exact h w hw hq.2.2.2

/-- These lists partition the supplied candidate edges by the exact gate.
They preserve input multiplicity; use distinctReuseEdges upstream if counts
should be distinct. -/
def eligibleEdges (xs : List Evidence) (rs : List ReuseReceipt)
    (ws : List UseObservation) (es : List ReuseEdge) : List ReuseEdge :=
  es.filter (hasPromotion xs rs ws)

def blockedEdges (xs : List Evidence) (rs : List ReuseReceipt)
    (ws : List UseObservation) (es : List ReuseEdge) : List ReuseEdge :=
  es.filter (fun e => !(hasPromotion xs rs ws e))

theorem mem_eligibleEdges (xs : List Evidence) (rs : List ReuseReceipt)
    (ws : List UseObservation) (es : List ReuseEdge) (e : ReuseEdge) :
    e ∈ eligibleEdges xs rs ws es ↔ e ∈ es ∧ HasPromotion xs rs ws e := by
  simp [eligibleEdges, List.mem_filter, hasPromotion_iff]

theorem mem_blockedEdges (xs : List Evidence) (rs : List ReuseReceipt)
    (ws : List UseObservation) (es : List ReuseEdge) (e : ReuseEdge) :
    e ∈ blockedEdges xs rs ws es ↔ e ∈ es ∧ ¬ HasPromotion xs rs ws e := by
  have hn (b : Bool) : (!b) = true ↔ ¬ b = true := by
    cases b <;> decide
  rw [blockedEdges, List.mem_filter, hn, hasPromotion_iff]

theorem partition_membership (xs : List Evidence) (rs : List ReuseReceipt)
    (ws : List UseObservation) (es : List ReuseEdge) (e : ReuseEdge) :
    e ∈ es ↔ e ∈ eligibleEdges xs rs ws es ∨ e ∈ blockedEdges xs rs ws es := by
  rw [mem_eligibleEdges, mem_blockedEdges]
  constructor
  · intro he
    by_cases h : HasPromotion xs rs ws e
    · exact Or.inl ⟨he, h⟩
    · exact Or.inr ⟨he, h⟩
  · rintro (h | h) <;> exact h.1

theorem partition_disjoint (xs : List Evidence) (rs : List ReuseReceipt)
    (ws : List UseObservation) (es : List ReuseEdge) (e : ReuseEdge) :
    ¬ (e ∈ eligibleEdges xs rs ws es ∧ e ∈ blockedEdges xs rs ws es) := by
  rw [mem_eligibleEdges, mem_blockedEdges]
  intro h
  exact h.2.2 h.1.2

end Ledger
end LibLib
