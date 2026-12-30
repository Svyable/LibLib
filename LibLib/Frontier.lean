-- SPDX-License-Identifier: 0BSD
import Std

namespace LibLib.Frontier

/-- Weight of a class of paired observations for a chosen Boolean property.
Missing observations count as false. No proof-validity assertion is made. -/
structure Transition where
  was : Bool
  now : Bool
  weight : Nat

def mass (p : Transition → Bool) : List Transition → Nat
  | [] => 0
  | t :: ts => (if p t then t.weight else 0) + mass p ts

def arrivals (t : Transition) : Bool := !t.was && t.now
def departures (t : Transition) : Bool := t.was && !t.now

/-- Opening stock plus arrivals equals closing stock plus departures.
For an explicit gap this includes deleted and renamed declarations. -/
theorem balance (ts : List Transition) :
    mass Transition.was ts + mass arrivals ts =
    mass Transition.now ts + mass departures ts := by
  induction ts with
  | nil => rfl
  | cons t ts ih =>
    obtain ⟨a, b, n⟩ := t
    cases a <;> cases b <;> simp [mass, arrivals, departures] <;> omega

end LibLib.Frontier
