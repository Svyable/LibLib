-- SPDX-License-Identifier: 0BSD
import LibLib.Quorum

open LibLib.Ledger

example : Reliable [0, 1, 2, 3, 4] 1 2 1 (quorum [0, 1, 2, 3, 4] 1) :=
  quorum_reliable (by decide) (by decide)

example : ¬ ∃ f, Reliable [0, 1, 2, 3] 1 2 1 f := by
  rw [reliable_iff (by decide)]
  decide

example : quorum [0, 1, 2, 3, 4] 1 [0] (fun d => decide (3 ≤ d)) = true := by decide

example : quorum [0, 1, 2, 3, 4] 1 [0] (fun d => decide (d ≤ 1)) = false := by decide

#print axioms LibLib.Ledger.reliable_required_iff
#print axioms LibLib.Ledger.quorum_reliable
#print axioms LibLib.Ledger.reliable_bound
