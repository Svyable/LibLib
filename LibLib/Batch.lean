-- SPDX-License-Identifier: 0BSD
import Std

/-!
Sparse batch audits for declaration exports. Each row is a class of declarations
with the same set of target roots and a nonnegative additive cost. A batch pays
once per row that it touches. The mathematics is a weighted Boolean trade
argument, with an adjustment for the unobserved empty class.
-/
namespace LibLib.Batch
variable {α : Type}

abbrev Row (α : Type) := (α → Bool) × Nat

def cost (xs : List (Row α)) (q : List α) : Nat :=
  (xs.map fun r => if q.any r.1 then r.2 else 0).sum

def mass (xs : List (Row α)) := (xs.map Prod.snd).sum

def part (xs : List (Row α)) (a : α) (b : Bool) :=
  xs.filter fun r => r.1 a == b

private theorem split (xs : List (Row α)) (a : α) (q : List α) :
    (part xs a true).length + (part xs a false).length = xs.length ∧
    mass (part xs a true) + mass (part xs a false) = mass xs ∧
    cost xs (a :: q) = mass (part xs a true) + cost (part xs a false) q ∧
    cost xs q = cost (part xs a true) q + cost (part xs a false) q := by
  induction xs with
  | nil => simp [part, mass, cost]
  | cons r xs ih =>
    cases h : r.1 a <;> simp [part, cost, mass, h] at * <;> omega

private theorem single (xs : List (Row α)) (a : α) :
    cost xs [a] = mass (part xs a true) := by
  simpa [cost, List.map_const'] using (split xs a []).2.2.1

def Agree (k : Nat) (xs ys : List (Row α)) :=
  ∀ q : List α, q.length ≤ k → cost xs q = cost ys q

private theorem pivot (xs ys : List (Row α)) (q : List α) (ne : cost xs q ≠ cost ys q) :
    ∃ a t, cost xs t = cost ys t ∧ cost xs (a :: t) ≠ cost ys (a :: t) := by
  induction q with
  | nil => simp [cost, List.map_const'] at ne
  | cons a t ih =>
    by_cases h : cost xs t = cost ys t
    · exact ⟨a, t, h, ne⟩
    · exact ih h

/-- Both sides need at least 2^k rows if total mass is known. Without
that datum, at most one side can save one row. -/
theorem audit_bound {k : Nat} {xs ys : List (Row α)}
    (h : Agree k xs ys) (q : List α) (ne : cost xs q ≠ cost ys q) :
    (2^k ≤ xs.length ∨ 2^k ≤ ys.length) ∧
    2^k ≤ xs.length + 1 ∧ 2^k ≤ ys.length + 1 ∧
    (mass xs = mass ys → 2^k ≤ xs.length ∧ 2^k ≤ ys.length) := by
  induction k generalizing xs ys q with
  | zero =>
    have le (zs : List (Row α)) : cost zs q ≤ mass zs := by
      induction zs with
      | nil => simp [cost, mass]
      | cons r zs ih => simp [cost, mass] at *; split <;> omega
    have lx := le xs
    have ly := le ys
    cases xs <;> cases ys <;> simp [mass] at * <;> omega
  | succ k ih =>
    obtain ⟨a, t, eq, diff⟩ := pivot xs ys q ne
    have m : mass (part xs a true) = mass (part ys a true) := by
      rw [← single, ← single]
      exact h _ (by simp)
    have both (s : List α) (e : cost xs s = cost ys s) :
        (cost (part xs a false) s = cost (part ys a false) s ↔
          cost xs (a :: s) = cost ys (a :: s)) ∧
        (cost (part xs a true) s = cost (part ys a true) s ↔
          cost xs (a :: s) = cost ys (a :: s)) := by
      obtain ⟨_, _, ex, fx⟩ := split xs a s
      obtain ⟨_, _, ey, fy⟩ := split ys a s
      omega
    have low := ih (xs := part xs a false) (ys := part ys a false)
      (fun s hs => (both s (h s (by omega))).1.mpr (h _ (by simp [hs])))
      t (mt (both t eq).1.mp diff)
    have high := (ih (xs := part xs a true) (ys := part ys a true)
      (fun s hs => (both s (h s (by omega))).2.mpr (h _ (by simp [hs])))
      t (mt (both t eq).2.mp diff)).2.2.2 m
    obtain ⟨cx, mx, _⟩ := split xs a t
    obtain ⟨cy, my, _⟩ := split ys a t
    rw [Nat.pow_succ]
    omega

theorem audit_complete {k : Nat} {xs ys : List (Row α)}
    (small : xs.length < 2^k) (small' : ys.length < 2^k)
    (h : Agree k xs ys) (q : List α) : cost xs q = cost ys q := by
  apply Classical.byContradiction
  intro ne
  exact (audit_bound h q ne).1.elim (Nat.not_le.mpr small) (Nat.not_le.mpr small')

/-- Only the proposed index needs a size bound. The original export can
have arbitrarily many rows. -/
theorem audit_one_sided {k : Nat} {xs ys : List (Row α)}
    (small : ys.length + 1 < 2^k) (h : Agree k xs ys) (q : List α) :
    cost xs q = cost ys q := by
  apply Classical.byContradiction
  intro ne
  exact Nat.not_le.mpr small (audit_bound h q ne).2.2.1

/-- With a separate mass check, one extra row is allowed. -/
theorem audit_with_mass {k : Nat} {xs ys : List (Row α)}
    (small : ys.length < 2^k) (m : mass xs = mass ys) (h : Agree k xs ys) (q : List α) :
    cost xs q = cost ys q := by
  apply Classical.byContradiction
  intro ne
  exact Nat.not_le.mpr small ((audit_bound h q ne).2.2.2 m).2

/-- Coalescing equal root incidence vectors preserves arbitrary batches. -/
theorem merge_rows (f : α → Bool) (m n : Nat) (xs : List (Row α)) (q : List α) :
    cost ((f, m) :: (f, n) :: xs) q = cost ((f, m+n) :: xs) q := by
  simp [cost]
  split <;> omega

theorem reorder {xs ys : List (Row α)} (h : xs.Perm ys) (q : List α) :
    cost xs q = cost ys q := by
  induction h with
  | nil => rfl
  | cons _ _ ih => simp [cost] at *; omega
  | swap => simp [cost]; omega
  | trans _ _ a b => exact a.trans b


/-- A signature key can be a bit mask or an exact list of root identifiers.
Payloads retain the identities needed to answer membership queries. -/
abbrev Index (σ β : Type) := List (σ × List β)

variable {σ β : Type} [DecidableEq σ]

def put (s : σ) (d : β) : Index σ β → Index σ β
  | [] => [(s, [d])]
  | (t, ds) :: rest =>
    if s = t then (t, d :: ds) :: rest else (t, ds) :: put s d rest

def pack (key : β → σ) (ds : List β) : Index σ β :=
  ds.foldl (fun acc d => put (key d) d acc) []

def answer (hit : σ → Bool) (idx : Index σ β) : List β :=
  idx.flatMap fun r => if hit r.1 then r.2 else []

private theorem mem_put (hit : σ → Bool) (s : σ) (d z : β) (idx : Index σ β) :
    z ∈ answer hit (put s d idx) ↔ (hit s ∧ z = d) ∨ z ∈ answer hit idx := by
  induction idx with
  | nil => cases e : hit s <;> simp [put, answer, e]
  | cons r rs ih =>
    obtain ⟨t, ds⟩ := r
    by_cases h : s = t
    · subst s
      cases e : hit t <;> simp [put, answer, e]
    · simp only [put, ite_eq_right h, answer, List.flatMap_cons, List.mem_append] at *
      rw [ih, or_left_comm]

/-- Exact declaration identities for any predicate on root signatures.
No Boolean selection policy or bound on batch size is assumed. -/
theorem mem_answer (hit : σ → Bool) (key : β → σ) (ds : List β) (z : β) :
    z ∈ answer hit (pack key ds) ↔ z ∈ ds ∧ hit (key z) := by
  suffices aux : ∀ idx : Index σ β,
      z ∈ answer hit (ds.foldl (fun acc d => put (key d) d acc) idx) ↔
        z ∈ answer hit idx ∨ (z ∈ ds ∧ hit (key z)) by
    simpa [pack, answer] using aux []
  induction ds with
  | nil => simp
  | cons d ds ih =>
    intro idx
    rw [List.foldl_cons, ih, mem_put, List.mem_cons]
    grind

def profile (test : σ → α → Bool) (idx : Index σ β) : List (Row α) :=
  idx.map fun r => (test r.1, r.2.length)

omit [DecidableEq σ] in
theorem cost_eq_length (test : σ → α → Bool) (idx : Index σ β) (q : List α) :
    cost (profile test idx) q = (answer (fun s => q.any (test s)) idx).length := by
  induction idx with
  | nil => rfl
  | cons r rs ih =>
    cases e : q.any (test r.1) <;>
      simp only [cost, profile, answer, List.map_cons, List.sum_cons, e,
        List.flatMap_cons, List.length_append] at * <;> rw [ih] <;> simp

end LibLib.Batch
