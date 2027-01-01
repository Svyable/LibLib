-- SPDX-License-Identifier: 0BSD
import LibLib.ReceiptInvalidation
import LibLibTest.Irrigation

/-!
The irrigation observation is an existing source-indexed claimed edge, not a
new compiled-use claim. Superseding one exact storage key leaves a new revision
unrelated until the adapter supplies its own dependency observations.
Synthetic diamond/cycle controls exercise the reverse direction and fixed-point
criterion independently of any real repository.
-/
namespace LibLibTest.ReceiptInvalidation
open LibLib LibLib.Ledger LibLib.Invalidation

def key (name rev : String) : ArtifactId :=
  ⟨⟨"example.invalid", "synthetic", "graph"⟩, rev, "Synthetic", name,
    "lean4", "lock", "signature"⟩

def base : ArtifactId := key "base" "old"
def left : ArtifactId := key "left" "old"
def right : ArtifactId := key "right" "old"
def top : ArtifactId := key "top" "old"
def disconnected : ArtifactId := key "disconnected" "old"
def newer : ArtifactId := key "base" "new"

def graph : List ReuseEdge :=
  [⟨left, base⟩, ⟨right, base⟩, ⟨top, left⟩, ⟨top, right⟩, ⟨base, top⟩]

/-- One round misses the top of a diamond. -/
theorem first_round_incomplete : top ∉ rounds graph [base] 1 := by decide

/-- Two rounds reach the diamond top; the return edge does not cause duplicates. -/
theorem cycle_diamond : top ∈ rounds graph [base] 2 ∧
    (rounds graph [base] 2).length = 4 := by decide

theorem cycle_stable : advance graph (rounds graph [base] 3) = rounds graph [base] 3 := by
  decide

theorem exact_diamond :
    Reached graph (fun a => a ∈ [base]) top ∧
    ¬ Reached graph (fun a => a ∈ [base]) newer ∧
    ¬ Reached graph (fun a => a ∈ [base]) disconnected := by
  have stable : ∀ a, a ∈ advance graph (rounds graph [base] 3) →
      a ∈ rounds graph [base] 3 := by
    intro a h
    simpa only [cycle_stable] using h
  refine ⟨(rounds_exact_of_stable graph [base] 3 stable top).mp
    (by decide), ?_, ?_⟩
  · intro h
    exact (by decide : newer ∉ rounds graph [base] 3)
      ((rounds_exact_of_stable graph [base] 3 stable newer).mpr h)
  · intro h
    exact (by decide : disconnected ∉ rounds graph [base] 3)
      ((rounds_exact_of_stable graph [base] 3 stable disconnected).mpr h)

/-- Invalidate downstream, not dependencies needed by the obsolete caller. -/
theorem reverse_direction :
    ¬ Reached [⟨top, left⟩] (fun a => a ∈ [top]) left := by
  have stable : ∀ a, a ∈ advance [⟨top, left⟩] (rounds [⟨top, left⟩] [top] 1) →
      a ∈ rounds [⟨top, left⟩] [top] 1 := by
    intro a h
    have eq : advance [⟨top, left⟩] (rounds [⟨top, left⟩] [top] 1) =
        rounds [⟨top, left⟩] [top] 1 := by decide
    simpa only [eq] using h
  intro h
  exact (by decide : left ∉ rounds [⟨top, left⟩] [top] 1)
    ((rounds_exact_of_stable _ _ _ stable left).mpr h)

open LibLibTest.Irrigation

def observed : List ReuseEdge := distinctReuseEdges [directUse]
def historic : List Evidence := merge (localChecks pump) (localChecks storage)
def anotherRevision : ArtifactId := { storage with revision := "synthetic-other-revision" }

/-- The actual indexed consumer enters the revalidation cone, but its old
receipt bundle remains a historical fact in the unchanged fixture ledger. -/
theorem irrigation_revalidation :
    HasRequiredEvidence historic pump ∧
    ¬ Active historic observed (fun a => a ∈ [storage]) pump := by
  apply historical_but_inactive
  · exact (hasRequiredEvidence_iff _ _).mp (by decide)
  · exact rounds_sound observed [storage] 1 (by decide)

theorem irrigation_exact_revision :
    ¬ Reached observed (fun a => a ∈ [storage]) anotherRevision := by
  have stable : ∀ a, a ∈ advance observed (rounds observed [storage] 1) →
      a ∈ rounds observed [storage] 1 := by
    intro a h
    have eq : advance observed (rounds observed [storage] 1) =
        rounds observed [storage] 1 := by decide
    simpa only [eq] using h
  intro h
  exact (by decide : anotherRevision ∉ rounds observed [storage] 1)
    ((rounds_exact_of_stable _ _ _ stable anotherRevision).mpr h)


/-- Duplicate observations and already stale callers consume no extra rounds. -/
theorem duplicate_budget :
    scanBudget (graph ++ graph) [base, base, left] = 2 := by decide

/-- A family of synthetic keys indexed by declaration length. -/
def vertex (i : Nat) : ArtifactId :=
  key (String.ofList (List.replicate i 'x')) "old"

theorem vertex_inj {i j : Nat} (h : vertex i = vertex j) : i = j := by
  have hl := congrArg (fun a : ArtifactId => a.declaration.toList.length) h
  simpa [vertex, key] using hl

def chain (k : Nat) : List ReuseEdge :=
  (List.range k).map fun i => ⟨vertex (i + 1), vertex i⟩

/-- Exact wavefront, including scans that continue past the end. -/
theorem chain_wave (k n i : Nat) :
    vertex i ∈ rounds (chain k) [vertex 0] n ↔ i ≤ n ∧ i ≤ k := by
  induction n generalizing i with
  | zero =>
    rw [rounds, List.mem_singleton]
    constructor
    · intro h
      have := vertex_inj h
      omega
    · intro h
      have : i = 0 := by omega
      rw [this]
  | succ n ih =>
    rw [rounds, mem_advance, ih]
    constructor
    · rintro (h | ⟨e, he, hc, eq⟩)
      · omega
      · obtain ⟨j, hj, rfl⟩ := List.mem_map.mp he
        have hji : j + 1 = i := vertex_inj eq
        have hlt := List.mem_range.mp hj
        have hprev := (ih j).mp hc
        omega
    · intro h
      by_cases hi : i ≤ n
      · exact .inl ⟨hi, h.2⟩
      · have hi' : i = n + 1 := by omega
        subst i
        exact .inr ⟨⟨vertex (n + 1), vertex n⟩,
          List.mem_map.mpr ⟨n, List.mem_range.mpr (by omega), rfl⟩,
          (ih n).mpr ⟨Nat.le_refl _, by omega⟩, rfl⟩

/-- Every natural budget occurs and is necessary in the worst case. -/
theorem chain_sharp (k : Nat) :
    scanBudget (chain k) [vertex 0] = k ∧
    Reached (chain k) (fun x => x ∈ [vertex 0]) (vertex k) ∧
    ∀ n < k, vertex k ∉ rounds (chain k) [vertex 0] n := by
  have hr := rounds_sound (chain k) [vertex 0] k
    ((chain_wave k k k).mpr ⟨Nat.le_refl _, Nat.le_refl _⟩)
  refine ⟨?_, hr, ?_⟩
  · apply Nat.le_antisymm
    · simpa [chain] using scanBudget_le_length (chain k) [vertex 0]
    · exact ((chain_wave k _ k).mp
        ((rounds_exact_of_budget (chain k) [vertex 0] _ (Nat.le_refl _) (vertex k)).mpr hr)).1
  · intro n hn hm
    exact Nat.not_le_of_lt hn ((chain_wave k n k).mp hm).1

end LibLibTest.ReceiptInvalidation
