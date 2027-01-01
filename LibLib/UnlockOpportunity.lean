-- SPDX-License-Identifier: 0BSD
import LibLib.Antichain

/-!
# Boolean prerequisite unlocks

A list denotes its set of members; monotonicity makes representation/order
irrelevant. These are declared, evidence-backed prerequisite models, not
inferred source imports or author activity. A successful bundle is a model
claim, not evidence that any theorem is proved.

The monotone Boolean submodular classification is classical; see
Balcan and Harvey, *Learning Submodular Functions*, Appendix A
(https://www.math.uwaterloo.ca/~harvey/Publications/LearningSubmodular/LearningSubmodular.pdf).
The standard submodular greedy guarantee is for submodular objectives;
see Nemhauser, Wolsey and Fisher (1978), DOI 10.1007/BF01588971.
-/
set_option autoImplicit false
namespace LibLib.Opportunity

variable {α : Type} [DecidableEq α]

def Mono (f : List α → Bool) : Prop :=
  ∀ {a b : List α}, a ⊆ b → f a=true → f b=true

def value (b : Bool) : Nat := if b then 1 else 0

def meet (a b : List α) : List α := a.filter (fun x=>b.contains x)

theorem mem_meet {a b : List α} {x : α} :
    x∈meet a b ↔ x∈a ∧ x∈b := by simp [meet]

theorem meet_left (a b : List α) : meet a b ⊆ a :=
  fun _ h=>(mem_meet.mp h).1

theorem meet_right (a b : List α) : meet a b ⊆ b :=
  fun _ h=>(mem_meet.mp h).2

def Submodular (f : List α → Bool) : Prop :=
  ∀ a b, value (f (a++b))+value (f (meet a b))≤value (f a)+value (f b)

def Supermodular (f : List α → Bool) : Prop :=
  ∀ a b, value (f a)+value (f b)≤value (f (a++b))+value (f (meet a b))

def OrForm (f : List α → Bool) : Prop :=
  ∀ xs, f xs=true ↔ f []=true ∨ ∃ x∈xs,f [x]=true

def MeetClosed (f : List α → Bool) : Prop :=
  ∀ a b, f a=true → f b=true → f (meet a b)=true

theorem union_iff_submod (f : List α → Bool) (hf : Mono f) :
    Submodular f ↔ ∀ a b, f (a++b)=true ↔ f a=true ∨ f b=true := by
  constructor
  · intro hs a b
    constructor
    · intro hu
      cases ha : f a
      · cases hb : f b
        · have h := hs a b
          simp [value,ha,hb,hu] at h
        · exact Or.inr rfl
      · exact Or.inl rfl
    · intro h
      rcases h with h|h
      · exact hf (fun x hx=>List.mem_append.mpr (Or.inl hx)) h
      · exact hf (fun x hx=>List.mem_append.mpr (Or.inr hx)) h
  · intro hs a b
    have hu := hs a b
    have hi := hf (meet_left a b)
    have hj := hf (meet_right a b)
    cases ha : f a <;> cases hb : f b <;> cases hc : f (a++b) <;> cases hd : f (meet a b) <;>
      simp_all [value]

theorem submodular_iff_or (f : List α → Bool) (hf : Mono f) :
    Submodular f ↔ OrForm f := by
  rw [union_iff_submod f hf]
  constructor
  · intro h xs
    constructor
    · intro hs
      induction xs with
      | nil => exact Or.inl hs
      | cons x xs ih =>
        have h' : f ([x]++xs)=true := hs
        rcases (h [x] xs).mp h' with hsing|ht
        · exact Or.inr ⟨x,by simp,hsing⟩
        · rcases ih ht with h0|⟨y,hy,h1⟩
          · exact Or.inl h0
          · exact Or.inr ⟨y,List.mem_cons_of_mem _ hy,h1⟩
    · intro hs
      rcases hs with h0|⟨x,hx,h1⟩
      · exact hf (by simp) h0
      · exact hf (by simpa using hx) h1
  · intro h a b
    constructor
    · intro hu
      rcases (h (a++b)).mp hu with h0|⟨x,hx,h1⟩
      · exact Or.inl ((h a).mpr (Or.inl h0))
      · rcases List.mem_append.mp hx with hx|hx
        · exact Or.inl ((h a).mpr (Or.inr ⟨x,hx,h1⟩))
        · exact Or.inr ((h b).mpr (Or.inr ⟨x,hx,h1⟩))
    · intro h'
      rcases h' with ha|hb
      · exact hf (fun x hx=>List.mem_append.mpr (Or.inl hx)) ha
      · exact hf (fun x hx=>List.mem_append.mpr (Or.inr hx)) hb

theorem supermodular_iff_meet (f : List α → Bool) (hf : Mono f) :
    Supermodular f ↔ MeetClosed f := by
  constructor
  · intro hs a b ha hb
    have hu : f (a++b)=true := hf (fun x hx=>List.mem_append.mpr (Or.inl hx)) ha
    have h := hs a b
    cases hm : f (meet a b)
    · simp [value,ha,hb,hu,hm] at h
    · rfl
  · intro hs a b
    have hA := hf (show a⊆a++b from fun _ hx=>List.mem_append.mpr (Or.inl hx))
    have hB := hf (show b⊆a++b from fun _ hx=>List.mem_append.mpr (Or.inr hx))
    have hM := hs a b
    cases ha : f a <;> cases hb : f b <;> cases hu : f (a++b) <;> cases hm : f (meet a b) <;>
      simp_all [value]

def Minimal (f : List α → Bool) (m : List α) : Prop :=
  f m=true ∧ ∀ t, t⊆m → f t=true → m⊆t

/-- There is an inclusion-minimal successful subset of every finite success. -/
theorem minimal_below (f : List α → Bool) (hf : Mono f) (xs : List α)
    (hs : f xs=true) : ∃ m, m⊆xs ∧ Minimal f m := by
  by_cases hm : Minimal f xs
  · exact ⟨xs,fun _ h=>h,hm⟩
  · have hex : ∃ t : List α, t⊆xs ∧ f t=true ∧ ¬xs⊆t := by
      apply Classical.byContradiction
      intro hn
      apply hm
      refine ⟨hs,?_⟩
      intro t hsub ht
      apply Classical.byContradiction
      intro hn'
      exact hn ⟨t,hsub,ht,hn'⟩
    obtain ⟨t,hsub,ht,hn⟩ := hex
    let r := meet xs t
    have htr : t⊆r := fun x hx=>mem_meet.mpr ⟨hsub hx,hx⟩
    have hr := hf htr ht
    have hex' : ∃ x∈xs,x∉t := by
      apply Classical.byContradiction
      intro h
      apply hn
      intro x hx
      apply Classical.byContradiction
      intro h'
      exact h ⟨x,hx,h'⟩
    obtain ⟨x,hx,hnot⟩ := hex'
    have hlt : r.length<xs.length := by
      apply List.length_filter_lt_length_iff_exists.mpr
      exact ⟨x,hx,by simp [hnot]⟩
    obtain ⟨m,hms,hmin⟩ := minimal_below f hf r hr
    exact ⟨m,fun y hy=>(meet_left xs t) (hms hy),hmin⟩
termination_by xs.length

def SingletonMinimal (f : List α → Bool) : Prop :=
  ∀ m, Minimal f m → m⊆[] ∨ ∃ x∈m,m⊆[x]

theorem submodular_iff_minimal_singletons (f : List α → Bool) (hf : Mono f) :
    Submodular f ↔ SingletonMinimal f := by
  rw [submodular_iff_or f hf]
  constructor
  · intro h m hm
    rcases (h m).mp hm.1 with h0|⟨x,hx,h1⟩
    · exact Or.inl (hm.2 [] (by simp) h0)
    · exact Or.inr ⟨x,hx,hm.2 [x] (by simpa using hx) h1⟩
  · intro h xs
    constructor
    · intro hs
      obtain ⟨m,hsub,hm⟩ := minimal_below f hf xs hs
      rcases h m hm with he|⟨x,hx,he⟩
      · exact Or.inl (hf he hm.1)
      · exact Or.inr ⟨x,hsub hx,hf he hm.1⟩
    · intro hs
      rcases hs with h0|⟨x,hx,h1⟩
      · exact hf (by simp) h0
      · exact hf (by simpa using hx) h1

def Principal (f : List α → Bool) : Prop :=
  ∃ m : List α, ∀ xs, f xs=true ↔ m⊆xs

theorem supermodular_iff_principal (f : List α → Bool) (hf : Mono f) :
    Supermodular f ↔ (∀ xs,f xs=false) ∨ Principal f := by
  rw [supermodular_iff_meet f hf]
  constructor
  · intro hm
    by_cases hex : ∃ xs,f xs=true
    · obtain ⟨xs,hs⟩ := hex
      obtain ⟨m,_,hmin⟩ := minimal_below f hf xs hs
      right
      refine ⟨m,fun ys=>⟨?_,?_⟩⟩
      · intro hy
        have h := hmin.2 (meet m ys) (meet_left m ys) (hm m ys hmin.1 hy)
        exact fun x hx=>(meet_right m ys) (h hx)
      · intro h
        exact hf h hmin.1
    · left
      intro xs
      cases hx : f xs
      · rfl
      · exact (hex ⟨xs,hx⟩).elim
  · intro hm a b ha hb
    rcases hm with hn|⟨m,hm⟩
    · simp [hn a] at ha
    · apply (hm (meet a b)).mpr
      intro x hx
      exact mem_meet.mpr ⟨(hm a).mp ha hx,(hm b).mp hb hx⟩

/-- A successful OR of verified, explicitly supplied alternative bundles.
No dependency requirement is inferred from graph edges. -/
def bundleUnlock (bundles : List (List α)) (available : List α) : Bool :=
  bundles.any fun b=> b.all fun x=>available.contains x

theorem bundleUnlock_iff (bundles : List (List α)) (available : List α) :
    bundleUnlock bundles available=true ↔ LibLib.Ledger.Cut.Hits bundles available := by
  unfold bundleUnlock LibLib.Ledger.Cut.Hits
  constructor
  · intro h
    obtain ⟨b,hb,ht⟩ := List.any_eq_true.mp h
    refine ⟨b,hb,?_⟩
    intro x hx
    simpa using List.all_eq_true.mp ht x hx
  · rintro ⟨b,hb,ht⟩
    apply List.any_eq_true.mpr
    refine ⟨b,hb,List.all_eq_true.mpr ?_⟩
    intro x hx
    simpa using ht hx

theorem bundle_mono (bundles : List (List α)) : Mono (bundleUnlock bundles) := by
  intro a b hsub ha
  obtain ⟨u,hu,hua⟩ := (bundleUnlock_iff bundles a).mp ha
  exact (bundleUnlock_iff bundles b).mpr ⟨u,hu,fun x hx=>hsub (hua hx)⟩

theorem bundle_prune_preserves (bundles : List (List α)) (available : List α) :
    bundleUnlock (LibLib.Ledger.Cut.prune bundles) available=bundleUnlock bundles available := by
  have h : bundleUnlock (LibLib.Ledger.Cut.prune bundles) available=true ↔
      bundleUnlock bundles available=true := by
    rw [bundleUnlock_iff,bundleUnlock_iff,LibLib.Ledger.Cut.hits_prune]
    simp [LibLib.Ledger.Cut.Hits]
  cases ha : bundleUnlock (LibLib.Ledger.Cut.prune bundles) available <;>
    cases hb : bundleUnlock bundles available <;> simp_all

def andTwo : List Nat → Bool := bundleUnlock [[0,1]]
def orTwo : List Nat → Bool := bundleUnlock [[0],[1]]

theorem and_not_submodular : ¬Submodular andTwo := by
  intro h
  have hh := h [0] [1]
  exact (by decide : ¬(value (andTwo ([0]++[1]))+value (andTwo (meet [0] [1]))≤
    value (andTwo [0])+value (andTwo [1]))) hh

theorem or_not_supermodular : ¬Supermodular orTwo := by
  intro h
  have hh := h [0] [1]
  exact (by decide : ¬(value (orTwo [0])+value (orTwo [1])≤
    value (orTwo ([0]++[1]))+value (orTwo (meet [0] [1])))) hh

def bundleScore (M : Nat) (xs : List Nat) : Nat :=
  M*value (andTwo xs)+value (xs.contains 2)

theorem forced_distractor (M : Nat) :
    bundleScore M [0]=0 ∧ bundleScore M [1]=0 ∧ bundleScore M [2]=1 := by
  simp [bundleScore,value,andTwo,bundleUnlock]

theorem distractor_cannot_complete (M x : Nat) (hx : x=0 ∨ x=1 ∨ x=2) :
    bundleScore M [2,x]=1 := by
  rcases hx with rfl|rfl|rfl <;> simp [bundleScore,value,andTwo,bundleUnlock]

theorem complementary_pair (M : Nat) : bundleScore M [0,1]=M := by
  simp [bundleScore,value,andTwo,bundleUnlock]

#print axioms union_iff_submod
#print axioms submodular_iff_or
#print axioms supermodular_iff_meet
#print axioms minimal_below
#print axioms submodular_iff_minimal_singletons
#print axioms supermodular_iff_principal
#print axioms bundleUnlock_iff
#print axioms bundle_mono
#print axioms bundle_prune_preserves
#print axioms and_not_submodular
#print axioms or_not_supermodular
#print axioms forced_distractor
#print axioms distractor_cannot_complete
#print axioms complementary_pair
end LibLib.Opportunity
