-- SPDX-License-Identifier: 0BSD
import LibLib.ConsumerLock

/-!
What information about observations must a distributed promotion query retain?
Inspired by the fibre criterion Determines in constantterm/gln,
ForMathlib/Combinatorics/Setoid.lean (9924a353, Apache-2.0).
Independent implementation. The equivalence concerns promotion queries only.
Keep raw observations for provenance and future changes of policy.
-/
namespace LibLib.Ledger

/-- Keep one edge per potentially promotable direct observation, independent
of which evidence and reuse receipts have arrived so far. -/
def promotionKeys (ws : List UseObservation) : List ReuseEdge :=
  distinctReuseEdges ((ws.filter fun w =>
    decide (w.receipt.edge.caller.library ≠ w.receipt.edge.callee.library) &&
    qualifies w w.receipt.edge).map UseObservation.receipt)

theorem mem_promotionKeys (ws : List UseObservation) (e : ReuseEdge) :
    e ∈ promotionKeys ws ↔
    e.caller.library ≠ e.callee.library ∧ HasCompiledDirect ws e := by
  unfold promotionKeys
  rw [mem_distinctReuseEdges]
  simp only [List.mem_map, List.mem_filter, Bool.and_eq_true, decide_eq_true_eq,
    qualifies_iff]
  constructor
  · rintro ⟨r, ⟨w, ⟨hw, hn, hq⟩, rfl⟩, rfl⟩
    exact ⟨hn, w, hw, hq⟩
  · rintro ⟨hn, w, hw, hq⟩
    have he := hq.1
    subst e
    exact ⟨_, ⟨w, ⟨hw, hn, hq⟩, rfl⟩, rfl⟩

theorem promotion_from_keys (xs : List Evidence) (rs : List ReuseReceipt)
    (ws : List UseObservation) (e : ReuseEdge) :
    HasPromotion xs rs ws e ↔
    HasCrossRepositoryReuseBundle xs rs e ∧ e ∈ promotionKeys ws := by
  rw [mem_promotionKeys]
  exact ⟨fun h => ⟨h.1, h.1.1, h.2⟩, fun h => ⟨h.1, h.2.2⟩⟩

theorem mem_promotionKeys_append (u v : List UseObservation) (e : ReuseEdge) :
    e ∈ promotionKeys (u ++ v) ↔ e ∈ promotionKeys u ∨ e ∈ promotionKeys v := by
  simp only [mem_promotionKeys, HasCompiledDirect, List.mem_append]
  constructor
  · rintro ⟨hn, w, hw | hw, hq⟩
    · exact .inl ⟨hn, w, hw, hq⟩
    · exact .inr ⟨hn, w, hw, hq⟩
  · rintro (⟨hn, w, hw, hq⟩ | ⟨hn, w, hw, hq⟩)
    · exact ⟨hn, w, .inl hw, hq⟩
    · exact ⟨hn, w, .inr hw, hq⟩

/-- A synthetic separating query. These records are mathematical witnesses only. -/
private def probe (a : ArtifactId) : List Evidence :=
  [⟨a, .build, "test", ""⟩, ⟨a, .standardAxiomAudit, "test", ""⟩,
   ⟨a, .kernelReplay, "test", ""⟩]

private theorem probe_complete (a : ArtifactId) : HasRequiredEvidence (probe a) a :=
  ⟨⟨_, .head _, rfl, rfl⟩, ⟨_, .tail _ (.head _), rfl, rfl⟩,
   ⟨_, .tail _ (.tail _ (.head _)), rfl, rfl⟩⟩

theorem key_iff_possible (ws : List UseObservation) (e : ReuseEdge) :
    e ∈ promotionKeys ws ↔ ∃ xs rs, HasPromotion xs rs ws e := by
  constructor
  · intro hk
    obtain ⟨hn, hd⟩ := (mem_promotionKeys ws e).mp hk
    refine ⟨probe e.caller ++ probe e.callee, [⟨e, "test", ""⟩], ⟨hn, ?_, ?_, ?_⟩, hd⟩
    · exact (mem_distinctReuseEdges _ _).mpr ⟨_, .head _, rfl⟩
    · exact required_mono (fun _ h => List.mem_append_left _ h) (probe_complete _)
    · exact required_mono (fun _ h => List.mem_append_right _ h) (probe_complete _)
  · rintro ⟨xs, rs, h⟩
    exact ((promotion_from_keys _ _ _ _).mp h).2

/-- Coarsest sufficient information up to membership. Even a summary that
only answers yes/no queries must distinguish every difference in keys. -/
theorem promotion_equiv_iff (u v : List UseObservation) :
    (∀ xs rs e, HasPromotion xs rs u e ↔ HasPromotion xs rs v e) ↔
    (∀ e, e ∈ promotionKeys u ↔ e ∈ promotionKeys v) := by
  constructor
  · intro h e
    rw [key_iff_possible, key_iff_possible]
    exact exists_congr fun xs => exists_congr fun rs => h xs rs e
  · intro h xs rs e
    rw [promotion_from_keys, promotion_from_keys, h e]

/-- Arbitrary future observations can be included without retaining more keys. -/
theorem future_promotion_equiv_iff (u v : List UseObservation) :
    (∀ more xs rs e, HasPromotion xs rs (u ++ more) e ↔ HasPromotion xs rs (v ++ more) e) ↔
    (∀ e, e ∈ promotionKeys u ↔ e ∈ promotionKeys v) := by
  constructor
  · intro h
    exact (promotion_equiv_iff u v).mp (by simpa using h [])
  · intro h more
    apply (promotion_equiv_iff _ _).mpr
    intro e
    rw [mem_promotionKeys_append, mem_promotionKeys_append, h e]

end LibLib.Ledger
