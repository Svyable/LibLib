-- SPDX-License-Identifier: 0BSD
import LibLib.Removal
import LibLibTest.Registry

/-! Synthetic controls only. All identifiers come from the fictional registry fixtures. -/
namespace LibLibTest.Removal

open LibLib LibLib.Ledger LibLibTest.Registry

def caller : ArtifactId := { power with dependencyDigest := crop.dependencyDigest }

def checks (a : ArtifactId) : List Evidence :=
  [receipt a .build "build", receipt a .standardAxiomAudit "audit",
    receipt a .kernelReplay "replay"] ++ allClaims

def trial (a : ArtifactId) : RemovalTrial :=
  let base : RemovalRun := ⟨a, "fixed-proof-and-inputs", [], .pass⟩
  let other := { crop with declaration := "unrelated" }
  ⟨⟨⟨⟨a, crop⟩, "synthetic", "demo"⟩, .compiledBody, a.dependencyDigest⟩,
    base, { base with omitted := [crop], outcome := .missing crop }, base,
    other, { base with omitted := [other] }⟩

def test (t : RemovalTrial) := validRemoval (checks caller) t

theorem repeated_trial_once :
    removalEdges (checks caller) [trial caller, trial caller] = [⟨caller, crop⟩] := by decide

theorem local_removal :
    let localCaller := { caller with library := crop.library }
    validRemoval (checks localCaller) (trial localCaller) = true ∧
    hasPromotion (checks localCaller) [(trial localCaller).observation.receipt]
      [(trial localCaller).observation] ⟨localCaller, crop⟩ = false := by decide

theorem inconclusive_rejected :
    let t := trial caller
    test { t with withoutDonor := { t.withoutDonor with outcome := .timeout } } = false ∧
    test { t with withoutDonor := { t.withoutDonor with outcome := .inconclusive } } = false ∧
    test { t with withoutDonor := { t.withoutDonor with outcome := .pass } } = false := by decide

theorem omitted_set_and_cause_checked :
    let t := trial caller
    test { t with withoutDonor := { t.withoutDonor with omitted := [crop, cropNew] } } = false ∧
    test { t with withoutDonor := { t.withoutDonor with outcome := .missing cropNew } } = false := by
  decide

theorem changes_rejected :
    let t := trial caller
    test { t with withoutDonor := { t.withoutDonor with inputDigest := "altered" } } = false ∧
    test { t with withoutDonor := { t.withoutDonor with caller := power } } = false ∧
    test { t with restored := { t.restored with outcome := .timeout } } = false := by decide

theorem control_required :
    let t := trial caller
    test { t with control := { t.control with outcome := .inconclusive } } = false ∧
    test { t with control := t.baseline } = false ∧
    test { t with controlDonor := crop, control := { t.control with omitted := [crop] } } =
      false := by decide

theorem body_and_lock_required :
    let t := trial caller
    test { t with observation := { t.observation with kind := .compiledType } } = false ∧
    test { t with observation := { t.observation with kind := .compiledTransitive } } = false ∧
    test { t with observation := { t.observation with consumerLock := "other" } } = false := by
  decide

theorem wrong_replay_rejected :
    validRemoval [receipt caller .build "b", receipt caller .standardAxiomAudit "a",
      receipt power .kernelReplay "other-lock", build, audit, replay] (trial caller) = false := by
  decide

end LibLibTest.Removal
