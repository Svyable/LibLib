-- SPDX-License-Identifier: 0BSD
import LibLib.BinaryAudit

namespace LibLib.BinaryAudit

example : Feasible 0 1 3 6 := (minimum ..).mpr (by decide)
example : ¬ Feasible 0 1 3 5 := fun h => (by decide : ¬ (0 + 1 + 3 + 2 ≤ 5)) ((minimum ..).mp h)
example : Feasible 0 0 0 2 := (minimum ..).mpr (by decide)

end LibLib.BinaryAudit
