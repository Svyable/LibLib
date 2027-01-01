-- SPDX-License-Identifier: 0BSD
import LibLib.FailureDomains

/-!
# Asymmetric false reports with visible outages

A registered domain answers one Boolean query per obligation. Its registration
is fixed before the query. A lost domain is known, a lying domain is hidden.
The budgets may differ under a genuine pass and a genuine failure. Trust in
the domain map and agreement of honest respondents are external assumptions.
This model does not infer truth from the presence of a receipt.
-/

namespace LibLib.Ledger

variable {δ : Type} [DecidableEq δ]

/-- Count only visible affirmative answers on the given panel. -/
def affirmative (panel lost : List δ) (answer : δ → Bool) : List δ :=
  panel.filter fun d => decide (d ∉ lost) && answer d

/-- The decoder sees the outages and answers but never the bad list. -/
def Reliable (panel : List δ) (e p n : Nat)
    (readout : List δ → (δ → Bool) → Bool) : Prop :=
  ∀ (lost bad : List δ) (answer : δ → Bool) (truth : Bool),
    lost.length ≤ e → bad.length ≤ (if truth then p else n) →
    (∀ d ∈ panel, d ∉ lost → d ∉ bad → answer d = truth) →
    readout lost answer = truth

/-- Accept exactly when false-world responders cannot explain all yes votes. -/
def quorum (panel : List δ) (n : Nat) (lost : List δ) (answer : δ → Bool) : Bool :=
  decide (n < (affirmative panel lost answer).length)

variable {panel : List δ} {e p n : Nat}

theorem quorum_reliable (hd : panel.Nodup) (h : e + p + n < panel.length) :
    Reliable panel e p n (quorum panel n) := by
  intro lost bad answer truth he hb honest
  cases truth with
  | false =>
    change bad.length ≤ n at hb
    have sub : affirmative panel lost answer ⊆ bad := by
      intro d hd'
      simp only [affirmative, List.mem_filter, Bool.and_eq_true, decide_eq_true_eq] at hd'
      by_cases hm : d ∈ bad
      · exact hm
      · have ht := honest d hd'.1 hd'.2.1 hm
        exact False.elim (Bool.noConfusion (ht.symm.trans hd'.2.2))
    have unique : (affirmative panel lost answer).Nodup := hd.filter _
    have bound := Nat.le_trans (unique.length_le_of_subset sub) hb
    exact decide_eq_false (Nat.not_lt.mpr bound)
  | true =>
    change bad.length ≤ p at hb
    have sub : panel ⊆ (lost ++ bad) ++ affirmative panel lost answer := by
      intro d hm
      by_cases hl : d ∈ lost
      · simp [hl]
      by_cases hf : d ∈ bad
      · simp [hf]
      simp [affirmative, hm, hl, honest d hm hl hf]
    have bound := hd.length_le_of_subset sub
    simp only [List.length_append] at bound
    apply decide_eq_true
    omega

/-- At equality, split the panel into erasures and two different lying sets.
One transcript then defeats every deterministic decoder. -/
theorem reliable_bound {readout : List δ → (δ → Bool) → Bool}
    (hr : Reliable panel e p n readout) : e + p + n < panel.length := by
  apply Classical.byContradiction
  intro small
  let lost := panel.take e
  let pos := (panel.drop e).take p
  let neg := (panel.drop e).drop p
  have he : lost.length ≤ e := by simp only [lost, List.length_take]; omega
  have hp : pos.length ≤ p := by simp only [pos, List.length_take]; omega
  have hn : neg.length ≤ n := by
    simp only [neg, List.length_drop]
    omega
  have split : lost ++ (pos ++ neg) = panel := by
    simp only [lost, pos, neg, List.take_append_drop]
  let answer := fun d => decide (d ∉ pos)
  have yes := hr lost pos answer true he hp (by
    intro d _ _ h
    exact decide_eq_true h)
  have no := hr lost neg answer false he hn (by
    intro d hm hl hf
    rw [← split, List.mem_append, List.mem_append] at hm
    have hd := (hm.resolve_left hl).resolve_right hf
    simp [answer, hd])
  exact Bool.noConfusion (yes.symm.trans no)

/-- Even an unrestricted decoder cannot improve on the executable quorum. -/
theorem reliable_iff (hd : panel.Nodup) :
    (∃ readout, Reliable panel e p n readout) ↔ e + p + n < panel.length := by
  constructor
  · rintro ⟨_, hr⟩
    exact reliable_bound hr
  · exact fun h => ⟨_, quorum_reliable hd h⟩

/-- The existing ledger threshold prices one visible loss at one unit and
hidden lies at the sum of the two world-specific budgets. Hosted CI is optional. -/
theorem reliable_required_iff (domain : Evidence → δ) (xs : List Evidence)
    (a : ArtifactId) (e p n : Nat) :
    ((∃ f, Reliable (backing domain xs a .build) e p n f) ∧
     (∃ f, Reliable (backing domain xs a .standardAxiomAudit) e p n f) ∧
     (∃ f, Reliable (backing domain xs a .kernelReplay) e p n f)) ↔
      e + p + n < failureThreshold domain xs a := by
  have h (k : EvidenceKind) : (backing domain xs a k).Nodup := dedup_nodup _
  rw [reliable_iff (h .build), reliable_iff (h .standardAxiomAudit),
    reliable_iff (h .kernelReplay), failureThreshold]
  omega

end LibLib.Ledger
