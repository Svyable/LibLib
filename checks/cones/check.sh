#!/usr/bin/env bash
# SPDX-License-Identifier: 0BSD
set -euo pipefail
dir="$(cd "$(dirname "$0")" && pwd)"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cp "$dir"/{Cone,Named,Mutual}.lean "$dir"/split.py "$tmp/"
cd "$tmp"
export LEAN_PATH=.
for m in Cone Mutual; do
  lean -DwarningAsError=true -o "$m.olean" "$m.lean"
  leanchecker --verbose "$m"
done
lean -DwarningAsError=true Named.lean | tee named.log
test "$(grep -c 'does not depend on any axioms$' named.log)" = 5
grep -Fx "'ReplayCover.feasible_iff' depends on axioms: [propext, Classical.choice, Quot.sound]" named.log
leanexport Cone -- $(awk '/^#print/{print $3}' Named.lean) >cone.ndjson
con-ron --verified --jobs=1 cone.ndjson
leanexport Mutual -- grows existsGrove >mutual.ndjson
python3 split.py mutual.ndjson

