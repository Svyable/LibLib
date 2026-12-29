-- SPDX-License-Identifier: 0BSD
import LibLib.ConsumerLock
import LibLibTest.Irrigation

/-!
The actual irrigation source check is historical and source-checked only. No
compiled direct dependency export was published with the bridge. All positive
compiled observations below are synthetic controls, not actual replay receipts.
-/
namespace LibLibTest.ConsumerLock

open LibLib LibLib.Ledger LibLibTest.Irrigation

def evidence := merge (localChecks pump) (localChecks storage)
def historical : UseObservation := ⟨directUse, .historical, lockDigest⟩
def sourceChecked : UseObservation := ⟨directUse, .sourceChecked, lockDigest⟩

/-- Actual historical receipt gate passes, but lacks a compiled-use export. -/
theorem historical_not_promoted :
    HasCrossRepositoryReuseBundle evidence [directUse] directUse.edge ∧
    hasPromotion evidence [directUse] [historical] directUse.edge = false := by
  constructor
  · refine ⟨by decide, by decide, ?_, ?_⟩
    · exact (hasRequiredEvidence_iff _ _).mp (by decide)
    · exact (hasRequiredEvidence_iff _ _).mp (by decide)
  · decide

/-- Source inspection of the actual simp reference is still not compiled export. -/
theorem actual_source_not_promoted :
    hasPromotion evidence [directUse] [historical, sourceChecked] directUse.edge = false := by
  decide

/-- Synthetic observation only; this does not claim the bridge's Lean reader was run. -/
def mock (k : UseKind) : UseObservation :=
  ⟨{directUse with issuer := "synthetic", reference := "synthetic fixture"}, k, lockDigest⟩

theorem synthetic_direct_body_promotes :
    hasPromotion evidence [directUse] [mock .compiledBody] directUse.edge = true := by decide

theorem synthetic_direct_type_promotes :
    hasPromotion evidence [directUse] [mock .compiledType] directUse.edge = true := by decide

theorem synthetic_transitive_import_do_not_promote :
    hasPromotion evidence [directUse] [mock .compiledTransitive, mock .importOnly]
      directUse.edge = false := by decide

/-- The edge key changes when the lock changes, even with identical revision,
module and signature tokens. No claim that these fictional locks exist. -/
def newPump : ArtifactId := {pump with dependencyDigest := "synthetic-new-lock"}
def newStorage : ArtifactId := {storage with dependencyDigest := "synthetic-new-lock"}
def newEdge : ReuseEdge := ⟨newPump, newStorage⟩
def newClaim : ReuseReceipt := ⟨newEdge, "synthetic", "synthetic fixture"⟩

theorem same_source_other_lock_rejected :
    hasPromotion evidence [directUse] [mock .compiledBody] newEdge = false := by decide

/-- Even fictional freshly keyed endpoint receipts and an observation naming the
new edge do not rescue an observation which records the old consumer lock. -/
theorem restamped_edge_wrong_reader_lock_rejected :
    hasPromotion (merge (localChecks newPump) (localChecks newStorage)) [newClaim]
      [⟨newClaim, .compiledBody, lockDigest⟩] newEdge = false := by decide

theorem missing_provider_replay_blocks_even_mock_direct :
    hasPromotion (merge (localChecks pump) [claim storage .build, claim storage .standardAxiomAudit])
      [directUse] [mock .compiledBody] directUse.edge = false := by decide

theorem actual_pilot_partition :
    eligibleEdges evidence [directUse] [sourceChecked] [directUse.edge] = [] ∧
    blockedEdges evidence [directUse] [sourceChecked] [directUse.edge] = [directUse.edge] := by
  decide

theorem mock_positive_partition :
    eligibleEdges evidence [directUse] [mock .compiledBody] [directUse.edge, newEdge] =
      [directUse.edge] ∧
    blockedEdges evidence [directUse] [mock .compiledBody] [directUse.edge, newEdge] =
      [newEdge] := by decide

end LibLibTest.ConsumerLock
