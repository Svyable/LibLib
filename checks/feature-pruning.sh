#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
cd "${MEL_ROOT:-$here/../../matheconlib}"
test "$(git rev-parse HEAD)" = "6b8759bfec12c5e98ca0ba0087575253bb483ef9"
test "$(git rev-parse HEAD^{tree})" = "202fce3071a897ef1757332ad9e041c976392514"
git diff --exit-code HEAD -- MathEconLib MathEconLibExamples lean-toolchain lakefile.toml lake-manifest.json
lake build MathEconLibExamples.Decision.FeaturePruning
lake env lean -DwarningAsError=true "$here/FeaturePruningRefs.lean"
