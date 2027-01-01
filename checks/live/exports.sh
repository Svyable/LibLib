#!/usr/bin/env bash
# SPDX-License-Identifier: 0BSD
# Run in an empty directory with absolute Mathlib 4.36 LEAN_PATH.
set -euo pipefail
pin=9924a353b78b2920c20fdf585ae0e302d6206451
export LEAN_PATH=".:$LEAN_PATH"
fetch() {
  mkdir -p "$(dirname "$1")"
  curl -fsSL "https://raw.githubusercontent.com/constantterm/gln/$pin/$1.lean" -o "$1.lean"
  test "$(git hash-object "$1.lean")" = "$2"
}
fetch ForMathlib/Algebra/ProdZpow 95168e86249140799a566a5a463986ee3f641e3a
fetch ForMathlib/Combinatorics/Relabelling 6dbd4c9925580b06d008898ad33bfe7e9b2a0931
fetch ForMathlib/Combinatorics/SymmDiffClosed 33827d45ee333493a625a8ea9fbba4c947aae529
# Extract the first theorem verbatim with narrower imports. Apache-2.0, constantterm/gln.
{
  echo 'import Mathlib.Data.Finset.SymmDiff'
  echo 'import Mathlib.Data.Finset.Card'
  echo 'import Mathlib.Data.Finset.Powerset'
  echo "private theorem two_pos : 0 < (2 : Nat) := by decide"
  sed -n '5,23p' ForMathlib/Combinatorics/SymmDiffClosed.lean
} > Cube.lean
for file in Cube ForMathlib/Algebra/ProdZpow ForMathlib/Combinatorics/Relabelling; do
  lean -DwarningAsError=true -o "$file.olean" "$file.lean"
done
c=Finset.exists_two_pow_card_le_of_symmDiff_mem
a=Science.SwanConductor.prod_zpow_right
b=Science.TreeHopfAlgebras.exists_equiv_of_map_univ_eq
mods=(Cube ForMathlib.Algebra.ProdZpow ForMathlib.Combinatorics.Relabelling)
leanexport "${mods[@]}" -- "$c" "$a" > pair.ndjson
leanexport "${mods[@]}" -- "$c" "$a" "$b" > cube.ndjson
# Expose the private proof for export. Keep its original statement and proof.
fetch ForMathlib/AbsolutelyContinuousLemmas 4f87f15d8fefae909e67bdf8b814bbb37de2e4e4
{
  echo 'import Mathlib.MeasureTheory.Function.AbsolutelyContinuous'
  echo 'namespace GlnBench'
  sed -n '11,24p' ForMathlib/AbsolutelyContinuousLemmas.lean | sed 's/^private theorem/theorem/'
  echo 'end GlnBench'
} > AnalysisRoot.lean
lean -DwarningAsError=true -o AnalysisRoot.olean AnalysisRoot.lean
leanexport "${mods[@]}" AnalysisRoot -- "$c" "$a" "$b" GlnBench.comp_absCont > analysis.ndjson
