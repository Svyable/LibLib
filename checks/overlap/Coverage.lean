import Init
namespace Coverage

/-- The trusted index assigns a stable ordinal to each atomic export record.
    A mutual block has one ordinal and an ordered list of members. -/
structure Member where
  name : String
  typeBytes : String
  dependencies : List String
  deriving DecidableEq

structure Block where
  members : List Member
  raw : String
  deriving DecidableEq

/-- Each worker returns a partial table. Overlap is permitted. -/
abbrev Table := Nat → Option Block

def merge : List Table → Table
  | [], _ => none
  | w :: ws, i => (w i).or (merge ws i)

def Sound (ref : Table) (ws : List Table) : Prop :=
  ∀ w ∈ ws, ∀ i b, w i = some b → ref i = some b

def Complete (ref : Table) (ws : List Table) : Prop :=
  ∀ i b, ref i = some b → ∃ w ∈ ws, w i = some b

theorem local_sound {r : Table} {ws : List Table} (s : Sound r ws)
    (i : Nat) (b : Block) (h : merge ws i = some b) : r i = some b := by
  induction ws with
  | nil => simp [merge] at h
  | cons w ws ih =>
    cases e : w i with
    | none =>
      apply ih (fun v hv => s v (List.mem_cons_of_mem _ hv))
      simpa [merge, e] using h
    | some a =>
      have eq : a = b := by simpa [merge, e] using h
      exact s w (by simp) i b (eq ▸ e)

theorem present {ws : List Table} {w : Table} {i : Nat} {b : Block}
    (hw : w ∈ ws) (e : w i = some b) : merge ws i ≠ none := by
  induction ws with
  | nil => simp at hw
  | cons v vs ih =>
    cases hv : v i with
    | some a => simp [merge, hv]
    | none =>
      rcases List.mem_cons.mp hw with rfl | h
      · simp_all
      · simpa [merge, hv] using ih h

theorem reconstruct {r : Table} {ws : List Table}
    (s : Sound r ws) (c : Complete r ws) : merge ws = r := by
  funext i
  cases e : merge ws i with
  | some b => exact (local_sound s i b e).symm
  | none =>
    cases h : r i with
    | none => rfl
    | some b =>
      obtain ⟨w, hw, ew⟩ := c i b h
      exact (present hw ew e).elim

theorem query {r : Table} {ws : List Table} (s : Sound r ws) (c : Complete r ws)
    {α : Type} (q : Table → α) : q (merge ws) = q r :=
  congrArg q (reconstruct s c)

def Accept (r : Table) (ws : List Table) (required reported : List String) : Prop :=
  Sound r ws ∧ Complete r ws ∧ required.Perm reported

theorem reject {r : Table} {ws : List Table} {req got : List String}
    (bad : (∃ i b, r i = some b ∧ ∀ w ∈ ws, w i ≠ some b) ∨
      (∃ w ∈ ws, ∃ i b, w i = some b ∧ r i ≠ some b) ∨
      (∃ n ∈ req, n ∉ got)) : ¬ Accept r ws req got := by
  rintro ⟨s,c,p⟩
  rcases bad with ⟨i,b,e,h⟩ | ⟨w,hw,i,b,e,h⟩ | ⟨n,hn,h⟩
  · obtain ⟨w,hw,ew⟩ := c i b e
    exact h w hw ew
  · exact h (s w hw i b e)
  · exact h (p.mem_iff.mp hn)

theorem headline {A B C D RH : Prop} (h : A ∧ B ∧ C ∧ D ∧ RH) : RH :=
  h.2.2.2.2

#print axioms reconstruct
#print axioms query
#print axioms reject
#print axioms headline
end Coverage


namespace Coverage
/-- Even exact first-wins equality misses an arbitrary conflicting copy. -/
theorem shadow (r w : Table) (i : Nat) (a b : Block)
    (ha : r i = some a) (hb : w i = some b) (ne : a ≠ b)
    (support : ∀ j, r j = none → w j = none) :
    merge [r,w] = r ∧ ¬ Sound r [r,w] := by
  constructor
  · funext j
    cases h : r j with
    | some _ => simp [merge,h]
    | none => simp [merge,h,support j h]
  · intro s
    exact ne (Option.some.inj (ha.symm.trans (s w (by simp) i b hb)))

mutual
  inductive Tree where
    | branch (children : Forest)
  inductive Forest where
    | nil
    | cons (first : Tree) (rest : Forest)
end

theorem mutual_test : Tree.branch Forest.nil = Tree.branch Forest.nil := rfl
#print axioms shadow
#print axioms mutual_test
#print axioms local_sound
#print axioms present
end Coverage
