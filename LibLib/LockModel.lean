-- SPDX-License-Identifier: 0BSD
import LibLib.LockPacking

/-!
A consumer specifies a partial relation between source keys and revisions.
Keys may include a subdirectory. The model does not inspect repository data.
-/
set_option autoImplicit false

namespace LibLib.LockModel

variable {K R : Type} (pin : Nat → K → R → Prop)

/-- The two consumers request different revisions of one key. -/
def Clash (x y : Nat) : Prop :=
  ∃ k a b, pin x k a ∧ pin y k b ∧ a ≠ b

theorem symm {x y : Nat} (h : Clash pin x y) : Clash pin y x := by
  obtain ⟨k, a, b, hx, hy, hne⟩ := h
  exact ⟨k, b, a, hy, hx, Ne.symm hne⟩

/-- A plan can leave unrequested keys unassigned. -/
def Shared (xs : List Nat) : Prop :=
  ∃ plan : K → Option R, ∀ x ∈ xs, ∀ k r, pin x k r → plan k = some r

/-- This includes the diagonal. An internally inconsistent consumer cannot
be scheduled even in isolation. No finiteness of keys or revisions is needed. -/
theorem shared_iff (xs : List Nat) :
    Shared pin xs ↔ ∀ x ∈ xs, ∀ y ∈ xs, ¬ Clash pin x y := by
  constructor
  · rintro ⟨plan, ok⟩ x hx y hy ⟨k, a, b, ha, hb, hne⟩
    exact hne (Option.some.inj ((ok x hx k a ha).symm.trans (ok y hy k b hb)))
  · classical
    intro free
    let asks (k : K) (r : R) := ∃ x ∈ xs, pin x k r
    let plan (k : K) : Option R :=
      if h : ∃ r, asks k r then some (Classical.choose h) else none
    refine ⟨plan, ?_⟩
    intro x hx k r hr
    have h : ∃ s, asks k s := ⟨r, x, hx, hr⟩
    have e : Classical.choose h = r := by
      obtain ⟨y, hy, hp⟩ := Classical.choose_spec h
      exact Classical.byContradiction fun ne => free y hy x hx ⟨k, _, _, hp, hr, ne⟩
    simp only [plan, dite_eq_left h, e]

/-- Connect the global assignment semantics to the Boolean graph checker.
Only require the adapter contract on the selected vertices. -/
theorem check_iff (c : Nat → Nat → Bool) (xs : List Nat)
    (valid : ∀ x ∈ xs, ¬ Clash pin x x)
    (faithful : ∀ x ∈ xs, ∀ y ∈ xs, c x y = true ↔ Clash pin x y) :
    LockPacking.uniform c false xs = true ↔ Shared pin xs := by
  rw [LockPacking.uniform_iff, shared_iff]
  constructor
  · intro h x hx y hy bad
    by_cases e : x = y
    · subst y
      exact valid x hx bad
    · have he := (faithful x hx y hy).mpr bad
      rw [h x hx y hy e] at he
      contradiction
  · intro h x hx y hy _
    cases he : c x y with
    | false => rfl
    | true => exact (h x hx y hy ((faithful x hx y hy).mp he)).elim

/-- A key for each ordered edge. Its two endpoints require opposite
revisions. Restrict the key space to the graph of interest for a finite model. -/
def edgePins (edge : Nat → Nat → Prop) (x : Nat) (k : Nat × Nat) (b : Bool) : Prop :=
  edge k.1 k.2 ∧ ((x = k.1 ∧ b = false) ∨ (x = k.2 ∧ b = true))

/-- Two revisions per key suffice to realize every symmetric conflict
relation. In particular, pairwise consistency of *one* block gives no
perfect-graph theorem for the minimum number of blocks. -/
theorem realize (edge : Nat → Nat → Prop)
    (symmetric : ∀ x y, edge x y → edge y x) (x y : Nat) :
    Clash (edgePins edge) x y ↔ edge x y := by
  constructor
  · rintro ⟨⟨u, v⟩, a, b, ⟨he, hx⟩, ⟨_, hy⟩, ne⟩
    change edge u v at he
    change (x = u ∧ a = false) ∨ (x = v ∧ a = true) at hx
    change (y = u ∧ b = false) ∨ (y = v ∧ b = true) at hy
    rcases hx with ⟨rfl, rfl⟩ | ⟨rfl, rfl⟩ <;>
      rcases hy with ⟨rfl, rfl⟩ | ⟨rfl, rfl⟩
    · exact (ne rfl).elim
    · exact he
    · exact symmetric _ _ he
    · exact (ne rfl).elim
  · intro h
    exact ⟨(x, y), false, true, ⟨h, .inl ⟨rfl, rfl⟩⟩,
      ⟨h, .inr ⟨rfl, rfl⟩⟩, by decide⟩

/-- For simple graphs every individual consumer is internally consistent. -/
theorem edgePins_valid (edge : Nat → Nat → Prop)
    (symmetric : ∀ x y, edge x y → edge y x)
    (loopless : ∀ x, ¬ edge x x) (x : Nat) : ¬ Clash (edgePins edge) x x :=
  fun h => loopless x ((realize edge symmetric x x).mp h)

end LibLib.LockModel
