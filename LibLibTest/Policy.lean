-- SPDX-License-Identifier: 0BSD
import LibLib.Policy
import LibLibTest.Irrigation

namespace LibLibTest.Irrigation
open LibLib LibLib.Ledger

/-- The two endpoints of the real reuse edge share a reporting issuer. -/
theorem shared_endpoint_loss :
    let p := Policy.both (.need directUse.edge.caller) (.need directUse.edge.callee)
    let xs := localChecks pump ++ localChecks storage
    p.canFail Evidence.issuer xs 0 = false ∧ p.canFail Evidence.issuer xs 1 = true := by
  decide +kernel

/-- Synthetic fallback policy. Each build has two private issuers.
Audits and replays share three issuers across both artifacts. -/
private def copies (a : ArtifactId) (i j : String) : List Evidence :=
  [{ claim a .build with issuer := i }, { claim a .build with issuer := j }] ++
    ["x", "y", "z"].flatMap fun s =>
      [{ claim a .standardAxiomAudit with issuer := s }, { claim a .kernelReplay with issuer := s }]

private def leftId : ArtifactId := ⟨⟨"", "", "L"⟩, "", "", "", "", "", ""⟩
private def rightId : ArtifactId := ⟨⟨"", "", "R"⟩, "", "", "", "", "", ""⟩

private def fixture := copies leftId "a" "b" ++ copies rightId "c" "d"

set_option maxRecDepth 8192 in
set_option maxHeartbeats 4000000 in
theorem greedy_fails :
    let p := Policy.either (.need leftId) (.need rightId)
    failureThreshold Evidence.issuer fixture leftId = 2 ∧
    failureThreshold Evidence.issuer fixture rightId = 2 ∧
    (dedup (backing Evidence.issuer fixture leftId .build ++
      backing Evidence.issuer fixture rightId .build)).length = 4 ∧
    p.canFail Evidence.issuer fixture 2 = false ∧
    p.canFail Evidence.issuer fixture 3 = true := by
  decide +kernel

end LibLibTest.Irrigation
