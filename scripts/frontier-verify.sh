#!/usr/bin/env bash
# SPDX-License-Identifier: 0BSD
set -euo pipefail
export PATH="$HOME/.elan/bin:$PATH"
temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT
lake build LibLib.Frontier
lake env leanchecker -v LibLib.Frontier
node scripts/frontier-cert.mjs "$1" > "$temp/Flows.lean"
lake env lean "$temp/Flows.lean" | tee "$temp/log"
python3 - "$temp/log" <<'PY'
import re,sys
audit=open(sys.argv[1]).read()
match=re.search(r"'LibLib.Frontier.balance' (?:does not depend on any axioms|depends on axioms: \[([^\]]*)\])",audit)
assert match and (not match[1] or set(match[1].split(', ')) <= {'propext','Classical.choice','Quot.sound'})
PY
