-- SPDX-License-Identifier: 0BSD
import LibLib.DeletionAudit

namespace LibLibTest.DeletionAudit

open LibLib.Ledger.DeletionAudit

private def fails (x : List Unit) : Prop := () ∈ x

private theorem risingFails : Rising fails :=
  fun _ _ sub h => sub h

private def trial {α : Type} (i : α × Bool) : List Unit :=
  if i.2 then [()] else []

private def fault {α : Type} (a : α × Bool → Prop) : Prop :=
  ∃ runner, ∀ i, a i ↔ i.1 = runner

/-- Each runner performs both tests. Its errors can be correlated. -/
theorem runner_iff (α : Type) :
    Certifies fails (trial (α := α)) fault ↔
      ∀ a b : α, ∃ c : α, c ≠ a ∧ c ≠ b := by
  rw [certifies_iff risingFails]
  constructor
  · intro cover a b
    have h := cover (fun i => i.1 = a) (fun i => i.1 = b)
      ⟨a, fun _ => Iff.rfl⟩ ⟨b, fun _ => Iff.rfl⟩ [()]
    obtain ⟨i, ha, hb, _⟩ := h.1 (by simp [fails])
    exact ⟨i.1, ha, hb⟩
  · intro spare a b ha hb x
    obtain ⟨u, hu⟩ := ha
    obtain ⟨v, hv⟩ := hb
    obtain ⟨w, wu, wv⟩ := spare u v
    constructor
    · intro hx
      refine ⟨(w, true), fun h => wu ((hu _).mp h), fun h => wv ((hv _).mp h),
        ?_, by simp [trial, fails]⟩
      intro z _
      cases z
      exact hx
    · intro hx
      refine ⟨(w, false), fun h => wu ((hu _).mp h), fun h => wv ((hv _).mp h),
        ?_, by simp [trial, fails]⟩
      intro z hz
      cases z
      exact (hx hz).elim

example : Certifies fails (trial (α := Fin 3)) fault := (runner_iff _).mpr (by decide)
example : ¬ Certifies fails (trial (α := Fin 2)) fault := by
  rw [runner_iff]
  decide

end LibLibTest.DeletionAudit
