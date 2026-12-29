-- SPDX-License-Identifier: 0BSD
import LibLib.FailureDomains
import LibLibTest.Irrigation

namespace LibLibTest.Irrigation
open LibLib LibLib.Ledger

/-- The existing bridge fixture has one issuer for every required kind. -/
theorem pump_threshold : failureThreshold Evidence.issuer
    (merge (localChecks pump) (localChecks storage)) pump = 1 := by decide

/-- Synthetic mirrors change every reference while preserving the issuer. -/
def mirrors := (localChecks pump).map fun r => { r with reference := "mirror" }

theorem mirror_control :
    (merge (localChecks pump) mirrors).length = 6 ∧
    failureThreshold Evidence.issuer (merge (localChecks pump) mirrors) pump = 1 ∧
    failureThreshold Evidence.reference (merge (localChecks pump) mirrors) pump = 2 := by
  decide

/-- A different issuer for all three checks makes the bound two under that model. -/
theorem second_issuer :
    failureThreshold Evidence.issuer
      (merge (localChecks pump) (mirrors.map fun r => { r with issuer := "second" })) pump = 2 := by
  decide

end LibLibTest.Irrigation
