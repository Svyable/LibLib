-- SPDX-License-Identifier: 0BSD
import Std

namespace LibLib.Credit

abbrev Share := String × Nat

def total : List Share → Nat
  | [] => 0
  | s :: ss => s.2 + total ss

theorem append_total (xs ys : List Share) :
    total (xs ++ ys) = total xs + total ys := by
  induction xs with
  | nil => exact (Nat.zero_add _).symm
  | cons s ss ih =>
    change s.2 + total (ss ++ ys) = (s.2 + total ss) + total ys
    rw [ih, Nat.add_assoc]

/-- One accepted event has a fixed budget, even with arbitrary coauthors. -/
structure Event where
  shares : List Share
  balanced : total shares = 1000

def payouts : List Event → List Share
  | [] => []
  | e :: es => e.shares ++ payouts es

theorem conserve (es : List Event) :
    total (payouts es) = 1000 * es.length := by
  induction es with
  | nil => rfl
  | cons e es ih =>
    change total (e.shares ++ payouts es) = 1000 * (es.length + 1)
    rw [append_total, e.balanced, ih, Nat.mul_succ, Nat.add_comm 1000]

/-- Crediting a single account leaves exactly the other accounts' balance. -/
theorem partition (p : Share → Bool) (xs : List Share) :
    total (xs.filter p) + total (xs.filter (fun x => !(p x))) = total xs := by
  induction xs with
  | nil => rfl
  | cons x xs ih =>
    cases h : p x with
    | false =>
      rw [List.filter_cons, List.filter_cons, h]
      change total (xs.filter p) + (x.2 + total (xs.filter (fun a => !(p a)))) = x.2 + total xs
      rw [Nat.add_left_comm, ih]
    | true =>
      rw [List.filter_cons, List.filter_cons, h]
      change (x.2 + total (xs.filter p)) + total (xs.filter (fun a => !(p a))) = x.2 + total xs
      rw [Nat.add_assoc, ih]

/-- Store children before their parents. In that order a single pass
    suffices. In other orders this pass can miss ancestors. -/
structure Work where
  id : String
  parents : List String
  allocation : Event

def lineage (wanted : List String) : List Work → List Work
  | [] => []
  | w :: ws =>
    if w.id ∈ wanted then w :: lineage (w.parents ++ wanted) ws
    else lineage wanted ws

/-- Only membership matters, even if multiple paths ask for the same work. -/
theorem lineage_congr (ws : List Work) (s t : List String)
    (h : ∀ k, k ∈ s ↔ k ∈ t) : lineage s ws = lineage t ws := by
  induction ws generalizing s t with
  | nil => rfl
  | cons w ws ih =>
    by_cases hw : w.id ∈ s
    · have ht := (h w.id).mp hw
      have h' : ∀ k, k ∈ w.parents ++ s ↔ k ∈ w.parents ++ t := by
        intro k
        simp only [List.mem_append, h k]
      simp only [lineage, hw, ht, ↓reduceIte, ih _ _ h']
    · have ht : w.id ∉ t := fun hx => hw ((h w.id).mpr hx)
      simp only [lineage, hw, ht, ↓reduceIte, ih _ _ h]

theorem lineage_sublist (ws : List Work) (s : List String) :
    (lineage s ws).Sublist ws := by
  induction ws generalizing s with
  | nil => exact .slnil
  | cons w ws ih =>
    rw [lineage]
    split
    · exact .cons_cons w (ih _)
    · exact .cons w (ih _)

/-- Multiple paths to a shared ancestor cannot repeat its budget. -/
theorem lineage_nodup (ws : List Work) (s : List String)
    (h : (ws.map Work.id).Nodup) :
    ((lineage s ws).map Work.id).Nodup :=
  h.sublist ((lineage_sublist ws s).map Work.id)

theorem lineage_budget (ws : List Work) (s : List String) :
    total (payouts ((lineage s ws).map Work.allocation)) ≤ 1000 * ws.length := by
  rw [conserve, List.length_map]
  exact Nat.mul_le_mul_left _ (lineage_sublist ws s).length_le

end LibLib.Credit

