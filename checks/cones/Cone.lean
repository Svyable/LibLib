-- SPDX-License-Identifier: 0BSD
prelude
import Init.Prelude
import Init.Tactics
import Init.Core
import Init.Classical
import Init.NotationExtra
import Init.RCases

namespace ReplayCover
variable {I A S : Type}

/-- Edges include proof and type references and both directions between
members of an indivisible block. No acyclicity assumption. -/
inductive Need (edge : I → I → Prop) (root : I → Prop) : I → Prop where
  | seed {i} : root i → Need edge root i
  | step {i j} : Need edge root i → edge i j → Need edge root j

variable {edge : I → I → Prop} {root : I → Prop} {assign : S → I → Prop}

/-- The least closed shard is forced by its assigned roots. -/
theorem least {live : I → Prop} (base : ∀ i, root i → live i)
    (closed : ∀ i j, live i → edge i j → live j) :
    ∀ i, Need edge root i → live i := by
  intro i h
  induction h with
  | seed h => exact base _ h
  | step _ e ih => exact closed _ _ ih e

theorem distribute (cover : ∀ i, root i ↔ ∃ s, assign s i) (i : I) :
    Need edge root i ↔ ∃ s, Need edge (assign s) i := by
  constructor
  · apply least (live := fun j => ∃ s, Need edge (assign s) j) _ _ i
    · intro j h
      obtain ⟨s, hs⟩ := (cover j).mp h
      exact ⟨s, .seed hs⟩
    · rintro j k ⟨s,h⟩ e
      exact ⟨s, .step h e⟩
  · rintro ⟨s,h⟩
    exact least (live := Need edge root) (fun j hj => .seed ((cover j).mpr ⟨s,hj⟩))
      (fun _ _ hj e => .step hj e) i h

/-- A payload can contain raw syntax, signature, full dependencies and proof.
The graph comes from the reference, never from the candidate. -/
structure Valid (edge : I → I → Prop) (root : I → Prop) (assign : S → I → Prop)
    (src : I → A) (part : S → I → Option A) : Prop where
  cover : ∀ i, root i ↔ ∃ s, assign s i
  seeds : ∀ s i, assign s i → ∃ a, part s i = some a
  closed : ∀ s i j a, part s i = some a → edge i j → ∃ b, part s j = some b
  faithful : ∀ s i a, part s i = some a → Need edge root i ∧ a = src i

variable {src : I → A} {part : S → I → Option A}

theorem reconstruct (v : Valid edge root assign src part) (i : I) (a : A) :
    (∃ s, part s i = some a) ↔ Need edge root i ∧ a = src i := by
  constructor
  · rintro ⟨s,h⟩
    exact v.faithful s i a h
  · rintro ⟨h,rfl⟩
    obtain ⟨s,hs⟩ := (distribute v.cover i).mp h
    obtain ⟨b,hb⟩ := least (live := fun j => ∃ b, part s j = some b)
      (v.seeds s) (by rintro j k ⟨b,hb⟩ e; exact v.closed s j k b hb e) i hs
    exact ⟨s, (v.faithful s i b hb).2 ▸ hb⟩

theorem query (v : Valid edge root assign src part) (P : I → A → Prop) (i : I) :
    (∃ s a, part s i = some a ∧ P i a) ↔ Need edge root i ∧ P i (src i) := by
  constructor
  · rintro ⟨s,a,h,hp⟩
    exact ⟨(v.faithful s i a h).1, (v.faithful s i a h).2 ▸ hp⟩
  · rintro ⟨h,hp⟩
    obtain ⟨s,hs⟩ := (reconstruct v i (src i)).mpr ⟨h,rfl⟩
    exact ⟨s,_,hs,hp⟩

/-- A complete single-root cone bigger than the checker budget rules out
every independent closed replay plan, even with unlimited overlap. -/
theorem obstruction (v : Valid edge root assign src part)
    (fits : (I → Prop) → Prop)
    (mono : ∀ u w, (∀ i, u i → w i) → fits w → fits u)
    (budget : ∀ s, fits (fun i => ∃ a, part s i = some a))
    (r : I) (hr : root r) : fits (Need edge (fun i => i = r)) := by
  obtain ⟨s,hs⟩ := (v.cover r).mp hr
  refine mono _ _ ?_ (budget s)
  apply least
  · rintro i rfl
    exact v.seeds s i hs
  · rintro j k ⟨b,hb⟩ e
    exact v.closed s j k b hb e

/-- Exact feasibility for arbitrarily many independent shards. The
single-root test is sufficient as well as necessary. This is a statement
about a monotone resource model, not a model of elapsed time. -/
theorem feasible_iff (edge : I → I → Prop) (root : I → Prop) (src : I → A)
    (fits : (I → Prop) → Prop)
    (mono : ∀ u w, (∀ i, u i → w i) → fits w → fits u) :
    (∃ (assign : Subtype root → I → Prop) (part : Subtype root → I → Option A),
      Valid edge root assign src part ∧
      ∀ s, fits (fun i => ∃ a, part s i = some a)) ↔
    ∀ r, root r → fits (Need edge (fun i => i = r)) := by
  constructor
  · rintro ⟨_,_,v,b⟩
    exact obstruction v fits mono b
  · intro h
    let assign := fun (s : Subtype root) (i : I) => i = s.val
    let part := fun (s : Subtype root) (i : I) =>
      @ite (Option A) (Need edge (assign s) i) (Classical.propDecidable _) (some (src i)) none
    have present (s : Subtype root) (i : I) (hi : Need edge (assign s) i) :
        part s i = some (src i) := ite_eq_left hi
    have inv (s : Subtype root) (i : I) (a : A) (ha : part s i = some a) :
        Need edge (assign s) i ∧ a = src i := by
      have hn : Need edge (assign s) i := by
        apply Classical.byContradiction
        intro no
        have he : part s i = none := ite_eq_right no
        rw [he] at ha
        cases ha
      rw [present s i hn] at ha
      exact ⟨hn, (Option.some.inj ha).symm⟩
    have cover : ∀ i, root i ↔ ∃ s, assign s i := by
      intro i
      constructor
      · exact fun hi => ⟨⟨i,hi⟩,rfl⟩
      · rintro ⟨s,hsi⟩
        exact Eq.mpr (congrArg root hsi) s.property
    refine ⟨assign,part,⟨cover,?_,?_,?_⟩,?_⟩
    · exact fun s i hi => ⟨_,present s i (.seed hi)⟩
    · exact fun s i j a ha e => ⟨_,present s j (.step (inv s i a ha).1 e)⟩
    · exact fun s i a ha => ⟨(distribute cover i).mpr ⟨s,(inv s i a ha).1⟩,(inv s i a ha).2⟩
    · intro s
      refine mono _ _ ?_ (h s.val s.property)
      rintro i ⟨a,ha⟩
      exact (inv s i a ha).1


end ReplayCover
