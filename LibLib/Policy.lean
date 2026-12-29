-- SPDX-License-Identifier: 0BSD
import LibLib.FailureDomains

/-!
Exact evidence cuts for nested requirements and alternatives. Independent
refinement of the union-bound idea in constantterm/gln, ForMathlib/Combinatorics/
CardBound.lean (Set.CardLE.biUnion, Apache-2.0, 9924a353b78b2920c20fdf585ae0e302d6206451).
Keep the union itself through every composition. No donor code or imports.
-/
namespace LibLib.Ledger

/-- The caller decides which artifacts are acceptable alternatives. -/
inductive Policy where
  | need (a : ArtifactId)
  | both (p q : Policy)
  | either (p q : Policy)

namespace Policy

def holds (xs : List Evidence) : Policy → Prop
  | .need a => HasRequiredEvidence xs a
  | .both p q => p.holds xs ∧ q.holds xs
  | .either p q => p.holds xs ∨ q.holds xs

variable {δ : Type} [DecidableEq δ] (domain : Evidence → δ) (xs : List Evidence)

/-- Generators of the upward-closed failure family. May contain redundant cuts. -/
def cuts : Policy → List (List δ)
  | .need a => [backing domain xs a .build, backing domain xs a .standardAxiomAudit,
      backing domain xs a .kernelReplay]
  | .both p q => p.cuts ++ q.cuts
  | .either p q => (p.cuts).flatMap fun u =>
      (q.cuts).map fun v => dedup (u ++ v)

private theorem union_sub (u v lost : List δ) :
    dedup (u ++ v) ⊆ lost ↔ u ⊆ lost ∧ v ⊆ lost := by
  constructor
  · intro h
    exact ⟨fun x hx => h ((mem_dedup x _).mpr (List.mem_append.mpr (.inl hx))),
      fun x hx => h ((mem_dedup x _).mpr (List.mem_append.mpr (.inr hx)))⟩
  · rintro ⟨hu, hv⟩ x hx
    exact (List.mem_append.mp ((mem_dedup x _).mp hx)).elim (@hu x) (@hv x)

theorem fails_iff (p : Policy) (lost : List δ) :
    ¬ p.holds (surviving domain xs lost) ↔ ∃ c ∈ p.cuts domain xs, c ⊆ lost := by
  induction p with
  | need a => simp [holds, cuts, failure_iff]
  | both p q hp hq =>
    simp only [holds, cuts, List.mem_append]
    grind
  | either p q hp hq =>
    rw [holds, not_or, hp, hq]
    simp only [cuts, List.mem_flatMap, List.mem_map]
    constructor
    · rintro ⟨⟨u, hu, su⟩, v, hv, sv⟩
      exact ⟨_, ⟨u, hu, v, hv, rfl⟩, (union_sub u v lost).mpr ⟨su, sv⟩⟩
    · rintro ⟨_, ⟨u, hu, v, hv, rfl⟩, h⟩
      obtain ⟨su, sv⟩ := (union_sub u v lost).mp h
      exact ⟨⟨u, hu, su⟩, v, hv, sv⟩

/-- Any downward-closed budget works, including multiple simultaneous resource caps. -/
theorem affordable_iff (p : Policy) (ok : List δ → Prop)
    (down : ∀ u v, u ⊆ v → ok v → ok u) :
    (∃ lost, ok lost ∧ ¬ p.holds (surviving domain xs lost)) ↔
      ∃ c ∈ p.cuts domain xs, ok c := by
  simp only [fails_iff]
  constructor
  · rintro ⟨lost, h, c, hc, sub⟩
    exact ⟨c, hc, down c lost sub h⟩
  · rintro ⟨c, hc, h⟩
    exact ⟨c, h, c, hc, fun _ hx => hx⟩

/-- Executable test. Duplicate losses never consume additional budget. -/
def canFail (p : Policy) (b : Nat) : Bool :=
  (p.cuts domain xs).any fun c => decide ((dedup c).length ≤ b)

theorem canFail_iff (p : Policy) (b : Nat) :
    p.canFail domain xs b = true ↔
      ∃ lost, (dedup lost).length ≤ b ∧ ¬ p.holds (surviving domain xs lost) := by
  simp only [canFail, List.any_eq_true, decide_eq_true_eq]
  symm
  apply affordable_iff
  intro u v sub h
  exact Nat.le_trans ((dedup_nodup u).length_le_of_subset
    (show dedup u ⊆ dedup v from fun x hx =>
      (mem_dedup x v).mpr (sub ((mem_dedup x u).mp hx)))) h

end Policy
end LibLib.Ledger
