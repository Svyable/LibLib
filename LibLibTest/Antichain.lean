-- SPDX-License-Identifier: 0BSD
import LibLib.Antichain
import LibLibTest.ConsumerLock

namespace LibLibTest.ConsumerLock
open LibLib LibLib.Ledger LibLib.Ledger.Cut LibLibTest.Irrigation

/-- The original irrigation evidence has six support rows but one issuer.
The source inspection alone cannot clear the compiled-use gate. -/
theorem irrigation_summary :
    let p := Policy.both (.need directUse.edge.caller) (.need directUse.edge.callee)
    (p.cuts Evidence.issuer evidence).length = 6 ∧
    p.frontier Evidence.issuer evidence = [["Svyable/lightcone"]] ∧
    promotionCuts Evidence.issuer evidence [directUse]
      (promotionKeys [historical, sourceChecked]) directUse.edge = [[]] := by
  decide +kernel

/-- Positive control with a synthetic compiled observation only. -/
theorem mock_promotion :
    promotionCuts Evidence.issuer evidence [directUse]
      (promotionKeys [mock .compiledBody]) directUse.edge = [["Svyable/lightcone"]] := by
  decide +kernel

/-- The unique shortest cut misses the allowed loss {1,2}, even though
it correctly predicts the minimum cardinality. This budget forbids losing 0. -/
theorem shortest_unsound :
    let cs := prune [[0, 1, 2], [0], [1, 2], [2, 1]]
    cs = [[1, 2], [0]] ∧ Hits cs [1, 2] ∧ ¬ Hits [[0]] [1, 2] := by
  have h : prune [[0, 1, 2], [0], [1, 2], [2, 1]] = [[1, 2], [0]] := by decide
  simp [h, Hits]

/-- The exact-size-two test loses its only witness. It is not downward closed. -/
theorem exact_size_boundary :
    prune [[0, 1], [0]] = [[0]] ∧
      ([[0, 1], [0]].any fun c => c.length == 2) = true ∧
      ((prune [[0, 1], [0]]).any fun c => c.length == 2) = false := by decide

end LibLibTest.ConsumerLock
