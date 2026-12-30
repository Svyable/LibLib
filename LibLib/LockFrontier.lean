-- SPDX-License-Identifier: 0BSD
import Std

/-!
Weighted selection of root revisions in one environment. Each position is an
offer. Supply a duplicate-free root list for one offer per root. The relation
is checked from earlier to later entries, so symmetric collisions model an
undirected conflict graph. No decidable equality on dependency environments
or graph perfection assumption is needed.
-/

set_option autoImplicit false

namespace LibLib.LockFrontier

variable (collision : Nat → Nat → Bool) (weight : Nat → Nat)

/-- No earlier offer collides with a later one. -/
def Compatible (xs : List Nat) : Prop :=
  xs.Pairwise fun a b => collision a b = false

/-- All candidates remaining when the head is kept. -/
def available (x : Nat) (xs : List Nat) : List Nat :=
  xs.filter fun y => !collision x y

/-- Total retained utility. Unit weights recover the cardinality objective. -/
def score : List Nat → Nat
  | [] => 0
  | x :: xs => weight x + score xs

/-- Attainment and optimality relative to this exact input. -/
def Best (xs picked : List Nat) : Prop :=
  picked.Sublist xs ∧ Compatible collision picked ∧
    ∀ other : List Nat, other.Sublist xs → Compatible collision other →
      score weight other ≤ score weight picked

/-- Prefer retaining the earlier offer when scores tie. -/
private def choose (a b : List Nat) : List Nat :=
  if score weight b ≤ score weight a then a else b

private theorem choose_spec (a b : List Nat) :
    (choose weight a b = a ∨ choose weight a b = b) ∧
    score weight a ≤ score weight (choose weight a b) ∧
    score weight b ≤ score weight (choose weight a b) := by
  unfold choose
  split
  · exact ⟨.inl rfl, Nat.le_refl _, by assumption⟩
  · exact ⟨.inr rfl, by omega, Nat.le_refl _⟩

private theorem step (x : Nat) (xs keep skip : List Nat)
    (hk : Best collision weight (available collision x xs) keep)
    (hs : Best collision weight xs skip) :
    Best collision weight (x :: xs) (choose weight (x :: keep) skip) := by
  obtain ⟨winner, geKeep, geSkip⟩ := choose_spec weight (x :: keep) skip
  refine ⟨?_, ?_, ?_⟩
  · rcases winner with e | e <;> rw [e]
    · exact (hk.1.trans List.filter_sublist).cons_cons x
    · exact hs.1.cons x
  · rcases winner with e | e <;> rw [e]
    · refine List.pairwise_cons.mpr ⟨?_, hk.2.1⟩
      intro y hy
      have h := hk.1.subset hy
      unfold available at h
      simpa using (List.mem_filter.mp h).2
    · exact hs.2.1
  · intro other hsub hfree
    rcases List.sublist_cons_iff.mp hsub with h | ⟨ys, rfl, h⟩
    · exact Nat.le_trans (hs.2.2 other h hfree) geSkip
    · obtain ⟨safe, tail⟩ := List.pairwise_cons.mp hfree
      have sub : ys.Sublist (available collision x xs) := by
        unfold available
        refine List.sublist_filter_iff.mpr ⟨ys, h, Eq.symm ?_⟩
        apply List.filter_eq_self.mpr
        intro y hy
        simp [safe y hy]
      exact Nat.le_trans (Nat.add_le_add_left (hk.2.2 ys sub tail) (weight x)) geKeep

/-- Structural fuel bounds recursion depth. If filtering removes nothing,
the two subproblems coincide and the nonnegative head can be kept outright. -/
private def search : Nat → List Nat → List Nat
  | 0, _ => []
  | _ + 1, [] => []
  | n + 1, x :: xs =>
    let rest := available collision x xs
    let keep := x :: search n rest
    if rest = xs then keep else choose weight keep (search n xs)

private theorem empty_best : Best collision weight [] [] := by
  refine ⟨.slnil, List.Pairwise.nil, ?_⟩
  intro other sub _
  have e := List.eq_nil_of_sublist_nil sub
  subst other
  exact Nat.le_refl _

private theorem search_best (n : Nat) (xs : List Nat) (h : xs.length ≤ n) :
    Best collision weight xs (search collision weight n xs) := by
  induction n generalizing xs with
  | zero =>
    have e : xs = [] := List.length_eq_zero_iff.mp (Nat.eq_zero_of_le_zero h)
    subst xs
    exact empty_best collision weight
  | succ n ih =>
    cases xs with
    | nil => exact empty_best collision weight
    | cons x xs =>
      have ht : xs.length ≤ n := Nat.le_of_succ_le_succ h
      have hr : (available collision x xs).length ≤ n :=
        Nat.le_trans (List.length_filter_le _ _) ht
      have opt := step collision weight x xs _ _ (ih _ hr) (ih _ ht)
      rw [search]
      by_cases he : available collision x xs = xs
      · rw [he] at opt
        have le : score weight (search collision weight n xs) ≤
            score weight (x :: search collision weight n xs) :=
          Nat.le_add_left _ _
        rw [choose, ite_eq_left le] at opt
        simp only [ite_eq_left he]
        rw [he]
        exact opt
      · simpa only [ite_eq_right he] using opt

/-- An exact maximum-weight compatible subsequence. -/
def solve (xs : List Nat) : List Nat :=
  search collision weight xs.length xs

theorem solve_best (xs : List Nat) :
    Best collision weight xs (solve collision weight xs) :=
  search_best collision weight xs.length xs (Nat.le_refl _)

theorem solve_score (x : Nat) (xs : List Nat) :
    score weight (solve collision weight (x :: xs)) =
      max (weight x + score weight (solve collision weight (available collision x xs)))
        (score weight (solve collision weight xs)) := by
  let keep := x :: solve collision weight (available collision x xs)
  let skip := solve collision weight xs
  have opt := step collision weight x xs _ _
    (solve_best collision weight (available collision x xs)) (solve_best collision weight xs)
  have out := solve_best collision weight (x :: xs)
  have eq : score weight (solve collision weight (x :: xs)) =
      score weight (choose weight keep skip) :=
    Nat.le_antisymm (opt.2.2 _ out.1 out.2.1) (out.2.2 _ opt.1 opt.2.1)
  rw [eq]
  change score weight (choose weight keep skip) = max (score weight keep) (score weight skip)
  unfold choose
  split
  · exact (Nat.max_eq_left (by assumption)).symm
  · exact (Nat.max_eq_right (by omega)).symm

/-- When the input is already compatible the solver preserves every offer,
including zero-weight ones. -/
theorem solve_all (xs : List Nat) (h : Compatible collision xs) :
    solve collision weight xs = xs := by
  induction xs with
  | nil => rfl
  | cons x xs ih =>
    obtain ⟨safe, tail⟩ := List.pairwise_cons.mp h
    have e : available collision x xs = xs := by
      unfold available
      apply List.filter_eq_self.mpr
      intro y hy
      simp [safe y hy]
    unfold solve
    rw [List.length_cons, search]
    simp only [ite_eq_left e]
    rw [e]
    exact congrArg (List.cons x) (ih tail)

end LibLib.LockFrontier
