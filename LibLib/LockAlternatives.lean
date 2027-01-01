-- SPDX-License-Identifier: 0BSD
import LibLib.LockPacking

/-!
Exhaust all maximum cohorts up to permutation when only one choice remains.
This sufficiency test can fail even on a graph with two maximum cohorts.
-/
set_option autoImplicit false

namespace LibLib.LockPacking

variable (c : Nat → Nat → Bool) (vs : List Nat)

/-- A cohort containing x lies entirely in this list, even when c is asymmetric. -/
def neighborhood (x : Nat) : List Nat :=
  vs.filter fun y => decide (x = y) || !c x y

/-- Remove any vertex that cannot possibly participate at the target size. -/
def eligible (n : Nat) : List Nat :=
  vs.filter fun x => decide (n ≤ (neighborhood c vs x).length)

theorem eligible_subset {xs : List Nat} (ok : packing c false vs xs = true)
    {n : Nat} (size : n ≤ xs.length) : xs ⊆ eligible c vs n := by
  obtain ⟨⟨nd, sub⟩, pair⟩ := (packing_iff c false vs xs).mp ok
  intro x hx
  have inside : xs ⊆ neighborhood c vs x := by
    intro y hy
    apply List.mem_filter.mpr
    refine ⟨sub hy, ?_⟩
    by_cases e : x = y
    · simp [e]
    · simp [pair x hx y hy e]
  exact List.mem_filter.mpr ⟨sub hx, decide_eq_true (Nat.le_trans size
    (nd.length_le_of_subset inside))⟩

private theorem same_set {xs ys : List Nat} (nd : xs.Nodup) (nd' : ys.Nodup)
    (sub : xs ⊆ ys) (size : ys.length ≤ xs.length) : xs.Perm ys := by
  apply (List.perm_ext_iff_of_nodup nd nd').mpr
  intro x
  refine ⟨fun hx => sub hx, fun hy => ?_⟩
  apply Classical.byContradiction
  intro hn
  have longer := (List.nodup_cons.mpr ⟨hn,nd⟩).length_le_of_subset
    (show x :: xs ⊆ ys from by
      intro y hm
      rcases List.mem_cons.mp hm with rfl | ht
      · exact hy
      · exact sub ht)
  simp only [List.length_cons] at longer
  omega

theorem perm_packing {xs ys : List Nat} (perm : xs.Perm ys)
    (ok : packing c false vs ys = true) : packing c false vs xs = true := by
  obtain ⟨⟨nd, sub⟩, pair⟩ := (packing_iff c false vs ys).mp ok
  apply (packing_iff c false vs xs).mpr
  exact ⟨⟨perm.symm.nodup nd, fun _ hx => sub (perm.subset hx)⟩,
    fun x hx y hy => pair x (perm.subset hx) y (perm.subset hy)⟩

/-- Each of a and b completes fixed. They clash, and no other vertex can
participate at the target size. -/
def twoChoices (fixed : List Nat) (a b : Nat) : Bool :=
  packing c false vs (a :: fixed) && packing c false vs (b :: fixed) &&
  decide (a ≠ b) && c a b &&
  decide (eligible c vs (fixed.length + 1) ⊆ a :: b :: fixed)

/-- All sufficiently large solutions are precisely the two exhibited sets. -/
theorem characterize (fixed : List Nat) (a b : Nat)
    (cert : twoChoices c vs fixed a b = true) (xs : List Nat) :
    packing c false vs xs = true ∧ fixed.length + 1 ≤ xs.length ↔
      xs.Perm (a :: fixed) ∨ xs.Perm (b :: fixed) := by
  simp only [twoChoices, Bool.and_eq_true, decide_eq_true_eq] at cert
  obtain ⟨⟨⟨⟨left, right⟩, ne⟩, edge⟩, spine⟩ := cert
  constructor
  · rintro ⟨ok,size⟩
    have eligible' := eligible_subset c vs ok size
    obtain ⟨⟨nd,_⟩, pair⟩ := (packing_iff c false vs xs).mp ok
    by_cases ha : a ∈ xs
    · have hb : b ∉ xs := by
        intro h
        rw [pair a ha b h ne] at edge
        contradiction
      left
      refine same_set nd ((packing_iff c false vs _).mp left).1.1 ?_ size
      intro x hx
      have h := spine (eligible' hx)
      simp only [List.mem_cons] at h ⊢
      exact h.elim Or.inl fun rest =>
        Or.inr (rest.resolve_left (fun e => hb (e ▸ hx)))
    · right
      refine same_set nd ((packing_iff c false vs _).mp right).1.1 ?_ size
      intro x hx
      exact (List.mem_cons.mp (spine (eligible' hx))).resolve_left (fun e => ha (e ▸ hx))
  · rintro (h | h)
    · exact ⟨perm_packing c vs h left, Nat.le_of_eq h.length_eq.symm⟩
    · exact ⟨perm_packing c vs h right, Nat.le_of_eq h.length_eq.symm⟩

end LibLib.LockPacking
