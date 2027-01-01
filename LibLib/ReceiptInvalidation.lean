-- SPDX-License-Identifier: 0BSD
import LibLib.Registry

/-!
# Invalidation of exact dependency receipts

A recorded direct-use edge is oriented caller → callee. When an exact callee
key is obsolete, dependent callers require revalidation. The historical ledger
is unchanged. The graph supplied here is an external, fixed observation: this
does not discover dependencies, authenticate issuers, or establish that an
artifact's mathematics is false. For complete invalidation, adapters must
supply all relevant dependency edges; unrecorded edges are not evidence of
absence.
-/

namespace LibLib.Invalidation
open LibLib.Ledger

/-- Reverse reachability from obsolete exact artifact keys, including the seeds. -/
inductive Reached (edges : List ReuseEdge) (seed : ArtifactId → Prop) :
    ArtifactId → Prop
  | seed {a : ArtifactId} : seed a → Reached edges seed a
  | step (e : ReuseEdge) : e ∈ edges → Reached edges seed e.callee →
      Reached edges seed e.caller

/-- A dependency-closed invalidation set contains every caller of a stale callee. -/
def Closed (edges : List ReuseEdge) (S : ArtifactId → Prop) : Prop :=
  ∀ e ∈ edges, S e.callee → S e.caller

theorem reached_closed (edges : List ReuseEdge) (seed : ArtifactId → Prop) :
    Closed edges (Reached edges seed) :=
  fun e he h => Reached.step e he h

/-- Least closed superset, with no assumption of acyclicity or connectivity. -/
theorem reached_least {edges : List ReuseEdge} {seed S : ArtifactId → Prop}
    (hseed : ∀ a, seed a → S a) (hclosed : Closed edges S)
    {a : ArtifactId} (h : Reached edges seed a) : S a := by
  induction h with
  | seed h => exact hseed _ h
  | step e he _ ih => exact hclosed e he ih

theorem reached_mono {edges : List ReuseEdge} {seed next : ArtifactId → Prop}
    (h : ∀ a, seed a → next a) {a : ArtifactId} :
    Reached edges seed a → Reached edges next a :=
  reached_least (fun _ hs => Reached.seed (h _ hs)) (reached_closed edges next)

theorem reached_idem (edges : List ReuseEdge) (seed : ArtifactId → Prop)
    (a : ArtifactId) :
    Reached edges (Reached edges seed) a ↔ Reached edges seed a :=
  ⟨reached_least (fun _ h => h) (reached_closed edges seed), Reached.seed⟩

/-- A batch has exactly the union of the individual invalidation cones. -/
theorem reached_union (edges : List ReuseEdge) (s t : ArtifactId → Prop)
    (a : ArtifactId) :
    Reached edges (fun x => s x ∨ t x) a ↔
      Reached edges s a ∨ Reached edges t a := by
  constructor
  · intro hr
    refine reached_least (S := fun x => Reached edges s x ∨ Reached edges t x) ?_ ?_ hr
    · intro x h
      exact h.elim (fun hs => Or.inl (Reached.seed hs)) (fun ht => Or.inr (Reached.seed ht))
    · intro e he h
      exact h.elim (fun hs => Or.inl (Reached.step e he hs))
        (fun ht => Or.inr (Reached.step e he ht))
  · intro h
    exact h.elim (reached_mono (fun _ hs => Or.inl hs))
      (reached_mono (fun _ ht => Or.inr ht))

/-- Applying a second seed batch after closing the first gives the same final
set as putting both seed batches into one closure. -/
theorem reached_sequential (edges : List ReuseEdge) (s t : ArtifactId → Prop)
    (a : ArtifactId) :
    Reached edges (fun x => Reached edges s x ∨ t x) a ↔
      Reached edges (fun x => s x ∨ t x) a := by
  simp only [reached_union, reached_idem]

/-- No propagation outside any closed set containing the seed. -/
theorem not_reached_of_outside {edges : List ReuseEdge} {seed S : ArtifactId → Prop}
    (hseed : ∀ a, seed a → S a) (hclosed : Closed edges S)
    {a : ArtifactId} (ha : ¬ S a) : ¬ Reached edges seed a :=
  fun hr => ha (reached_least hseed hclosed hr)

/-- One executable scan adds exactly the callers of currently listed stale keys.
Deduplication is native ledger deduplication, not a second identity model. -/
def advance (edges : List ReuseEdge) (xs : List ArtifactId) : List ArtifactId :=
  dedup (xs ++ ((edges.filter fun e => decide (e.callee ∈ xs)).map ReuseEdge.caller))

theorem mem_advance (edges : List ReuseEdge) (xs : List ArtifactId) (a : ArtifactId) :
    a ∈ advance edges xs ↔
      a ∈ xs ∨ ∃ e, e ∈ edges ∧ e.callee ∈ xs ∧ e.caller = a := by
  simp only [advance, mem_dedup, List.mem_append, List.mem_map, List.mem_filter,
    decide_eq_true_eq]
  constructor
  · rintro (h | ⟨e, he, hcaller⟩)
    · exact Or.inl h
    · exact Or.inr ⟨e, he.1, he.2, hcaller⟩
  · rintro (h | ⟨e, he, hcallee, hcaller⟩)
    · exact Or.inl h
    · exact Or.inr ⟨e, ⟨he, hcallee⟩, hcaller⟩

/-- Propagate for a finite number of rounds. A budget-exhausted scan alone
is only a sound lower bound, not a completeness certificate. -/
def rounds (edges : List ReuseEdge) (xs : List ArtifactId) : Nat → List ArtifactId
  | 0 => xs
  | n + 1 => advance edges (rounds edges xs n)

theorem seed_mem_rounds (edges : List ReuseEdge) (xs : List ArtifactId)
    (a : ArtifactId) (h : a ∈ xs) (n : Nat) : a ∈ rounds edges xs n := by
  induction n with
  | zero => exact h
  | succ n ih => exact (mem_advance edges _ a).mpr (Or.inl ih)

theorem rounds_sound (edges : List ReuseEdge) (xs : List ArtifactId)
    (n : Nat) {a : ArtifactId} (h : a ∈ rounds edges xs n) :
    Reached edges (fun x => x ∈ xs) a := by
  induction n generalizing a with
  | zero => exact Reached.seed h
  | succ n ih =>
      rcases (mem_advance edges _ a).mp h with hs | ⟨e, he, hc, rfl⟩
      · exact ih hs
      · exact Reached.step e he (ih hc)

/-- An observed no-growth fixed point certifies exact reachability. Membership
stability, not list ordering, is the required convergence check. -/
theorem rounds_exact_of_stable (edges : List ReuseEdge) (xs : List ArtifactId)
    (n : Nat) (stable : ∀ a, a ∈ advance edges (rounds edges xs n) →
      a ∈ rounds edges xs n) (a : ArtifactId) :
    a ∈ rounds edges xs n ↔ Reached edges (fun x => x ∈ xs) a := by
  refine ⟨rounds_sound edges xs n, ?_⟩
  intro hr
  refine reached_least ?_ ?_ hr
  · intro x hx
    exact seed_mem_rounds edges xs x hx n
  · intro e he hc
    exact stable e.caller ((mem_advance edges _ e.caller).mpr
      (Or.inr ⟨e, he, hc, rfl⟩))

/-- Existing complete receipts can be historical while their artifact awaits
revalidation in the current graph. No historical records are erased. -/
def Active (xs : List Evidence) (edges : List ReuseEdge)
    (seed : ArtifactId → Prop) (a : ArtifactId) : Prop :=
  HasRequiredEvidence xs a ∧ ¬ Reached edges seed a

theorem active_iff_historical_and_not_stale (xs : List Evidence) (edges : List ReuseEdge)
    (seed : ArtifactId → Prop) (a : ArtifactId) :
    Active xs edges seed a ↔ HasRequiredEvidence xs a ∧ ¬ Reached edges seed a := Iff.rfl

theorem historical_but_inactive {xs : List Evidence} {edges : List ReuseEdge}
    {seed : ArtifactId → Prop} {a : ArtifactId}
    (h : HasRequiredEvidence xs a) (stale : Reached edges seed a) :
    HasRequiredEvidence xs a ∧ ¬ Active xs edges seed a :=
  ⟨h, fun ha => ha.2 stale⟩

/-- The operational reader may use a certified scan rather than a reachability
oracle; exact equivalence is conditional on the checked fixed point. -/
theorem active_iff_stable_scan (xs : List Evidence) (edges : List ReuseEdge)
    (obsolete : List ArtifactId) (n : Nat)
    (stable : ∀ a, a ∈ advance edges (rounds edges obsolete n) →
      a ∈ rounds edges obsolete n) (a : ArtifactId) :
    Active xs edges (fun x => x ∈ obsolete) a ↔
      HasRequiredEvidence xs a ∧ a ∉ rounds edges obsolete n := by
  rw [Active, rounds_exact_of_stable edges obsolete n stable a]

/-- Count keys in a fixed inventory still absent from the scan. -/
def missingKeys (xs : List ArtifactId) : List ArtifactId → Nat
  | [] => 0
  | a :: rest => (if a ∈ xs then 0 else 1) + missingKeys xs rest

/-- Count distinct callers outside the seed. Repeated observations cost no
extra rounds, even when they mention different dependencies. -/
def scanBudget (edges : List ReuseEdge) (xs : List ArtifactId) : Nat :=
  missingKeys xs (dedup (edges.map ReuseEdge.caller))

theorem missingKeys_mono {xs ys : List ArtifactId}
    (sub : ∀ a, a ∈ xs → a ∈ ys) (keys : List ArtifactId) :
    missingKeys ys keys ≤ missingKeys xs keys := by
  induction keys with
  | nil => exact Nat.le_refl 0
  | cons a rest ih =>
    rw [missingKeys, missingKeys]
    by_cases hx : a ∈ xs
    · rw [ite_eq_left hx, ite_eq_left (sub a hx)]
      omega
    · rw [ite_eq_right hx]
      split <;> omega

theorem missingKeys_strict {xs ys : List ArtifactId}
    (sub : ∀ a, a ∈ xs → a ∈ ys) {a : ArtifactId}
    (hx : a ∉ xs) (hy : a ∈ ys) {keys : List ArtifactId} (ha : a ∈ keys) :
    missingKeys ys keys < missingKeys xs keys := by
  induction keys with
  | nil => simp at ha
  | cons b rest ih =>
    rw [missingKeys, missingKeys]
    rcases List.mem_cons.mp ha with h | h
    · subst b
      rw [ite_eq_left hy, ite_eq_right hx]
      have := missingKeys_mono sub rest
      omega
    · have ht := ih h
      by_cases hb : b ∈ xs
      · rw [ite_eq_left (sub b hb), ite_eq_left hb]
        omega
      · rw [ite_eq_right hb]
        split <;> omega

/-- Every unfinished scan consumes at least one unit of the remaining budget. -/
theorem scanBudget_drop (edges : List ReuseEdge) (xs : List ArtifactId)
    {a : ArtifactId} (ha : Reached edges (fun x => x ∈ xs) a) (hn : a ∉ xs) :
    scanBudget edges (advance edges xs) < scanBudget edges xs := by
  have grow : ∃ b, b ∈ advance edges xs ∧ b ∉ xs := by
    apply Classical.byContradiction
    intro h
    apply hn
    refine reached_least (S := fun x => x ∈ xs) (fun _ hx => hx) ?_ ha
    intro e he hc
    apply Classical.byContradiction
    intro hm
    exact h ⟨e.caller, (mem_advance edges xs _).mpr (.inr ⟨e, he, hc, rfl⟩), hm⟩
  obtain ⟨b, hb, hm⟩ := grow
  refine missingKeys_strict (fun x hx => (mem_advance edges xs x).mpr (.inl hx)) hm hb ?_
  rw [mem_dedup, List.mem_map]
  rcases (mem_advance edges xs b).mp hb with h | ⟨e, he, _, eq⟩
  · exact False.elim (hm h)
  · exact ⟨e, he, eq⟩

/-- If even one reachable key is still missing, the elapsed rounds plus
the outstanding inventory cannot exceed the original inventory. -/
theorem unfinished_budget (edges : List ReuseEdge) (xs : List ArtifactId)
    (n : Nat) {a : ArtifactId} (ha : Reached edges (fun x => x ∈ xs) a)
    (hn : a ∉ rounds edges xs n) :
    n + scanBudget edges (rounds edges xs n) ≤ scanBudget edges xs := by
  induction n with
  | zero => simp [rounds]
  | succ n ih =>
    have prev : a ∉ rounds edges xs n :=
      fun h => hn ((mem_advance edges _ a).mpr (.inl h))
    have bound := ih prev
    have drop := scanBudget_drop edges (rounds edges xs n)
      (reached_mono (fun x hx => seed_mem_rounds edges xs x hx n) ha) prev
    rw [rounds]
    omega

/-- Exact coverage without testing convergence, including cyclic graphs. -/
theorem rounds_exact_of_budget (edges : List ReuseEdge) (xs : List ArtifactId)
    (n : Nat) (budget : scanBudget edges xs ≤ n) (a : ArtifactId) :
    a ∈ rounds edges xs n ↔ Reached edges (fun x => x ∈ xs) a := by
  refine ⟨rounds_sound edges xs n, ?_⟩
  intro ha
  apply Classical.byContradiction
  intro hn
  have bound := unfinished_budget edges xs n ha hn
  have drop := scanBudget_drop edges (rounds edges xs n)
    (reached_mono (fun x hx => seed_mem_rounds edges xs x hx n) ha) hn
  omega

theorem active_iff_budget_scan (xs : List Evidence) (edges : List ReuseEdge)
    (obsolete : List ArtifactId) (a : ArtifactId) :
    Active xs edges (fun x => x ∈ obsolete) a ↔
      HasRequiredEvidence xs a ∧ a ∉ rounds edges obsolete (scanBudget edges obsolete) := by
  rw [Active, rounds_exact_of_budget edges obsolete _ (Nat.le_refl _) a]

/-- The distinct-key budget never exceeds the number of raw observations. -/
theorem scanBudget_le_length (edges : List ReuseEdge) (xs : List ArtifactId) :
    scanBudget edges xs ≤ edges.length := by
  unfold scanBudget
  induction edges with
  | nil => exact Nat.le_refl 0
  | cons e es ih =>
    rw [List.map_cons, dedup, insertUnique, List.length_cons]
    split
    · omega
    · rw [missingKeys]
      split <;> omega

end LibLib.Invalidation
