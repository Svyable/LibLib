-- SPDX-License-Identifier: 0BSD
import LibLib.Policy
import LibLib.PromotionSummary

/-!
Inclusion-minimal loss certificates. Insert candidates one at a time, including
inside the product of two fallback families. Subset compares membership, so
different orderings of a cut cannot cause duplicate representatives.
-/
namespace LibLib.Ledger
namespace Cut
variable {δ : Type}

/-- Some generated cut has been lost in full. -/
def Hits (cs : List (List δ)) (lost : List δ) : Prop := ∃ c ∈ cs, c ⊆ lost

def Antichain (cs : List (List δ)) : Prop :=
  cs.Pairwise fun u v => ¬ u ⊆ v ∧ ¬ v ⊆ u

/-- Each retained cut has a private witness, namely itself. -/
theorem essential {cs : List (List δ)} (h : Antichain cs)
    {u v : List δ} (hu : u ∈ cs) (hv : v ∈ cs) (sub : u ⊆ v) : u = v := by
  induction cs with
  | nil => simp at hu
  | cons a cs ih =>
    obtain ⟨ha, ht⟩ := List.pairwise_cons.mp h
    rcases List.mem_cons.mp hu with rfl | huTail <;> rcases List.mem_cons.mp hv with rfl | hv
    · rfl
    · exact ((ha _ hv).1 sub).elim
    · exact ((ha _ huTail).2 sub).elim
    · exact ih ht huTail hv

variable [DecidableEq δ]

/-- Distinct incomparable cuts must have distinct representatives, even
when the other list uses different orderings and repeated domain names. -/
private theorem count_representatives {cs ds : List (List δ)} (h : Antichain cs)
    (rep : ∀ u ∈ cs, ∃ v ∈ ds, v ⊆ u ∧ u ⊆ v) : cs.length ≤ ds.length := by
  induction cs generalizing ds with
  | nil => exact Nat.zero_le _
  | cons u cs ih =>
    obtain ⟨sep, ht⟩ := List.pairwise_cons.mp h
    obtain ⟨v, hv, _, uv⟩ := rep u List.mem_cons_self
    have lt : (ds.filter fun d => d != v).length < ds.length :=
      List.length_filter_lt_length_iff_exists.mpr ⟨v, hv, by simp⟩
    have le : cs.length ≤ (ds.filter fun d => d != v).length := by
      apply ih ht
      intro t mem
      obtain ⟨w, hw, wt, tw⟩ := rep t (List.mem_cons_of_mem _ mem)
      have ne : w ≠ v := by
        rintro rfl
        exact (sep t mem).1 (List.Subset.trans uv wt)
      exact ⟨w, List.mem_filter.mpr ⟨hw, by simp [ne]⟩, wt, tw⟩
    simp only [List.length_cons]
    omega

/-- Minimum number of generators among all explicit families with the
same upward closure. No bound on the size of other representations is implied. -/
theorem minimum_length {cs ds : List (List δ)} (h : Antichain cs)
    (same : ∀ lost, Hits cs lost ↔ Hits ds lost) : cs.length ≤ ds.length := by
  apply count_representatives h
  intro u hu
  obtain ⟨v, hv, vu⟩ := (same u).mp ⟨u, hu, fun _ hx => hx⟩
  obtain ⟨w, hw, wv⟩ := (same v).mpr ⟨v, hv, fun _ hx => hx⟩
  have eq := essential h hw hu (List.Subset.trans wv vu)
  exact ⟨v, hv, vu, eq ▸ wv⟩

def add (cs : List (List δ)) (u : List δ) : List (List δ) :=
  if cs.any (fun v => decide (v ⊆ u)) then cs
  else u :: cs.filter fun v => decide (¬ u ⊆ v)

theorem add_antichain {cs : List (List δ)} (h : Antichain cs) (u : List δ) :
    Antichain (add cs u) := by
  unfold add
  split
  · exact h
  · rename_i hn
    apply List.pairwise_cons.mpr
    refine ⟨?_, List.Pairwise.filter _ h⟩
    intro v hv
    obtain ⟨mem, ns⟩ := List.mem_filter.mp hv
    exact ⟨of_decide_eq_true ns, fun sub =>
      hn (List.any_eq_true.mpr ⟨v, mem, decide_eq_true sub⟩)⟩

theorem hits_add (cs : List (List δ)) (u lost : List δ) :
    Hits (add cs u) lost ↔ Hits cs lost ∨ u ⊆ lost := by
  unfold add
  split
  · rename_i h
    obtain ⟨v, hv, sub⟩ := List.any_eq_true.mp h
    exact ⟨Or.inl, fun e => e.elim id fun hu =>
      ⟨v, hv, List.Subset.trans (of_decide_eq_true sub) hu⟩⟩
  · constructor
    · rintro ⟨v, hv, sub⟩
      rcases List.mem_cons.mp hv with rfl | hv
      · exact .inr sub
      · exact .inl ⟨v, (List.mem_filter.mp hv).1, sub⟩
    · rintro (⟨v, hv, sub⟩ | sub)
      · by_cases h : u ⊆ v
        · exact ⟨u, List.mem_cons_self, List.Subset.trans h sub⟩
        · exact ⟨v, List.mem_cons_of_mem _ (List.mem_filter.mpr ⟨hv, decide_eq_true h⟩), sub⟩
      · exact ⟨u, List.mem_cons_self, sub⟩

/-- Stream new candidates into an existing frontier. -/
def prune (cs : List (List δ)) (seed : List (List δ) := []) := cs.foldl add seed

theorem prune_antichain (cs : List (List δ)) {seed : List (List δ)}
    (h : Antichain seed) : Antichain (prune cs seed) := by
  induction cs generalizing seed with
  | nil => exact h
  | cons u cs ih => exact ih (add_antichain h u)

theorem hits_prune (cs seed : List (List δ)) (lost : List δ) :
    Hits (prune cs seed) lost ↔ Hits seed lost ∨ Hits cs lost := by
  induction cs generalizing seed with
  | nil => simp [prune, Hits]
  | cons u cs ih =>
    change Hits (prune cs (add seed u)) lost ↔ _
    rw [ih, hits_add]
    simp [Hits, or_assoc]

/-- Process one row at a time without constructing the full Cartesian product. -/
def cross (as bs seed : List (List δ)) :=
  as.foldl (fun acc u => prune (bs.map fun v => dedup (u ++ v)) acc) seed

theorem cross_antichain (as bs : List (List δ)) {seed : List (List δ)}
    (h : Antichain seed) : Antichain (cross as bs seed) := by
  induction as generalizing seed with
  | nil => exact h
  | cons u us ih => exact ih (prune_antichain _ h)

theorem hits_cross (as bs seed : List (List δ)) (lost : List δ) :
    Hits (cross as bs seed) lost ↔ Hits seed lost ∨ (Hits as lost ∧ Hits bs lost) := by
  induction as generalizing seed with
  | nil => simp [cross, Hits]
  | cons u us ih =>
    change Hits (cross us bs (prune (bs.map fun v => dedup (u ++ v)) seed)) lost ↔ _
    rw [ih, hits_prune]
    have row : Hits (bs.map fun v => dedup (u ++ v)) lost ↔ u ⊆ lost ∧ Hits bs lost := by
      constructor
      · rintro ⟨_, hv, sub⟩
        obtain ⟨v, hmem, rfl⟩ := List.mem_map.mp hv
        exact ⟨fun x hx => sub ((mem_dedup x _).mpr (List.mem_append.mpr (.inl hx))),
          v, hmem, fun x hx => sub ((mem_dedup x _).mpr (List.mem_append.mpr (.inr hx)))⟩
      · rintro ⟨hu, v, hv, sub⟩
        refine ⟨_, List.mem_map.mpr ⟨v, hv, rfl⟩, ?_⟩
        intro x hx
        exact (List.mem_append.mp ((mem_dedup x _).mp hx)).elim (@hu x) (@sub x)
    rw [row]
    simp [Hits, or_and_right, or_assoc, exists_or]

end Cut

open Cut
variable {δ : Type} [DecidableEq δ] (domain : Evidence → δ) (xs : List Evidence)

namespace Policy

/-- Prune each subtree before combining it with its sibling. -/
def frontier : Policy → List (List δ)
  | .need a => prune (cuts domain xs (.need a))
  | .both p q => prune p.frontier q.frontier
  | .either p q => cross p.frontier q.frontier []

theorem frontier_antichain (p : Policy) : Antichain (p.frontier domain xs) := by
  induction p with
  | need a => exact prune_antichain _ .nil
  | both p q _ hq => exact prune_antichain _ hq
  | either p q _ _ => exact cross_antichain _ _ .nil

theorem fails_iff_frontier (p : Policy) (lost : List δ) :
    ¬ p.holds (surviving domain xs lost) ↔ Hits (p.frontier domain xs) lost := by
  have empty : ¬ Hits [] lost := by simp [Hits]
  induction p with
  | need a =>
    rw [frontier, hits_prune, or_iff_right empty, fails_iff]
    rfl
  | both p q hp hq =>
    rw [frontier, hits_prune, holds]
    grind
  | either p q hp hq =>
    rw [frontier, hits_cross, or_iff_right empty, holds, not_or]
    exact and_congr hp hq

/-- Even an adversary that chooses the precise lost domains sees no change. -/
theorem frontier_iff_cuts (p : Policy) (lost : List δ) :
    Hits (p.frontier domain xs) lost ↔ Hits (p.cuts domain xs) lost :=
  (fails_iff_frontier domain xs p lost).symm.trans (fails_iff domain xs p lost)

/-- No smaller explicit family can answer all failure queries. -/
theorem frontier_minimum (p : Policy) (ds : List (List δ))
    (spec : ∀ lost, ¬ p.holds (surviving domain xs lost) ↔ Hits ds lost) :
    (p.frontier domain xs).length ≤ ds.length :=
  minimum_length (frontier_antichain domain xs p) fun lost =>
    (fails_iff_frontier domain xs p lost).symm.trans (spec lost)

/-- Removing any representative changes the answer at its own loss set. -/
theorem frontier_essential (p : Policy) (c : List δ) (hc : c ∈ p.frontier domain xs) :
    ¬ p.holds (surviving domain xs c) ∧
      ¬ Hits ((p.frontier domain xs).filter (· != c)) c := by
  refine ⟨(fails_iff_frontier domain xs p c).mpr ⟨c, hc, fun _ h => h⟩, ?_⟩
  rintro ⟨u, hu, sub⟩
  obtain ⟨mem, ne⟩ := List.mem_filter.mp hu
  have eq := essential (frontier_antichain domain xs p) mem hc sub
  simp [eq] at ne

end Policy

omit [DecidableEq δ] in
/-- Any exact family of failure certificates suffices for monotone budgets. -/
theorem Cut.budget_iff {cs : List (List δ)} {fails : List δ → Prop}
    (spec : ∀ lost, fails lost ↔ Hits cs lost) (ok : List δ → Prop)
    (down : ∀ u v, u ⊆ v → ok v → ok u) :
    (∃ lost, ok lost ∧ fails lost) ↔ ∃ c ∈ cs, ok c := by
  constructor
  · rintro ⟨lost, h, f⟩
    obtain ⟨c, hc, sub⟩ := (spec lost).mp f
    exact ⟨c, hc, down c lost sub h⟩
  · rintro ⟨c, hc, h⟩
    exact ⟨c, h, (spec c).mpr ⟨c, hc, fun _ hx => hx⟩⟩

theorem Policy.frontier_budget_iff (p : Policy) (ok : List δ → Prop)
    (down : ∀ u v, u ⊆ v → ok v → ok u) :
    (∃ c ∈ p.frontier domain xs, ok c) ↔ ∃ c ∈ p.cuts domain xs, ok c :=
  (budget_iff (Policy.fails_iff_frontier domain xs p) ok down).symm.trans
    (Policy.affordable_iff domain xs p ok down)

/-- Drop-in distinct-domain budget decision. -/
def Policy.canFailPruned (p : Policy) (b : Nat) : Bool :=
  (p.frontier domain xs).any fun c => decide ((dedup c).length ≤ b)

theorem Policy.canFailPruned_eq (p : Policy) (b : Nat) :
    p.canFailPruned domain xs b = p.canFail domain xs b := by
  apply Bool.eq_iff_iff.mpr
  simp only [canFailPruned, canFail, List.any_eq_true, decide_eq_true_eq]
  apply frontier_budget_iff
  intro u v sub h
  exact Nat.le_trans ((dedup_nodup u).length_le_of_subset
    (show dedup u ⊆ dedup v from fun x hx =>
      (mem_dedup x v).mpr (sub ((mem_dedup x u).mp hx)))) h

/-- Reuse receipts and compiled observations stay fixed. If either gate
already blocks promotion, no evidence losses are needed. -/
def promotionCuts (rs : List ReuseReceipt) (keys : List ReuseEdge) (e : ReuseEdge) :
    List (List δ) :=
  if e ∈ keys ∧ e ∈ distinctReuseEdges rs then
    Policy.frontier domain xs (.both (.need e.caller) (.need e.callee))
  else [[]]

theorem promotion_fails_iff (rs : List ReuseReceipt) (ws : List UseObservation)
    (e : ReuseEdge) (lost : List δ) :
    ¬ HasPromotion (surviving domain xs lost) rs ws e ↔
      Hits (promotionCuts domain xs rs (promotionKeys ws) e) lost := by
  rw [promotion_from_keys, HasCrossRepositoryReuseBundle, promotionCuts]
  split
  · rename_i h
    have lib := ((mem_promotionKeys ws e).mp h.1).1
    rw [← Policy.fails_iff_frontier, Policy.holds, Policy.holds, Policy.holds]
    simp [lib, h.1, h.2]
  · simp [Hits]
    grind

end LibLib.Ledger
