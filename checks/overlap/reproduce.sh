#!/usr/bin/env bash
set -euo pipefail
# Run inside a disposable copy of this directory, Lean 4.37.0-rc2 on PATH.
bash verify.sh
get() { curl --fail --silent --show-error --location "$1" -o "$2"; }
mit=https://math.mit.edu/~drew
gl=https://raw.githubusercontent.com/constantterm/gln/2e2c0bfdd88ec0fd0bc137d3b503558aeb2d7474
get "$gl/Results/Main.lean" Main.src
get "$gl/GaussianModel/Foundations/RiemannHypothesisAndCodes.lean" Gaussian.src
get https://raw.githubusercontent.com/leanprover-community/mathlib4/d13f23b723b8a846827a245b89c10fc7d3f11612/Mathlib/NumberTheory/LSeries/RiemannZeta.lean zeta
for f in challenge/Challenge.lean challenge/comparator.json challenge/names-Results.txt record/check-gln/Results-con-ron/log record/check-gln/Results-con-ron-compare/log exports/SHA256SUMS; do
  get "$mit/gln/$f" "${f//\//_}"
done
get "$mit/abc-lean/logs/check/abc-con-ron-compare/log" abclog
get "$mit/abc-lean/exports/abc-challenge.ndjson.zst" abc.zst
zstdcat abc.zst | sha256sum -c full.hash
# Avoid relying on a successful exit for a deliberately truncated zstd frame.
prefix() { zstdcat "$1" 2>/dev/null | head -n "$2" > "$3" || true; }
prefix abc.zst 10000 prefix.ndjson
prefix abc.zst 100000 sample.ndjson
head -2 prefixes.sha256 | sha256sum -c -
python3 bench.py con-ron --verified --jobs=1 prefix.ndjson
python3 -u audit.py sample.ndjson
curl -fsSL --range 0-4194303 --max-filesize 4194304 "$mit/gln/exports/Results-solution.ndjson.zst" -o chunk
sha256sum -c inputs.sha256
prefix chunk 100000 gln.ndjson
sha256sum -c prefixes.sha256
python3 -u audit.py gln.ndjson
python3 - <<'PY'
import json
from audit import require
req=json.load(open('challenge_comparator.json'))['theorem_names']
roots=open('challenge_names-Results.txt').read().splitlines()
require(len(req)==len(set(req))==3858 and roots[:3858]==req and len(set(roots))==len(roots)==3891,'roots')
print('extra export roots',roots[3858:])
PY
zstdcat abc.zst | LC_ALL=C grep -E '^\{"(in|thm|axiom|ax|opaque)"' | python3 inventory.py
