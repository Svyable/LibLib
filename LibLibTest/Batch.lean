-- SPDX-License-Identifier: 0BSD
import LibLib.Batch

/-! Sharpness by the odd and nonempty even subsets of k+1 roots. -/
namespace LibLib.Batch.Parity
abbrev Rows := List (Row Nat)

def lift (b : Bool) (xs : Rows) : Rows :=
  xs.map fun r => (fun i => match i with | 0 => b | n+1 => r.1 n, r.2)

def dropZero (q : List Nat) := q.filterMap fun i =>
  match i with | 0 => none | n+1 => some n

private theorem any_lift (q : List Nat) (b : Bool) (f : Nat → Bool) :
    q.any (fun i => match i with | 0 => b | n+1 => f n) =
      ((q.contains 0 && b) || (dropZero q).any f) := by
  induction q with
  | nil => rfl
  | cons i q ih =>
    cases i <;> simp [dropZero] at * <;> rw [ih] <;> grind

private theorem shorter (q : List Nat) :
    (dropZero q).length + (if q.contains 0 then 1 else 0) ≤ q.length := by
  induction q with
  | nil => decide
  | cons i q ih => cases i <;> simp [dropZero] at * <;> omega

private theorem eval_lift (q : List Nat) (b : Bool) (xs : Rows) :
    cost (lift b xs) q =
      if q.contains 0 && b then mass xs else cost xs (dropZero q) := by
  induction xs with
  | nil => simp [lift, cost, mass]
  | cons r xs ih =>
    change cost ((_, r.2) :: lift b xs) q = _
    simp only [cost, mass, List.map_cons, List.sum_cons, any_lift] at *
    rw [ih]
    cases h : (q.contains 0 && b) <;> simp

def one : Row Nat := (fun i => i == 0, 1)
def left (x y : Rows) := one :: (lift false x ++ lift true y)
def right (x y : Rows) := lift false y ++ lift true x

private theorem step (x y : Rows) (q : List Nat) (m : mass x = mass y + 1) :
    cost (left x y) q = cost (right x y) q ↔
      q.contains 0 = false ∨ cost x (dropZero q) = cost y (dropZero q) := by
  have app (u v : Rows) : cost (u ++ v) q = cost u q + cost v q := by
    simp [cost, List.sum_append]
  have cons (zs : Rows) : cost (one :: zs) q = (if q.contains 0 then 1 else 0) + cost zs q := by
    simp [cost, one]
  rw [left, right, cons, app, app, eval_lift, eval_lift, eval_lift, eval_lift]
  cases h : q.contains 0 <;> simp <;> omega

/-- Exact obstruction for every audit order, with a unit gap in total mass. -/
theorem sharp (k : Nat) :
    ∃ x y : Rows, x.length = 2^k ∧ y.length + 1 = 2^k ∧ mass x = mass y + 1 ∧
      Agree k x y ∧ ∃ q, q.length = k+1 ∧ cost x q ≠ cost y q := by
  induction k with
  | zero =>
    refine ⟨[one], [], rfl, rfl, rfl, ?_, [0], rfl, by decide⟩
    intro q h
    have : q = [] := by simpa using h
    subst q
    rfl
  | succ k ih =>
    obtain ⟨x, y, hx, hy, m, h, q, len, ne⟩ := ih
    refine ⟨left x y, right x y, ?_, ?_, ?_, ?_, 0 :: q.map Nat.succ, ?_, ?_⟩
    · simp [left, lift, Nat.pow_succ]; omega
    · simp [right, lift, Nat.pow_succ]; omega
    · simp [mass, left, right, lift, one, List.map_map, Function.comp_def, List.sum_append]
      omega
    · intro s hs
      rw [step _ _ _ m]
      cases e : s.contains 0
      · exact .inl rfl
      · have l := shorter s
        rw [e] at l
        exact .inr (h _ (by simp at l; omega))
    · simp [len]
    · rw [Ne, step _ _ _ m]
      have erase : dropZero (0 :: q.map Nat.succ) = q := by
        simp [dropZero, List.filterMap_map, Function.comp_def]
      simp [erase, ne]

/-- Pad with a never-touched row when auditing a universe with unused names. -/
theorem sharp_equal_mass (k : Nat) :
    ∃ x y : Rows, x.length = 2^k ∧ y.length = 2^k ∧ mass x = mass y ∧
      Agree k x y ∧ ∃ q, q.length = k+1 ∧ cost x q ≠ cost y q := by
  obtain ⟨x, y, hx, hy, m, h, q, len, ne⟩ := sharp k
  refine ⟨x, ((fun _ => false), 1) :: y, hx, hy, ?_, ?_, q, len, ?_⟩
  · simp [mass] at *; omega
  · intro s hs
    rw [h s hs]
    simp [cost]
  · simpa [cost] using ne

end LibLib.Batch.Parity
