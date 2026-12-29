#!/usr/bin/env bash
set -euo pipefail
dir=$(cd "$(dirname "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
lake env leanexport LibLib.LastUse -- LibLib.LastUse.capacity_optimal LibLib.LastUse.replay_eq >"$tmp/test.ndjson"
cd "$tmp"
python3 "$dir/build.py"
lean -DwarningAsError=true -c Reader.c Reader.lean
leanc -O1 -o reader Reader.c
con-ron --verified --jobs=1 test.ndjson
python3 "$dir/plan.py" test.ndjson
./reader test.ndjson
./reader test.ndjson test.ndjson.flags
python3 -c "from pathlib import Path; p=Path('test.ndjson.flags'); p.write_bytes(bytes([1])*p.stat().st_size)"
if ./reader test.ndjson test.ndjson.flags >failure 2>&1; then exit 1; fi
grep 'Expr not found' failure
