-- SPDX-License-Identifier: 0BSD
import LibLib.LockFrontier

/-!
# Regret of revision selections with interval values

One offer per identifier. Collision checks retain their original direction.
We specialize the classical interval minmax regret midpoint method to the
executable lock solver (Kasperski and Zieliński, 2006). The box assumption
allows every combination of endpoint values.
-/

namespace LibLib.LockFrontier

variable (c : Nat → Nat → Bool) (lo hi : Nat → Nat)

/-- Value chosen offers pessimistically and all others optimistically. -/
def adverse (p : List Nat) (i : Nat) : Nat :=
  if i ∈ p then lo i else hi i

def InBox (w : Nat → Nat) : Prop := ∀ i, lo i ≤ w i ∧ w i ≤ hi i

/-- Uniform additive loss budget against every compatible alternative. -/
def Covers (xs p : List Nat) (b : Nat) : Prop :=
  ∀ w, InBox lo hi w → ∀ q : List Nat, q.Sublist xs → Compatible c q →
    score w q ≤ score w p + b

private theorem exchange (w v : Nat → Nat) (xs p q : List Nat)
    (nd : xs.Nodup) (hp : p.Sublist xs) (hq : q.Sublist xs)
    (inside : ∀ i ∈ p, v i ≤ w i)
    (outside : ∀ i ∈ xs, i ∉ p → w i ≤ v i) :
    score w q + score v p ≤ score v q + score w p := by
  induction xs generalizing p q with
  | nil =>
    rw [List.eq_nil_of_sublist_nil hp, List.eq_nil_of_sublist_nil hq]
    simp [score]
  | cons x xs ih =>
    obtain ⟨fresh, tail⟩ := List.nodup_cons.mp nd
    rcases List.sublist_cons_iff.mp hp with sp | ⟨ps, rfl, sp⟩
    · have hx := outside x (by simp) (fun h => fresh (sp.subset h))
      have step := fun (ys : List Nat) (sub : ys.Sublist xs) =>
        ih p ys tail sp sub inside (fun i h => outside i (List.mem_cons.mpr (Or.inr h)))
      rcases List.sublist_cons_iff.mp hq with sq | ⟨qs, rfl, sq⟩
      · exact step q sq
      · have := step qs sq
        simp only [score]
        omega
    · have hx := inside x (by simp)
      have step := fun (ys : List Nat) (sub : ys.Sublist xs) =>
        ih ps ys tail sp sub (fun i h => inside i (List.mem_cons.mpr (Or.inr h)))
          (fun i h hn => outside i (List.mem_cons.mpr (Or.inr h)) (fun hm =>
            (List.mem_cons.mp hm).elim (fun e => fresh (e ▸ h)) hn))
      rcases List.sublist_cons_iff.mp hq with sq | ⟨qs, rfl, sq⟩
      · have := step q sq
        simp only [score]
        omega
      · have := step qs sq
        simp only [score]
        omega

/-- A single optimization run gives the least uniform loss budget. -/
def regret (xs p : List Nat) : Nat :=
  let v := adverse lo hi p
  score v (solve c v xs) - score v p

theorem covers_iff (bounds : ∀ i, lo i ≤ hi i) {xs p : List Nat}
    (nd : xs.Nodup) (hp : p.Sublist xs) (b : Nat) :
    Covers c lo hi xs p b ↔ regret c lo hi xs p ≤ b := by
  let v := adverse lo hi p
  have opt := solve_best c v xs
  change Covers c lo hi xs p b ↔ score v (solve c v xs) - score v p ≤ b
  constructor
  · intro h
    have box : InBox lo hi v := by
      intro i
      unfold v adverse
      split
      · exact ⟨Nat.le_refl _, bounds i⟩
      · exact ⟨bounds i, Nat.le_refl _⟩
    have := h v box _ opt.1 opt.2.1
    omega
  · intro h w box q sub ok
    have best := opt.2.2 q sub ok
    have cmp := exchange w v xs p q nd hp sub
      (fun i hi' => by simpa [v, adverse, hi'] using (box i).1)
      (fun i _ hi' => by simpa [v, adverse, hi'] using (box i).2)
    omega

/-- Twice the midpoint avoids rounding or a rational weight type. -/
def mid (xs : List Nat) := solve c (fun i => lo i + hi i) xs

private theorem reflected (w : Nat → Nat) (box : InBox lo hi w) (ys : List Nat) :
    score (fun i => lo i + hi i) ys =
      score w ys + score (fun i => lo i + hi i - w i) ys := by
  induction ys with
  | nil => rfl
  | cons x xs ih =>
    have := (box x).2
    simp only [score]
    omega

/-- A pruning certificate from any feasible reference cohort r. To achieve
budget b, a challenger p must clear this threshold on its doubled midpoint
score. The witness for r can be computed once and reused for every p. -/
theorem screen (bounds : ∀ i, lo i ≤ hi i) {xs r p : List Nat} {b : Nat}
    (hr : r.Sublist xs) (ok : Compatible c r)
    (h : Covers c lo hi xs p b) :
    regret c lo hi xs r + score (fun i => lo i + hi i) r ≤
      2 * b + score (fun i => lo i + hi i) p := by
  let w := adverse lo hi r
  have box : InBox lo hi w := by
    intro i
    unfold w adverse
    split
    · exact ⟨Nat.le_refl _, bounds i⟩
    · exact ⟨bounds i, Nat.le_refl _⟩
  have revBox : InBox lo hi (fun i => lo i + hi i - w i) := by
    intro i
    obtain ⟨l, u⟩ := box i
    change lo i ≤ lo i + hi i - w i ∧ lo i + hi i - w i ≤ hi i
    omega
  have opt := solve_best c w xs
  have attained := opt.2.2 r hr ok
  have a := h w box _ opt.1 opt.2.1
  have d := h _ revBox r hr ok
  rw [reflected lo hi w box r, reflected lo hi w box p]
  change score w (solve c w xs) - score w r + _ ≤ _
  omega

/-- Compare with any feasible selection and any certified budget for it. -/
theorem mid_covers {xs p : List Nat} {b : Nat} (hp : p.Sublist xs)
    (ok : Compatible c p) (h : Covers c lo hi xs p b) :
    Covers c lo hi xs (mid c lo hi xs) (2 * b) := by
  intro w box q sub safe
  have opt := solve_best c (fun i => lo i + hi i) xs
  have better := opt.2.2 p hp ok
  have revBox : InBox lo hi (fun i => lo i + hi i - w i) := by
    intro i
    obtain ⟨l, u⟩ := box i
    change lo i ≤ lo i + hi i - w i ∧ lo i + hi i - w i ≤ hi i
    omega
  have a := h w box q sub safe
  have d := h _ revBox _ opt.1 opt.2.1
  rw [reflected lo hi w box p, reflected lo hi w box _] at better
  unfold mid
  omega

theorem mid_regret (bounds : ∀ i, lo i ≤ hi i) {xs p : List Nat}
    (nd : xs.Nodup) (hp : p.Sublist xs) (ok : Compatible c p) :
    regret c lo hi xs (mid c lo hi xs) ≤ 2 * regret c lo hi xs p := by
  have sub : (mid c lo hi xs).Sublist xs := (solve_best c _ xs).1
  apply (covers_iff c lo hi bounds nd sub _).mp
  exact mid_covers c lo hi hp ok
    ((covers_iff c lo hi bounds nd hp _).mpr (Nat.le_refl _))

/-- Three mutually exclusive offers with intervals [0,2], [0,2], [1,1].
The earlier-offer tie break realizes the full factor of two. -/
theorem tight_example :
    let conflict := fun (_ _ : Nat) => true
    let lower := fun i : Nat => if i = 2 then 1 else 0
    let upper := fun i : Nat => if i = 2 then 1 else 2
    let xs := [0, 1, 2]
    mid conflict lower upper xs = [0] ∧
    regret conflict lower upper xs [0] = 2 ∧
    regret conflict lower upper xs [2] = 1 := by
  decide

end LibLib.LockFrontier
