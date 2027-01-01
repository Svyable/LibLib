-- SPDX-License-Identifier: 0BSD
prelude
import Init.Prelude
mutual
  inductive Grove where
    | empty
    | add : Stem → Grove → Grove
  inductive Stem where
    | mk : Grove → Stem
end
theorem grows : Nonempty Stem := ⟨.mk .empty⟩
theorem existsGrove : Nonempty Grove := ⟨.empty⟩
