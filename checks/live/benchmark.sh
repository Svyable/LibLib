#!/usr/bin/env bash
# SPDX-License-Identifier: 0BSD
# Opt-in Linux benchmark. Needs a built Mathlib in LEAN_PATH or --fetch.
set -euo pipefail
dir=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cd "$work"
python3 "$dir/build.py"
lean -DwarningAsError=true -c Reader.c Reader.lean
leanc -O1 -o reader Reader.c
if [[ ${1:-} == --fetch ]]; then
  git clone -q --depth 1 --branch v4.36.0 https://github.com/leanprover-community/mathlib4.git mathlib
  cd mathlib
  test "$(git rev-parse HEAD)" = fc4f59e577feb1a4956671bc04ac18aaaf8cd842
  lake exe cache get Mathlib.MeasureTheory.Function.AbsolutelyContinuous Mathlib.Data.Finset.SymmDiff Mathlib.Data.Finset.Card Mathlib.Data.Finset.Powerset Mathlib.Algebra.BigOperators.Group.Finset.Basic Mathlib.Algebra.GroupWithZero.Basic Mathlib.Data.Fintype.EquivFin
  paths=$(lake env printenv LEAN_PATH)
  export LEAN_PATH=$(python3 -c 'import sys,os;print(":".join(map(os.path.abspath,sys.argv[1].split(":"))))' "$paths")
  cd "$work"
fi
bash "$dir/exports.sh"
python3 "$dir/measure.py" pair.ndjson cube.ndjson analysis.ndjson
for f in pair.ndjson cube.ndjson analysis.ndjson; do con-ron --verified --jobs=1 "$f"; done
