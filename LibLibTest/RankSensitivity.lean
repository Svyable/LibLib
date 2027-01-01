-- SPDX-License-Identifier: 0BSD
import LibLib.RankSensitivity

namespace LibLibTest.RankSensitivity
open LibLib.RankSensitivity

-- Two tied competitors pay separately. The already higher score costs zero.
example : Reachable 10 [10, 12, 10, 3] 3 2 := by rw [reachable_iff]; cbv
example : ¬ Reachable 10 [10, 12, 10, 3] 3 1 := by rw [reachable_iff]; cbv
example : Reachable 10 [11, 10, 8] 1 0 := by rw [reachable_iff]; cbv
example : ¬ Reachable 10 [11, 10, 8] 4 100 := by rw [reachable_iff]; cbv
example : Reachable 0 [] 0 0 := by rw [reachable_iff]; cbv

/-- The first 25 competitor counts in a public LibLib snapshot. Only the
upper bound 1370 matters for all remaining scores. See checks/rank.md. -/
def leaders : List Nat :=
  [10766, 9486, 7398, 7106, 7004, 3921, 3618, 3493, 3484, 3307, 2063,
   2042, 1971, 1942, 1879, 1726, 1689, 1653, 1609, 1486, 1478, 1468,
   1413, 1381, 1370]

/-- A subject with 1435 primary merges can fall to place 26 or worse if
and only if the budget for missing competitor merges is at least 144. -/
theorem place26 (tail : List Nat) (h : ∀ x ∈ tail, x ≤ 1370) (budget : Nat) :
    Reachable 1435 (leaders ++ tail) 25 budget ↔ 144 ≤ budget := by
  have lo : ∀ x ∈ leaders, gap 1435 x ≤ 66 := by decide
  have hi : ∀ x ∈ tail, 66 ≤ gap 1435 x := by
    intro x hx
    have := h x hx
    unfold gap
    omega
  exact cutoff_iff (List.Perm.refl _) lo hi

end LibLibTest.RankSensitivity
