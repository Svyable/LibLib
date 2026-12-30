-- SPDX-License-Identifier: 0BSD
import Std

/-!
# Opposite certificates for dependency lock packing

A vertex represents one consumer. Distinct vertices sharing a block must
agree on a requested Boolean relation. With false meaning no collision,
a false packing is a jointly admissible cohort and a false cover gives
enough environments to house everyone. A true packing is an obstruction
to using fewer environments. A true cover caps the size of any cohort.

Check all ordered pairs. The bounds need neither symmetry nor transitivity.
Covers can overlap. Equal witness sizes certify both optima when available.
The existence of a tight pair is not assumed for arbitrary graphs.
-/

set_option autoImplicit false

namespace LibLib.LockPacking

variable (c : Nat → Nat → Bool) (b : Bool)

/-- Every pair of distinct members has the indicated relation. -/
def uniform (xs : List Nat) : Bool :=
  xs.all fun x => xs.all fun y => if x = y then true else decide (c x y = b)

/-- Each selected vertex can contribute at most once. -/
def packing (vertices xs : List Nat) : Bool :=
  decide xs.Nodup && decide (xs ⊆ vertices) && uniform c b xs

/-- Every vertex appears in at least one uniform block. -/
def cover (vertices : List Nat) (blocks : List (List Nat)) : Bool :=
  (blocks.all fun s => decide (s ⊆ vertices) && uniform c b s) &&
  vertices.all fun x => blocks.any fun s => decide (x ∈ s)

theorem uniform_iff (xs : List Nat) :
    uniform c b xs = true ↔ ∀ x ∈ xs, ∀ y ∈ xs, x ≠ y → c x y = b := by
  unfold uniform
  constructor
  · intro h x hx y hy hne
    have hxy := List.all_eq_true.mp (List.all_eq_true.mp h x hx) y hy
    rw [ite_eq_right hne] at hxy
    exact of_decide_eq_true hxy
  · intro h
    apply List.all_eq_true.mpr
    intro x hx
    apply List.all_eq_true.mpr
    intro y hy
    by_cases he : x = y
    · rw [ite_eq_left he]
    · rw [ite_eq_right he]
      exact decide_eq_true (h x hx y hy he)

theorem packing_iff (vertices xs : List Nat) :
    packing c b vertices xs = true ↔
      (xs.Nodup ∧ xs ⊆ vertices) ∧
      ∀ x ∈ xs, ∀ y ∈ xs, x ≠ y → c x y = b := by
  simp only [packing, Bool.and_eq_true, decide_eq_true_eq, uniform_iff]

theorem cover_iff (vertices : List Nat) (blocks : List (List Nat)) :
    cover c b vertices blocks = true ↔
      (∀ s ∈ blocks, s ⊆ vertices ∧
        ∀ x ∈ s, ∀ y ∈ s, x ≠ y → c x y = b) ∧
      ∀ x ∈ vertices, ∃ s ∈ blocks, x ∈ s := by
  simp only [cover, Bool.and_eq_true, List.all_eq_true, List.any_eq_true,
    decide_eq_true_eq, uniform_iff]

/-- Each selected vertex consumes a different block, even if other
vertices occur repeatedly or some blocks are redundant. -/
private theorem count_blocks (xs : List Nat) (blocks : List (List Nat))
    (nd : xs.Nodup)
    (hits : ∀ x ∈ xs, ∃ s ∈ blocks, x ∈ s)
    (sep : ∀ x ∈ xs, ∀ y ∈ xs, x ≠ y → ∀ s ∈ blocks, x ∈ s → y ∈ s → False) :
    xs.length ≤ blocks.length := by
  induction xs generalizing blocks with
  | nil => exact Nat.zero_le _
  | cons x xs ih =>
    obtain ⟨fresh, tail⟩ := List.nodup_cons.mp nd
    obtain ⟨s, hs, hx⟩ := hits x List.mem_cons_self
    have lt : (blocks.filter fun t => t != s).length < blocks.length :=
      List.length_filter_lt_length_iff_exists.mpr ⟨s, hs, by simp⟩
    have le : xs.length ≤ (blocks.filter fun t => t != s).length := by
      apply ih _ tail
      · intro y hy
        have hy' := List.mem_cons_of_mem x hy
        obtain ⟨t, ht, hyt⟩ := hits y hy'
        have hxy : x ≠ y := fun he => fresh (he.symm ▸ hy)
        have ne : t ≠ s := by
          rintro rfl
          exact sep x List.mem_cons_self y hy' hxy _ ht hx hyt
        exact ⟨t, List.mem_filter.mpr ⟨ht, by simp [ne]⟩, hyt⟩
      · intro y hy z hz hne t ht
        exact sep y (List.mem_cons_of_mem x hy) z (List.mem_cons_of_mem x hz)
          hne t (List.mem_filter.mp ht).1
    simp only [List.length_cons]
    omega

/-- Weak duality in either direction. -/
theorem packing_le_cover {vertices xs : List Nat} {blocks : List (List Nat)}
    (hp : packing c b vertices xs = true)
    (hc : cover c (!b) vertices blocks = true) :
    xs.length ≤ blocks.length := by
  obtain ⟨⟨nd, sub⟩, same⟩ := (packing_iff c b _ _).mp hp
  obtain ⟨opposite, hits⟩ := (cover_iff c (!b) _ _).mp hc
  apply count_blocks xs blocks nd (fun x hx => hits x (sub hx))
  intro x hx y hy hne s hs hxs hys
  have contra : b = !b := (same x hx y hy hne).symm.trans
    ((opposite s hs).2 x hxs y hys hne)
  cases b <;> simp at contra

/-- A compact, decidable certificate with matching primal and dual sizes. -/
def tight (vertices xs : List Nat) (blocks : List (List Nat)) : Bool :=
  packing c b vertices xs && cover c (!b) vertices blocks &&
    decide (xs.length = blocks.length)

/-- Both witnesses are feasible, attain the same value, and are optimal
even against competing solutions without a matching certificate. -/
def Optimal (vertices xs : List Nat) (blocks : List (List Nat)) : Prop :=
  packing c b vertices xs = true ∧
  cover c (!b) vertices blocks = true ∧
  xs.length = blocks.length ∧
  (∀ ys, packing c b vertices ys = true → ys.length ≤ xs.length) ∧
  (∀ ds, cover c (!b) vertices ds = true → blocks.length ≤ ds.length)

theorem sharp (vertices xs : List Nat) (blocks : List (List Nat))
    (h : tight c b vertices xs blocks = true) :
    Optimal c b vertices xs blocks := by
  simp only [tight, Bool.and_eq_true, decide_eq_true_eq] at h
  obtain ⟨⟨hp, hc⟩, size⟩ := h
  refine ⟨hp, hc, size, ?_, ?_⟩
  · intro ys hy
    rw [size]
    exact packing_le_cover c b hy hc
  · intro ds hd
    rw [← size]
    exact packing_le_cover c b hp hd

end LibLib.LockPacking
