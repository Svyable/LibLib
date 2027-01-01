#!/usr/bin/env bash
set -euo pipefail
export LEAN_PATH=".:$(lean --print-prefix)/lib/lean"
lean -DwarningAsError=true -o Coverage.olean Coverage.lean |tee axioms.log
leanexport Coverage -- Coverage.query Coverage.reject Coverage.headline Coverage.shadow Coverage.mutual_test > cov.ndjson
python3 bench.py con-ron --verified --jobs=1 cov.ndjson | tee proof.log
python3 bench.py con-leche cov.ndjson | tee leche.log
python3 check.py axioms.log
python3 -u audit.py cov.ndjson
