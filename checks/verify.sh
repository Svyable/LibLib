#!/usr/bin/env bash
# SPDX-License-Identifier: 0BSD
set -euo pipefail
HERE="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$HERE"
lake build LibLib LibLibTest
lake env lean -DwarningAsError=true --run checks/removal/CheckReport.lean docs/reuse/removal.json
for file in LibLib/Removal.lean LibLibTest/Removal.lean LibLib/LastUse.lean LibLib/RankSensitivity.lean LibLibTest/RankSensitivity.lean LibLib/DeletionAudit.lean LibLibTest/DeletionAudit.lean LibLib/Quorum.lean LibLibTest/Quorum.lean LibLib/UnlockOpportunity.lean LibLib/BinaryAudit.lean LibLibTest/BinaryAudit.lean LibLib/ReceiptInvalidation.lean LibLibTest/ReceiptInvalidation.lean LibLib/LockAlternatives.lean LibLibTest/LockAlternatives.lean LibLibTest/LockSnapshot.lean LibLib/LockPacking.lean LibLib/LockModel.lean LibLib/LockFrontier.lean LibLibTest/Locks.lean checks/batch/Index.lean LibLib/Batch.lean LibLibTest/Batch.lean checks/AntichainBench.lean LibLib/Antichain.lean LibLibTest/Antichain.lean LibLib/Policy.lean LibLibTest/Policy.lean LibLib/FailureDomains.lean LibLibTest/FailureDomains.lean LibLib/PromotionSummary.lean LibLibTest/PromotionSummary.lean LibLib/Registry.lean LibLib/ConsumerLock.lean LibLibTest/ConsumerLock.lean LibLibTest/Registry.lean LibLibTest/Irrigation.lean LibLib.lean LibLibTest.lean; do
  lake env lean -DwarningAsError=true "$file"
done
out="$(mktemp)"
trap 'rm -f "$out"' EXIT
lake env lean -DwarningAsError=true checks/RegistryAudit.lean | tee "$out"
python3 - "$out" <<'PY'
import pathlib, re, sys
text=pathlib.Path(sys.argv[1]).read_text()
expected=sum(line.startswith("#print axioms ") for line in pathlib.Path("checks/RegistryAudit.lean").read_text().splitlines())
groups=re.findall(r"depends on axioms: \[([^\]]*)\]",text)
assert len(groups)+text.count("does not depend on any axioms")==expected, text
for group in groups:
    assert set(x.strip() for x in group.split(",")) <= {"propext","Classical.choice","Quot.sound"}, group
print(f"Standard-only named audits: {expected}")
PY
lake env leanchecker --verbose LibLib.Registry
lake env leanchecker --verbose LibLibTest.Registry

lake env leanchecker --verbose LibLibTest.Irrigation

lake env leanchecker --verbose LibLib.ConsumerLock
lake env leanchecker --verbose LibLibTest.ConsumerLock
lake env leanchecker --verbose LibLib.Removal
lake env leanchecker --verbose LibLibTest.Removal

lake env leanchecker --verbose LibLib.PromotionSummary
lake env leanchecker --verbose LibLibTest.PromotionSummary

lake env leanchecker --verbose LibLib.FailureDomains
lake env leanchecker --verbose LibLibTest.FailureDomains

lake env leanchecker --verbose LibLib.Policy
lake env leanchecker --verbose LibLibTest.Policy

lake env leanchecker --verbose LibLib.Antichain
lake env leanchecker --verbose LibLibTest.Antichain

lake env leanchecker --verbose LibLib.Batch
lake env leanchecker --verbose LibLibTest.Batch
lake env leanchecker --verbose LibLib.LockPacking
lake env leanchecker --verbose LibLib.LockModel
lake env leanchecker --verbose LibLib.LockFrontier
lake env leanchecker --verbose LibLibTest.Locks
lake env leanchecker --verbose LibLibTest.LockSnapshot
lake env leanchecker --verbose LibLib.LockAlternatives
lake env leanchecker --verbose LibLibTest.LockAlternatives

lake env leanchecker --verbose LibLib.ReceiptInvalidation
lake env leanchecker --verbose LibLibTest.ReceiptInvalidation

lake env leanchecker --verbose LibLib.BinaryAudit
lake env leanchecker --verbose LibLibTest.BinaryAudit

lake env leanchecker --fresh LibLib.UnlockOpportunity

lake env leanchecker --fresh LibLib.Quorum
lake env leanchecker --fresh LibLibTest.Quorum

lake env leanchecker --fresh LibLib.DeletionAudit
lake env leanchecker --fresh LibLibTest.DeletionAudit

lake env leanchecker --verbose LibLib.RankSensitivity
lake env leanchecker --verbose LibLibTest.RankSensitivity

lake env leanchecker --fresh LibLib.LastUse
bash checks/live/smoke.sh

bash checks/cones/check.sh

(
  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' EXIT
  cp checks/overlap/{Coverage.lean,check.py,audit.py} "$tmp/"
  cd "$tmp"
  export LEAN_PATH=.
  lean -DwarningAsError=true -o Coverage.olean Coverage.lean | tee "$out"
  python3 check.py "$out"
  leanchecker --fresh Coverage
)
