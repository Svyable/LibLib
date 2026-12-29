-- SPDX-License-Identifier: 0BSD
import Std

/-! Single-assignment, fixed order, no reloads. An event may define multiple
items after all its reads. The model counts table entries at event boundaries,
excluding temporaries and objects retained by clients. -/
namespace LibLib.LastUse

structure Event (ι : Type) where
  reads : List ι
  writes : List ι

variable {ι V : Type}

/-- The unique necessary set at a cut in a legal single-assignment trace. -/
def Live (past future : List (Event ι)) (i : ι) : Prop :=
  i ∈ past.flatMap Event.writes ∧ i ∈ future.flatMap Event.reads

/-- Necessary at any cut whose two sides have disjoint writes.
Local laws need only hold on splits of the actual trace. -/
theorem necessary (keep : List (Event ι) → List (Event ι) → ι → Prop)
    (p f : List (Event ι)) (i : ι)
    (serve : ∀ a e b, a ++ e :: b = p ++ f → i ∈ e.reads → keep a (e :: b) i)
    (step : ∀ a e b, a ++ e :: b = p ++ f →
      keep (a ++ [e]) b i → keep a (e :: b) i ∨ i ∈ e.writes)
    (fresh : i ∉ f.flatMap Event.writes)
    (h : Live p f i) : keep p f i := by
  have read := h.2
  clear h
  induction f generalizing p with
  | nil => simp at read
  | cons e f ih =>
    simp only [List.flatMap_cons, List.mem_append, not_or] at fresh
    rcases List.mem_append.mp (show i ∈ e.reads ++ f.flatMap Event.reads from read) with now | later
    · exact serve p e f rfl now
    · have eq : (p ++ [e]) ++ f = p ++ e :: f := by simp
      exact (step p e f rfl (ih (p ++ [e])
        (fun a d b he => serve a d b (he.trans eq))
        (fun a d b he => step a d b (he.trans eq)) fresh.2 later)).resolve_right fresh.1

theorem step_live (p : List (Event ι)) (e : Event ι) (f : List (Event ι)) (i : ι) :
    Live (p ++ [e]) f i ↔
      (Live p (e :: f) i ∨ i ∈ e.writes) ∧ i ∈ f.flatMap Event.reads := by
  simp [Live]
  grind

/-- A full table with future-dead bindings dropped. -/
def trim [DecidableEq ι] (f : List (Event ι)) (table : ι → Option V) (i : ι) :=
  if i ∈ f.flatMap Event.reads then table i else none

/-- A consumer sees the same ordered values, including repeated reads and
missing references. No successful lookup is assumed. -/
theorem read_eq [DecidableEq ι] (table : ι → Option V) (e : Event ι) (f : List (Event ι)) :
    e.reads.map (trim (e :: f) table) = e.reads.map table := by
  apply List.map_congr_left
  intro i hi
  simp [trim, hi]

def update [DecidableEq ι] (e : Event ι) (values : ι → V) (table : ι → Option V) (i : ι) :=
  if i ∈ e.writes then some (values i) else table i

theorem commute [DecidableEq ι] (table : ι → Option V) (e : Event ι) (f : List (Event ι))
    (values : ι → V) :
    trim f (update e values (trim (e :: f) table)) = trim f (update e values table) := by
  funext i
  by_cases h : i ∈ f.flatMap Event.reads <;> simp [trim, update, h]

/-- The consumer may compute new values and change its state based on
its entire sequence of lookups. -/
variable {S : Type}
def run [DecidableEq ι] (consume : S → Event ι → List (Option V) → S × (ι → V))
    (evict : Bool) (s : S) (table : ι → Option V) : List (Event ι) → S
  | [] => s
  | e :: f =>
    let r := consume s e (e.reads.map table)
    let t := update e r.2 table
    run consume evict r.1 (if evict then trim f t else t) f

theorem replay_eq [DecidableEq ι] (consume : S → Event ι → List (Option V) → S × (ι → V))
    (s : S) (table : ι → Option V) (trace : List (Event ι)) :
    run consume true s (trim trace table) trace = run consume false s table trace := by
  induction trace generalizing s table with
  | nil => rfl
  | cons e f ih =>
    simp only [run, read_eq, commute, Bool.false_eq_true, ↓reduceIte]
    apply ih

/-- A fixed trace has fresh writes across every cut. -/
def Fresh (t : List (Event ι)) : Prop :=
  ∀ p f, p ++ f = t → ∀ i, i ∈ p.flatMap Event.writes → i ∉ f.flatMap Event.writes

def Admissible (t : List (Event ι)) (keep : List (Event ι) → List (Event ι) → ι → Prop) : Prop :=
  ∀ a e b, a ++ e :: b = t → ∀ i,
    (i ∈ e.reads → keep a (e :: b) i) ∧
    (keep (a ++ [e]) b i → keep a (e :: b) i ∨ i ∈ e.writes)

theorem feasible (t : List (Event ι))
    (ordered : ∀ a e b, a ++ e :: b = t → ∀ i ∈ e.reads, i ∈ a.flatMap Event.writes) :
    Admissible t Live := by
  intro a e b eq i
  exact ⟨fun h => ⟨ordered a e b eq i h, List.mem_append.mpr (.inl h)⟩,
    fun h => ((step_live a e b i).mp h).1⟩

/-- A capacity certificate for every cut. The list of charged IDs can
represent a single memory pool, and weights need not be uniform. -/
noncomputable def load (pool : List ι) (w : ι → Nat) (resident : ι → Prop) : Nat := by
  classical
  exact (pool.map fun i => if resident i then w i else 0).sum

theorem capacity_optimal (t : List (Event ι)) (fresh : Fresh t)
    (keep : List (Event ι) → List (Event ι) → ι → Prop) (ok : Admissible t keep)
    (pool : List ι) (w : ι → Nat) (cap : Nat)
    (fits : ∀ p f, p ++ f = t → load pool w (keep p f) ≤ cap) :
    ∀ p f, p ++ f = t → load pool w (Live p f) ≤ cap := by
  classical
  intro p f eq
  apply Nat.le_trans _ (fits p f eq)
  have sub (i : ι) (h : Live p f i) : keep p f i :=
    necessary keep p f i
      (fun a e b he => (ok a e b (he.trans eq) i).1)
      (fun a e b he => (ok a e b (he.trans eq) i).2)
      (fresh p f eq i h.1) h
  clear fits
  induction pool with
  | nil => exact Nat.le_refl _
  | cons i pool ih =>
    simp only [load, List.map_cons, List.sum_cons] at *
    apply Nat.add_le_add _ ih
    by_cases h : Live p f i
    · simp [h, sub i h]
    · simp [h]

end LibLib.LastUse
