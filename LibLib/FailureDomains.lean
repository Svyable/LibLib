-- SPDX-License-Identifier: 0BSD
import LibLib.Registry

/-!
Exact resilience of a required evidence bundle under correlated losses.
Independent refinement inspired by image and fibre bounds in constantterm/gln
9924a353b78b2920c20fdf585ae0e302d6206451, ForMathlib/Combinatorics/CardBound.lean
(Apache-2.0). No donor code or dependency. The caller supplies the domain map.
-/
namespace LibLib.Ledger

variable {δ : Type} [DecidableEq δ] (domain : Evidence → δ)
  (xs : List Evidence) (a : ArtifactId)

/-- Receipts sharing a failure domain disappear together. -/
def surviving (lost : List δ) : List Evidence :=
  xs.filter fun r => decide (domain r ∉ lost)

/-- Distinct domains backing this exact obligation. -/
def backing (k : EvidenceKind) : List δ :=
  dedup ((xs.filter fun r => decide (r.artifact = a ∧ r.kind = k)).map domain)

theorem missing_iff (k : EvidenceKind) (lost : List δ) :
    ¬ Covers (surviving domain xs lost) a k ↔ backing domain xs a k ⊆ lost := by
  constructor
  · intro h d hd
    rw [backing, mem_dedup, List.mem_map] at hd
    obtain ⟨r, hr, rfl⟩ := hd
    simp only [List.mem_filter, decide_eq_true_eq] at hr
    apply Classical.byContradiction
    intro hn
    exact h ⟨r, List.mem_filter.mpr ⟨hr.1, decide_eq_true hn⟩, hr.2⟩
  · rintro sub ⟨r, hr, ha⟩
    simp only [surviving, List.mem_filter, decide_eq_true_eq] at hr
    apply hr.2
    apply sub
    rw [backing, mem_dedup, List.mem_map]
    exact ⟨r, List.mem_filter.mpr ⟨hr.1, decide_eq_true ha⟩, rfl⟩

/-- Full description of failing sets, including when supports overlap. -/
theorem failure_iff (lost : List δ) :
    ¬ HasRequiredEvidence (surviving domain xs lost) a ↔
    backing domain xs a .build ⊆ lost ∨
    backing domain xs a .standardAxiomAudit ⊆ lost ∨
    backing domain xs a .kernelReplay ⊆ lost := by
  rw [← missing_iff, ← missing_iff, ← missing_iff, HasRequiredEvidence]
  constructor
  · intro h
    by_cases hb : Covers (surviving domain xs lost) a .build
    · by_cases hu : Covers (surviving domain xs lost) a .standardAxiomAudit
      · exact .inr (.inr fun hr => h ⟨hb, hu, hr⟩)
      · exact .inr (.inl hu)
    · exact .inl hb
  · rintro (h | h | h) ⟨hb, hu, hr⟩
    · exact h hb
    · exact h hu
    · exact h hr

private theorem min_le_or (x y z : Nat) : min x y ≤ z ↔ x ≤ z ∨ y ≤ z := by
  omega

def failureThreshold : Nat :=
  min (backing domain xs a .build).length
    (min (backing domain xs a .standardAxiomAudit).length
      (backing domain xs a .kernelReplay).length)

/-- An exact budget test. The reverse construction loses a whole support,
even when the initial ledger is incomplete (zero budget). -/
theorem failureThreshold_le_iff (b : Nat) :
    failureThreshold domain xs a ≤ b ↔
      ∃ lost : List δ, lost.length ≤ b ∧
        ¬ HasRequiredEvidence (surviving domain xs lost) a := by
  simp only [failureThreshold, min_le_or, failure_iff]
  constructor
  · rintro (h | h | h)
    · exact ⟨backing domain xs a .build, h, .inl (fun _ hx => hx)⟩
    · exact ⟨backing domain xs a .standardAxiomAudit, h, .inr (.inl (fun _ hx => hx))⟩
    · exact ⟨backing domain xs a .kernelReplay, h, .inr (.inr (fun _ hx => hx))⟩
  · rintro ⟨lost, hb, h | h | h⟩
    · exact .inl (Nat.le_trans ((dedup_nodup _).length_le_of_subset h) hb)
    · exact .inr (.inl (Nat.le_trans ((dedup_nodup _).length_le_of_subset h) hb))
    · exact .inr (.inr (Nat.le_trans ((dedup_nodup _).length_le_of_subset h) hb))

end LibLib.Ledger
