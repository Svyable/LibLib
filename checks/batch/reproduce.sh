#!/usr/bin/env bash
# SPDX-License-Identifier: 0BSD
# Run from LibLib with LEAN_PATH set for a built Mathlib v4.36.0.
set -euo pipefail
root=$PWD
work=$(mktemp -d)
echo "Retaining exports and results in $work"
lake build LibLibTest.Batch
lake env leanexport LibLibTest.Batch -- LibLib.Batch.audit_one_sided LibLib.Batch.audit_with_mass LibLib.Batch.Parity.sharp LibLib.Batch.Parity.sharp_equal_mass LibLib.Batch.mem_answer LibLib.Batch.cost_eq_length >"$work/audit-proof.ndjson"
con-ron --verified --jobs=1 "$work/audit-proof.ndjson"
cd "$work"
export LEAN_PATH=".:$LEAN_PATH"
pin=9924a353b78b2920c20fdf585ae0e302d6206451
fetch() {
  mkdir -p "$(dirname "$1")"
  curl -fsSL "https://raw.githubusercontent.com/constantterm/gln/$pin/$1.lean" -o "$1.lean"
  test "$(git hash-object "$1.lean")" = "$2"
  lean -DwarningAsError=true -o "$1.olean" "$1.lean"
}
fetch ForMathlib/Algebra/ProdZpow 95168e86249140799a566a5a463986ee3f641e3a
fetch ForMathlib/Combinatorics/Relabelling 6dbd4c9925580b06d008898ad33bfe7e9b2a0931
lean -DwarningAsError=true "$root/checks/batch/Check.lean"
a=ForMathlib.Algebra.ProdZpow
b=ForMathlib.Combinatorics.Relabelling
x=Science.SwanConductor.prod_zpow_right
y=Science.TreeHopfAlgebras.exists_equiv_of_map_univ_eq
leanexport $a $b -- $x >a.ndjson
leanexport $a $b -- $y >b.ndjson
leanexport $a $b -- $x $y >ab.ndjson
sha256sum *.ndjson
for name in a b ab ab b a b a ab; do
  python3 "$root/checks/batch/replay.py" "$name" | tee -a results.jsonl
done
cd "$root"
lake env lean -DwarningAsError=true --run checks/batch/Index.lean "$work"/{a,b,ab}.ndjson
