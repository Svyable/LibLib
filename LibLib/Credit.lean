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
      rw [List.filter_cons, List.filter_cons, h, show (fun a => !(p a)) x = !false from congrArg Bool.not h]
      change total (xs.filter p) + (x.2 + total (xs.filter (fun a => !(p a)))) = x.2 + total xs
      rw [Nat.add_left_comm, ih]
    | true =>
      rw [List.filter_cons, List.filter_cons, h, show (fun a => !(p a)) x = !true from congrArg Bool.not h]
      change (x.2 + total (xs.filter p)) + total (xs.filter (fun a => !(p a))) = x.2 + total xs
      rw [Nat.add_assoc, ih]

end LibLib.Credit
