-- SPDX-License-Identifier: 0BSD
import LibLib.LockModel
import LibLib.LockFrontier

set_option autoImplicit false
namespace LibLibTest.Locks
open LibLib.LockPacking LibLib.LockFrontier

/-- Two disjoint conflict edges. -/
def graph (x y : Nat) : Bool := decide (x / 2 = y / 2 ∧ x ≠ y)

theorem maxCohort : Optimal graph false [0,1,2,3] [0,2] [[0,1],[2,3]] :=
  sharp _ _ _ _ _ (by decide)

theorem minEnvironments : Optimal graph true [0,1,2,3] [0,1] [[0,2],[1,3]] :=
  sharp _ _ _ _ _ (by decide)

example : tight graph false [0,1] [0,0] [[0],[1]] = false := by decide
example : tight graph true [0,1] [0] [[0]] = false := by decide
example : uniform (fun a b => decide (a > b)) false [0,1] = false := by decide
example : tight graph false [] [] [] = true := by decide
example : solve graph (fun _ => 1) [0,1,2,3] = [0,2] := by decide
example : solve graph (fun x => if x = 1 then 8 else 1) [0,1,2,3] = [1,2] := by decide

/-- Five-cycle. Two colors fail although no three vertices form a clique. -/
def cycle (i j : Fin 5) : Bool :=
  decide ((i.val + 1) % 5 = j.val ∨ (j.val + 1) % 5 = i.val)

theorem triangleFree : ∀ i j k : Fin 5,
    cycle i j = true → cycle j k = true → cycle k i = false := by decide

theorem twoFail (f : Fin 5 → Bool)
    (proper : ∀ i j, cycle i j = true → f i ≠ f j) : False := by
  have a := proper 0 1 (by decide)
  have b := proper 1 2 (by decide)
  have c := proper 2 3 (by decide)
  have d := proper 3 4 (by decide)
  have e := proper 4 0 (by decide)
  have odd : ∀ p q r s t : Bool, p ≠ q → q ≠ r → r ≠ s → s ≠ t → t ≠ p → False :=
    by
      intro p q r s t
      cases p <;> cases q <;> cases r <;> cases s <;> cases t <;> decide
  exact odd _ _ _ _ _ a b c d e

theorem threeWork : ∀ i j : Fin 5, cycle i j = true →
    (i.val % 3) ≠ (j.val % 3) := by decide

end LibLibTest.Locks
