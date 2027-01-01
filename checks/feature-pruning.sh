#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
cd "${MEL_ROOT:-$here/../../matheconlib}"
test "$(git rev-parse HEAD)" = "cfc4b1c65249c73213e7b8b3a62919b265ff7a92"
test "$(git rev-parse HEAD^{tree})" = "d82596f35bfdc23ddc3b8e640a8b1730f98fafb5"
git diff --exit-code HEAD -- MathEconLib MathEconLibExamples lean-toolchain lakefile.toml lake-manifest.json
lake build MathEconLibExamples.Decision.FeaturePruning
lake env lean -DwarningAsError=true "$here/FeaturePruningRefs.lean"
