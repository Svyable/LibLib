-- SPDX-License-Identifier: 0BSD
import Init

/-!
# Sharp rank sensitivity to missing receipts

Fix the subject's score and the cohort. A row contains a competitor's current
score and a hypothetical count of additional eligible receipts. Each receipt
increments exactly one competitor's score by one. Equal scores share a place.
The permutation condition preserves multiplicities, even when scores coincide.

The sum of the first k gaps is both attainable and a lower bound. The lower
bound uses a single price p. Each competitor requires at least p units to pass
the subject, counting both new receipts and the discount (p - gap)₊. At the
cutoff price this bound is exact. Nothing here estimates missingness or changes
how an actual receipt is counted.
-/

namespace LibLib.RankSensitivity

/-- One increment beyond a tie is required. Already higher scores cost zero. -/
def gap (subject score : Nat) : Nat := subject + 1 - score

/-- Count competitors strictly ahead after the increments. Rank is one more. -/
def ahead (subject : Nat) (rows : List (Nat × Nat)) : Nat :=
  (rows.filter (fun r => decide (subject < r.1 + r.2))).length

def spent (rows : List (Nat × Nat)) : Nat := (rows.map Prod.snd).sum

def discount (subject price : Nat) (scores : List Nat) : Nat :=
  (scores.map (fun score => price - gap subject score)).sum

/-- Can at most budget new receipts put at least k competitors ahead? -/
def Reachable (subject : Nat) (scores : List Nat) (k budget : Nat) : Prop :=
  ∃ rows : List (Nat × Nat), (rows.map Prod.fst).Perm scores ∧
    k ≤ ahead subject rows ∧ spent rows ≤ budget

private theorem discount_perm {xs ys : List Nat} (subject price : Nat) (h : xs.Perm ys) :
    discount subject price xs = discount subject price ys := by
  induction h with
  | nil => rfl
  | cons x h ih => simp only [discount, List.map_cons, List.sum_cons] at *; rw [ih]
  | swap x y xs => simp only [discount, List.map_cons, List.sum_cons]; omega
  | trans _ _ h₁ h₂ => exact h₁.trans h₂

private theorem price_bound (subject price : Nat) (rows : List (Nat × Nat)) :
    ahead subject rows * price ≤ spent rows + discount subject price (rows.map Prod.fst) := by
  induction rows with
  | nil => simp [ahead]
  | cons r rows ih =>
    simp only [ahead, spent, discount, List.map_cons, List.sum_cons, List.filter_cons,
      decide_eq_true_eq] at *
    split
    · rw [List.length_cons, Nat.succ_mul]
      unfold gap at *
      omega
    · omega

/-- Any price certifies a lower bound on the budget, even without sorting. -/
theorem Reachable.bound {subject k budget : Nat} {scores : List Nat}
    (h : Reachable subject scores k budget) (price : Nat) :
    k * price ≤ budget + discount subject price scores := by
  obtain ⟨rows, perm, count, cost⟩ := h
  have hp := price_bound subject price rows
  rw [discount_perm subject price perm] at hp
  have := Nat.mul_le_mul_right price count
  omega

private theorem prefix_paid (subject price : Nat) (xs : List Nat)
    (h : ∀ x ∈ xs, gap subject x ≤ price) :
    (xs.map (gap subject)).sum + discount subject price xs = xs.length * price := by
  induction xs with
  | nil => simp [discount]
  | cons x xs ih =>
    have h₁ := h x (by simp)
    have h₂ := ih (fun y hy => h y (List.mem_cons_of_mem _ hy))
    simp only [discount, List.map_cons, List.sum_cons, List.length_cons, Nat.succ_mul] at *
    omega

private theorem suffix_free (subject price : Nat) (ys : List Nat)
    (h : ∀ y ∈ ys, price ≤ gap subject y) :
    discount subject price ys = 0 := by
  induction ys with
  | nil => rfl
  | cons y ys ih =>
    have h₁ := h y (by simp)
    have h₂ := ih (fun z hz => h z (List.mem_cons_of_mem _ hz))
    simp only [discount, List.map_cons, List.sum_cons] at *
    omega

private theorem attain (subject : Nat) (xs ys : List Nat) :
    Reachable subject (xs ++ ys) xs.length (xs.map (gap subject)).sum := by
  let pay := fun x => (x, gap subject x)
  let skip := fun x : Nat => (x, 0)
  refine ⟨xs.map pay ++ ys.map skip, ?_, ?_, ?_⟩
  · simp [pay, skip, Function.comp_def]
  · have paid : (xs.map pay).filter (fun r => decide (subject < r.1 + r.2)) = xs.map pay := by
      apply List.filter_eq_self.mpr
      intro r hr
      obtain ⟨x, _, rfl⟩ := List.mem_map.mp hr
      apply decide_eq_true
      change subject < x + gap subject x
      unfold gap
      omega
    simp only [ahead, List.filter_append, paid, List.length_append, List.length_map]
    omega
  · have hz : ((ys.map skip).map Prod.snd).sum = 0 := by
      induction ys with
      | nil => rfl
      | cons y ys ih => simp only [List.map_cons, List.sum_cons, ih, skip, Nat.zero_add]
    rw [spent, List.map_append, List.sum_append, hz, Nat.add_zero, List.map_map]
    exact Nat.le_refl _

/-- An unordered partition with a common cutoff certifies the exact cost.
The input can be in any order. Equal boundary scores may lie on either side. -/
theorem cutoff_iff {subject price budget : Nat} {scores xs ys : List Nat}
    (perm : (xs ++ ys).Perm scores)
    (lo : ∀ x ∈ xs, gap subject x ≤ price)
    (hi : ∀ y ∈ ys, price ≤ gap subject y) :
    Reachable subject scores xs.length budget ↔ (xs.map (gap subject)).sum ≤ budget := by
  constructor
  · intro h
    have hp := h.bound price
    have disc : discount subject price scores = discount subject price xs := by
      rw [← discount_perm subject price perm]
      unfold discount
      rw [List.map_append, List.sum_append, show
        (ys.map (fun score => price - gap subject score)).sum = 0 from
          suffix_free subject price ys hi, Nat.add_zero]
    rw [disc, ← prefix_paid subject price xs lo] at hp
    omega
  · intro h
    obtain ⟨rows, order, count, cost⟩ := attain subject xs ys
    exact ⟨rows, order.trans perm, count, Nat.le_trans cost h⟩

def descending (scores : List Nat) : List Nat :=
  scores.mergeSort (fun x y => decide (y ≤ x))

/-- The k least expensive strict overtakes. Only meaningful for k ≤ scores.length. -/
def cost (subject : Nat) (scores : List Nat) (k : Nat) : Nat :=
  (((descending scores).take k).map (gap subject)).sum

private theorem split_price (subject : Nat) (xs ys : List Nat)
    (order : (xs ++ ys).Pairwise (fun x y => y ≤ x)) :
    ∃ price, (∀ x ∈ xs, gap subject x ≤ price) ∧ (∀ y ∈ ys, price ≤ gap subject y) := by
  cases ys with
  | nil => exact ⟨subject + 1, fun x _ => Nat.sub_le _ _, by simp⟩
  | cons y ys =>
    obtain ⟨_, hr, cross⟩ := List.pairwise_append.mp order
    refine ⟨gap subject y, ?_, ?_⟩
    · intro x hx
      have := cross x hx y (by simp)
      unfold gap
      omega
    · intro z hz
      rcases List.mem_cons.mp hz with rfl | hz
      · exact Nat.le_refl _
      · have := (List.pairwise_cons.mp hr).1 z hz
        unfold gap
        omega

/-- Exact frontier including ties, zero budget, and targets beyond the cohort. -/
theorem reachable_iff (subject : Nat) (scores : List Nat) (k budget : Nat) :
    Reachable subject scores k budget ↔ k ≤ scores.length ∧ cost subject scores k ≤ budget := by
  by_cases hk : k ≤ scores.length
  · let ds := descending scores
    have perm : ds.Perm scores := List.mergeSort_perm _ _
    have order : ds.Pairwise (fun x y => y ≤ x) := by
      unfold ds descending
      have h := List.pairwise_mergeSort (le := fun x y : Nat => decide (y ≤ x))
        (by intro a b c; simp; omega) (by intro a b; simp; omega) scores
      exact h.imp (fun h => of_decide_eq_true h)
    have join := List.take_append_drop k ds
    have len : (ds.take k).length = k := List.length_take_of_le (perm.length_eq.symm ▸ hk)
    have hperm : (ds.take k ++ ds.drop k).Perm scores := join.symm ▸ perm
    have hord : (ds.take k ++ ds.drop k).Pairwise (fun x y => y ≤ x) := join.symm ▸ order
    obtain ⟨_, lo, hi⟩ := split_price subject _ _ hord
    have h := cutoff_iff (budget := budget) hperm lo hi
    rw [len] at h
    exact h.trans (iff_and_self.mpr (fun _ => hk))
  · refine iff_of_false ?_ (fun h => hk h.1)
    rintro ⟨rows, perm, count, _⟩
    have hlen := perm.length_eq
    rw [List.length_map] at hlen
    apply hk
    rw [← hlen]
    exact Nat.le_trans count (List.length_filter_le _ _)

end LibLib.RankSensitivity
