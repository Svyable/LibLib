-- SPDX-License-Identifier: 0BSD
import Std

/-!
# Three competing explanations for a binary audit trace

Each hypothesis predicts a binary word. Under hypothesis i at most eᵢ
answers may flip. The tests are fixed before the observations. For example,
under a single necessary donor model a bit can ask whether removing a
specified subset breaks the build. The theorem does not establish this
model for a particular build or certify an individual dependency.
-/
namespace LibLib.BinaryAudit

def gap (x y : Bool) : Nat := if x = y then 0 else 1

/-- Only used on words of equal length. -/
def dist : List Bool → List Bool → Nat
  | x :: xs, y :: ys => gap x y + dist xs ys
  | _, _ => 0

/-- No possible observation fits both predictions. -/
def Apart (xs ys : List Bool) (a b : Nat) : Prop :=
  ∀ zs : List Bool, zs.length = xs.length → dist xs zs ≤ a → dist ys zs ≤ b → False

private theorem overlap {xs ys : List Bool} {a b : Nat}
    (h : xs.length = ys.length) (d : dist xs ys ≤ a + b) :
    ∃ zs : List Bool, zs.length = xs.length ∧ dist xs zs ≤ a ∧ dist ys zs ≤ b := by
  induction xs generalizing ys a b with
  | nil =>
    have : ys = [] := List.length_eq_zero_iff.mp h.symm
    subst ys
    exact ⟨[], rfl, Nat.zero_le _, Nat.zero_le _⟩
  | cons x xs ih =>
    cases ys with
    | nil => simp at h
    | cons y ys =>
      simp only [List.length_cons, Nat.succ.injEq] at h
      simp only [dist] at d
      by_cases ha : gap x y ≤ a
      · obtain ⟨zs, hz, hx, hy⟩ := ih (ys := ys) (a := a - gap x y) (b := b) h (by omega)
        refine ⟨y :: zs, by simp [hz], ?_, ?_⟩
        · simp only [dist]
          omega
        · simpa [dist, gap] using hy
      · have hg : gap y x = gap x y := by cases x <;> cases y <;> decide
        obtain ⟨zs, hz, hx, hy⟩ := ih (ys := ys) (a := a) (b := b - gap x y) h (by omega)
        refine ⟨x :: zs, by simp [hz], ?_, ?_⟩
        · simpa [dist, gap] using hx
        · simp only [dist, hg]
          have : gap x y ≤ 1 := by cases x <;> cases y <;> decide
          omega

private theorem bounds {xs ys zs : List Bool}
    (h : xs.length = ys.length) (k : zs.length = xs.length) :
    dist xs ys ≤ dist xs zs + dist ys zs ∧
    ∃ k : Nat, dist xs ys + dist xs zs + dist ys zs = 2 * k ∧ k ≤ xs.length := by
  induction xs generalizing ys zs with
  | nil =>
    have ey : ys = [] := List.length_eq_zero_iff.mp h.symm
    have ez : zs = [] := List.length_eq_zero_iff.mp k
    subst ys
    subst zs
    exact ⟨by decide, 0, rfl, Nat.le_refl _⟩
  | cons x xs ih =>
    cases ys with
    | nil => simp at h
    | cons y ys =>
      cases zs with
      | nil => simp at k
      | cons z zs =>
        simp only [List.length_cons, Nat.succ.injEq] at h k
        obtain ⟨tail, m, hm, lm⟩ := ih h k
        have bits : gap x y ≤ gap x z + gap y z ∧
            (gap x y + gap x z + gap y z = 0 ∨ gap x y + gap x z + gap y z = 2) := by
          cases x <;> cases y <;> cases z <;> decide
        simp only [dist, List.length_cons]
        refine ⟨by omega, ?_⟩
        rcases bits.2 with hzero | htwo
        · exact ⟨m, by omega, by omega⟩
        · exact ⟨m + 1, by omega, by omega⟩

theorem apart_iff {xs ys : List Bool} {a b : Nat} (h : xs.length = ys.length) :
    Apart xs ys a b ↔ a + b < dist xs ys := by
  constructor
  · intro sep
    apply Nat.lt_of_not_ge
    intro d
    obtain ⟨zs, hz, hx, hy⟩ := overlap h d
    exact sep zs hz hx hy
  · intro d zs hz hx hy
    have := (bounds h hz).1
    omega

def Feasible (a b c n : Nat) : Prop :=
  ∃ x y z : List Bool, x.length = n ∧ y.length = n ∧ z.length = n ∧
    Apart x y a b ∧ Apart x z a c ∧ Apart y z b c

private theorem block (n : Nat) (x y : Bool) (xs ys : List Bool) :
    dist (List.replicate n x ++ xs) (List.replicate n y ++ ys) =
      n * gap x y + dist xs ys := by
  induction n with
  | zero => simp
  | succ n ih =>
    simp only [List.replicate_succ, List.cons_append, dist, ih, Nat.succ_mul]
    omega

/-- Three blocks of singleton checks, shortening the last by one. -/
def word (a b c : Nat) (x y z : Bool) : List Bool :=
  List.replicate (a + 1) x ++ (List.replicate (b + 1) y ++ (List.replicate c z ++ []))

theorem minimum (a b c n : Nat) : Feasible a b c n ↔ a + b + c + 2 ≤ n := by
  constructor
  · rintro ⟨x, y, z, hx, hy, hz, xy, xz, yz⟩
    have p := (apart_iff (hx.trans hy.symm)).mp xy
    have q := (apart_iff (hx.trans hz.symm)).mp xz
    have r := (apart_iff (hy.trans hz.symm)).mp yz
    obtain ⟨m, hm, lm⟩ := (bounds (hx.trans hy.symm) (hz.trans hx.symm)).2
    omega
  · intro hn
    let t := n - (a + b + 2)
    have ht : c ≤ t := by omega
    have len (x y z : Bool) : (word a b t x y z).length = n := by
      simp only [word, List.length_append, List.length_replicate, List.length_nil]
      omega
    refine ⟨word a b t true false false, word a b t false true false,
      word a b t false false true, len _ _ _, len _ _ _, len _ _ _, ?_, ?_, ?_⟩
    all_goals
      refine (apart_iff (by simp only [len])).mpr ?_
      unfold word
      rw [block, block, block]
      simp [gap, dist] <;> omega

/-- At the optimum the three distances have exactly one unit of total
slack beyond their required minima. No optimum can waste a constant bit. -/
theorem tight_distances {x y z : List Bool} {a b c : Nat}
    (hx : x.length = a + b + c + 2) (hy : y.length = x.length)
    (hz : z.length = x.length) (xy : Apart x y a b)
    (xz : Apart x z a c) (yz : Apart y z b c) :
    dist x y + dist x z + dist y z = 2 * x.length := by
  have p := (apart_iff hy.symm).mp xy
  have q := (apart_iff hz.symm).mp xz
  have r := (apart_iff (hy.trans hz.symm)).mp yz
  obtain ⟨k, hk, lk⟩ := (bounds hy.symm hz).2
  omega

end LibLib.BinaryAudit
