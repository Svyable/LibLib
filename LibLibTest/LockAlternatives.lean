-- SPDX-License-Identifier: 0BSD
import LibLib.LockAlternatives
import LibLibTest.LockSnapshot

set_option maxRecDepth 8192
set_option maxHeartbeats 12000000

namespace LibLibTest.LockSnapshot.AllPins
open LibLib.LockPacking

/-- IDs refer to plan.json. They include distinct fork snapshots, not authors. -/
def fixedRoots : List Nat :=
  [2,6,8,10,19,23,29,36,41,45,54,56,58,65,72,75,79,86,97,98,101]

/-- The only choice is FormalChem/FormalChem (4) or Svyable/FormalChem (40). -/
theorem certificate : twoChoices conflict vertices fixedRoots 4 40 = true := by
  decide +kernel

/-- The two maximum sets exhaust every solution at or above the threshold. -/
theorem allMaxima (xs : List Nat) :
    packing conflict false vertices xs = true ∧ 22 ≤ xs.length ↔
      xs.Perm (4 :: fixedRoots) ∨ xs.Perm (40 :: fixedRoots) :=
  characterize conflict vertices fixedRoots 4 40 certificate xs

end LibLibTest.LockSnapshot.AllPins
