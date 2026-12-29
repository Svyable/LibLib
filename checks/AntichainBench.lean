-- SPDX-License-Identifier: 0BSD
import LibLib.Antichain
import LibLibTest.ConsumerLock

/-!
Run with lake env lean --run checks/AntichainBench.lean after the test build.
Repeat the same irrigation gate as its own fallback to isolate redundancy.
This is a stress case. Distinct incomparable supports may still grow exponentially.
-/
open LibLib LibLib.Ledger LibLibTest.Irrigation LibLibTest.ConsumerLock

private def repeatGate : Nat → Policy
  | 0 => .both (.need pump) (.need storage)
  | n+1 => .either (repeatGate n) (.both (.need pump) (.need storage))

def main : IO Unit := do
  IO.println "copies raw pruned"
  for n in [:7] do
    let p := repeatGate n
    let a := (p.cuts Evidence.issuer evidence).length
    let b := (p.frontier Evidence.issuer evidence).length
    IO.println s!"{n+1} {a} {b}"
    unless a == 6^(n+1) && b == 1 do
      throw (IO.userError "unexpected family size")
