# SPDX-License-Identifier: 0BSD
"""Reconstruct the tracked input used by both historical Lean source cohorts."""
import hashlib
import json


def historical_registry(root, expected):
    # Both selections saw the same registry. Later tracking additions can
    # overlap those discoveries, so replay the original exact input.
    registry = json.loads((root / "docs/registry.json").read_bytes())
    registry["libraries"] = registry["libraries"][:59]
    raw = (json.dumps(registry, indent=2, ensure_ascii=False) + "\n").encode()
    digest = hashlib.sha1(b"blob " + str(len(raw)).encode() + b"\0" + raw).hexdigest()
    assert digest == expected, "Pinned historical registry changed"
    return registry["libraries"]
