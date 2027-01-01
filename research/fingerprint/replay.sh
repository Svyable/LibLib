#!/usr/bin/env bash
set -euo pipefail
dir="$(cd "$(dirname "$0")" && pwd)"
cd "$dir/../.."
test "$(cat lean-toolchain)" = leanprover/lean4:v4.36.0
lean --version | grep -F '611c117bfaf7b7ae1cfcf246ce6fba31e8f509e9'
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cp "$dir"/{Fingerprint,Fixtures}.lean "$tmp/"
cp "$dir/check.py" "$tmp/"
(
  cd "$tmp"
  export LEAN_PATH="$tmp"
  lean -DwarningAsError=true -o Fingerprint.olean Fingerprint.lean
  lean -DwarningAsError=true -o Fixtures.olean Fixtures.lean > fingerprints.log
  python3 check.py fingerprints.log > normal
  python3 -O check.py fingerprints.log > optimized
  diff -u normal optimized
  cat normal
  # Actual independent kernel replay of the trusted own fixture declarations.
  leanchecker -v --fresh Fixtures
  echo 'PASS core fixture fresh replay'
)
