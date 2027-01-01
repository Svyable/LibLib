-- SPDX-License-Identifier: 0BSD
import LibLib.Antichain

/-!
# Certifying a deletion rule against unreliable replay

A trial names a list of lost domains. A fault pattern can compromise many
trials together. Each explanation of the same transcript may choose its own
allowed pattern. Only the proposed rule and its rivals must be monotone.
No assumption of independence, finite support or canonical list order.
-/

namespace LibLib.Ledger.DeletionAudit

variable {δ ι : Type}

/-- Losing more evidence preserves failure. -/
def Rising (p : List δ → Prop) : Prop :=
  ∀ x y, x ⊆ y → p x → p y

/-- Every common transcript forces global agreement with a monotone rival. -/
def Certifies (p : List δ → Prop) (trial : ι → List δ)
    (allowed : (ι → Prop) → Prop) : Prop :=
  ∀ q : List δ → Prop, Rising q →
    ∀ a b : ι → Prop, allowed a → allowed b →
    ∀ log : ι → Prop,
      (∀ i, ¬ a i → (log i ↔ p (trial i))) →
      (∀ i, ¬ b i → (log i ↔ q (trial i))) →
      ∀ x, p x ↔ q x

/-- After excluding both patterns, failures need a failed subtest and
successes need a successful supertest. -/
def Covered (p : List δ → Prop) (trial : ι → List δ)
    (allowed : (ι → Prop) → Prop) : Prop :=
  ∀ a b : ι → Prop, allowed a → allowed b → ∀ x,
    (p x → ∃ i, ¬ a i ∧ ¬ b i ∧ trial i ⊆ x ∧ p (trial i)) ∧
    (¬ p x → ∃ i, ¬ a i ∧ ¬ b i ∧ x ⊆ trial i ∧ ¬ p (trial i))

/-- The rival may disagree only inside the union of the two fault patterns. -/
theorem splice {p q : List δ → Prop} {trial : ι → List δ}
    {allowed : (ι → Prop) → Prop} {a b : ι → Prop}
    (cert : Certifies p trial allowed) (hq : Rising q)
    (ha : allowed a) (hb : allowed b)
    (agree : ∀ i, ¬ a i → ¬ b i → (p (trial i) ↔ q (trial i))) :
    ∀ x, p x ↔ q x := by
  classical
  refine cert q hq a b ha hb (fun i => if a i then q (trial i) else p (trial i)) ?_ ?_
  · intro i hi
    rw [ite_eq_right hi]
  · intro i hi
    by_cases h : a i
    · rw [ite_eq_left h]
    · rw [ite_eq_right h]
      exact agree i h hi

/-- Sharp test design criterion. Necessity deletes a lower cone of failures
or adds an upper cone of failures, producing an explicit competing rule. -/
theorem certifies_iff {p : List δ → Prop} (hp : Rising p)
    (trial : ι → List δ) (allowed : (ι → Prop) → Prop) :
    Certifies p trial allowed ↔ Covered p trial allowed := by
  classical
  constructor
  · intro cert a b ha hb x
    constructor
    · intro hx
      apply Classical.byContradiction
      intro missing
      have same := splice (q := fun y => p y ∧ ¬ y ⊆ x) cert
        (fun u v uv h => ⟨hp u v uv h.1, fun vx => h.2 (fun _ hz => vx (uv hz))⟩)
        ha hb (fun i ai bi =>
          ⟨fun h => ⟨h, fun sub => missing ⟨i, ai, bi, sub, h⟩⟩, fun h => h.1⟩) x
      exact (same.mp hx).2 (fun _ h => h)
    · intro hx
      apply Classical.byContradiction
      intro missing
      have same := splice (q := fun y => p y ∨ x ⊆ y) cert
        (fun u v uv h => h.imp (hp u v uv) (fun xu _ hz => uv (xu hz)))
        ha hb (fun i ai bi =>
          ⟨Or.inl, fun h => h.elim id (fun sub =>
            Classical.byContradiction fun hn => missing ⟨i, ai, bi, sub, hn⟩)⟩) x
      exact hx (same.mpr (Or.inr (fun _ h => h)))
  · intro cover q hq a b ha hb log left right x
    constructor
    · intro hx
      obtain ⟨i, ai, bi, sub, h⟩ := (cover a b ha hb x).1 hx
      exact hq _ _ sub ((right i bi).mp ((left i ai).mpr h))
    · intro hx
      apply Classical.byContradiction
      intro hn
      obtain ⟨i, ai, bi, sub, h⟩ := (cover a b ha hb x).2 hn
      exact h ((left i ai).mp ((right i bi).mpr (hq _ _ sub hx)))

/-- Apply the criterion to the actual cross-repository promotion gate.
Reuse receipts and compiled observations are held fixed. -/
theorem promotion_iff [DecidableEq δ] (domain : Evidence → δ) (xs : List Evidence)
    (rs : List ReuseReceipt) (ws : List UseObservation) (e : ReuseEdge)
    (trial : ι → List δ) (allowed : (ι → Prop) → Prop) :
    Certifies (fun x => ¬ HasPromotion (surviving domain xs x) rs ws e) trial allowed ↔
      Covered (Cut.Hits (promotionCuts domain xs rs (promotionKeys ws) e)) trial allowed := by
  have eqn : (fun x => ¬ HasPromotion (surviving domain xs x) rs ws e) =
      Cut.Hits (promotionCuts domain xs rs (promotionKeys ws) e) :=
    funext fun x => propext (promotion_fails_iff domain xs rs ws e x)
  rw [eqn]
  apply certifies_iff
  intro x y sub h
  obtain ⟨c, hc, cx⟩ := h
  exact ⟨c, hc, fun _ hz => sub (cx hz)⟩

end LibLib.Ledger.DeletionAudit
