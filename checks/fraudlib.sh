#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
fraud="${FRAUDLIB_ROOT:-../FraudLib}"
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
mkdir "$out/LibLib" "$out/FraudLib"
export LEAN_PATH="$out"
lean --version
for f in LibLib/Registry "$fraud/FraudLib/CountConsistency" "$fraud/FraudLib/IntentBoundary" "$fraud/bridge/FindingLedger" "$fraud/bridge/network/Funding" checks/FraudLibRefs; do
  sha256sum "$f.lean"
done
compile_lean_module() {
 lean -DwarningAsError=true -DautoImplicit=false -R "$1" -o "$out/$2.olean" "$1/$2.lean"
}
compile_lean_module . LibLib/Registry
compile_lean_module "$fraud" FraudLib/CountConsistency
compile_lean_module "$fraud" FraudLib/IntentBoundary
compile_lean_module "$fraud/bridge" FindingLedger
compile_lean_module "$fraud/bridge/network" Funding
lean -DwarningAsError=true checks/FraudLibRefs.lean
