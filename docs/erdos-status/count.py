#!/usr/bin/env python3
"""Recompute the Erdős status-desk counts from the pinned snapshot.

Usage:
    python3 count.py            # write counts.json from problems.yaml
    python3 count.py --check    # recompute and fail if counts.json differs

The checker half is the point: any perturbed number in counts.json (or a
changed problems.yaml under the same pin) makes --check exit non-zero.
Requires Python 3.11+ and PyYAML (already a LibLib frontier dependency).
"""
import collections
import hashlib
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent


def state_of(record, field):
    value = record.get(field)
    if isinstance(value, dict):
        return value.get("state")
    return value


def compute():
    raw = (HERE / "problems.yaml").read_bytes()
    import yaml

    problems = yaml.safe_load(raw)
    if not isinstance(problems, list):
        raise SystemExit("problems.yaml did not parse as a list of records")

    def distribution(field):
        counter = collections.Counter(state_of(p, field) for p in problems)
        return {str(k): counter[k] for k in sorted(counter, key=str)}

    numbers = [str(p.get("number")) for p in problems]
    return {
        "schemaVersion": 1,
        "source": "problems.yaml (see sources.json for the pin)",
        "problemsYamlSha256": hashlib.sha256(raw).hexdigest(),
        "totalProblems": len(problems),
        "distinctProblemNumbers": len(set(numbers)),
        "withPrize": sum(1 for p in problems if p.get("prize") not in (None, "no")),
        "combinedStatus": distribution("status"),
        "informalStatus": distribution("informal_status"),
        "formalStatus": distribution("formal_status"),
        "statementFormalized": distribution("formalized"),
        "combinedStatusMentioningLean": sum(
            1 for p in problems if "Lean" in str(state_of(p, "status") or "")
        ),
    }


def main():
    counts = compute()
    target = HERE / "counts.json"
    if "--check" in sys.argv:
        recorded = json.loads(target.read_text())
        if recorded != counts:
            print("counts.json does not match a recomputation from the pinned problems.yaml", file=sys.stderr)
            return 1
        print("counts.json matches the pinned snapshot recomputation")
        return 0
    target.write_text(json.dumps(counts, indent=2, sort_keys=True) + "\n")
    print(f"wrote {target.name}: {counts['totalProblems']} problems")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
