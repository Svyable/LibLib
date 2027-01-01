#!/usr/bin/env python3
# SPDX-License-Identifier: 0BSD
"""Offline validation of the separate Lean metadata pilot (no network or scores).

Run from repository root:
    python3 scripts/validate-lean-cohort.py
Optionally supply the pinned public GigaLean metadata manifest downloaded
separately (not declaration shards), e.g.
    python3 scripts/validate-lean-cohort.py --giga-manifest /path/to/manifest.json
The optional check verifies the Git blob, not just trusted summary counts.
"""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import re
from registry_baseline import historical_registry

HEX40 = re.compile(r"[0-9a-f]{40}")
SLUG = re.compile(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+")
BASELINE_LISTS = (
    "docs/recon/reservoir-cohort-500.json",
    "docs/recon/agda-cohort.json", "docs/recon/rocq-cohort.json",
)
IDS = {"proof-library", "domain-formalization", "verification-software",
       "tooling", "scientific-computing", "proof-corpus"}


def read(path):
    return json.loads(path.read_bytes())


def baseline(root, registry):
    rows = registry + [x for name in BASELINE_LISTS for x in read(root / name)["libraries"]]
    obs = read(root / "docs/recon/identity-observations.json")["observations"]
    versions = read(root / "docs/versions/versions.json")["repositories"]
    slugs = {x["repo"].lower() for x in rows}
    aliases = set(slugs)
    aliases |= {x[key].lower() for x in obs for key in ("canonical", "requested")
                if x.get(key)}
    numbers = {str(x["githubRepositoryId"]) for x in rows + obs
               if x.get("githubRepositoryId")}
    numbers |= {str(x["identity"]["id"]) for x in versions if x.get("identity", {}).get("id")}
    nodes = {x[key] for x in rows + obs for key in ("sourceId", "githubNodeId")
             if x.get(key)}
    return slugs, aliases, numbers, nodes


def validate(cohort, slugs, aliases, known_ids, known_nodes, manifest=None):
    sel = cohort["selection"]
    assert cohort["kind"] == "lean-source-metadata-pilot"
    assert len(slugs) >= cohort["baseline"]["rawDistinctSlugs"]
    assert len(aliases) >= cohort["baseline"]["slugAndAliasUnion"]
    assert len(known_ids) >= sel["knownExplicitNumericIdsCompared"]
    assert len(known_nodes) >= sel["knownOpaqueNodeIdsCompared"]
    rows = cohort["libraries"]
    assert len(rows) == sel["distinctCandidates"] == 73
    observed_ids, observed_nodes, seen = set(), set(), set()
    source_counts, kinds = Counter(), Counter()
    for row in rows:
        slug = row["repo"].lower()
        assert SLUG.fullmatch(row["repo"])
        assert slug not in seen and slug not in aliases, ("duplicate slug or alias", slug)
        seen.add(slug)
        assert row["id"] == "lean-candidate--" + slug
        assert row["ecosystem"] == "Lean" and row["status"] == "source-listed"
        assert row["candidateKind"] in IDS
        kinds[row["candidateKind"]] += 1
        assert row["buildStatus"] == row["proofAuditStatus"] == "not-assessed"
        if row["githubRepositoryId"] is None:
            assert all(row[key] is None for key in ("visibility", "archived", "fork",
                "license", "githubNodeId", "observedHead", "defaultBranch", "identityObservedDate"))
        else:
            numeric = row["githubRepositoryId"]
            node = row["githubNodeId"]
            assert numeric.isdecimal() and numeric not in known_ids | observed_ids
            assert isinstance(node, str) and node and node not in known_nodes | observed_nodes
            observed_ids.add(numeric)
            observed_nodes.add(node)
            assert row["visibility"] == "public" and HEX40.fullmatch(row["observedHead"])
            assert row["identitySource"] == "https://api.github.com/repos/" + row["repo"]
        tags = [x["source"] for x in row["sources"]]
        assert tags and len(tags) == len(set(tags))
        for src in row["sources"]:
            kind = src["source"]
            source_counts[kind] += 1
            assert HEX40.fullmatch(src["head"])
            if kind == "gigalean":
                assert src["repo"].lower() == slug
                assert src["leanFileCount"] > 0
                assert src["discoverySource"] != "palomar_registry"
                if manifest is not None:
                    ref = manifest[slug]
                    assert ref["proof_assistant"] == "lean4"
                    assert (ref["head_sha"], ref["formal_files"], ref["tier"],
                            ref["trust_level"], ref["discovery_source"]) == (
                        src["head"], src["leanFileCount"], src["sourceTier"],
                        src["sourceTrustLabel"], src["discoverySource"])
            elif kind == "downstream":
                assert src["listedRepo"].lower() == slug
                assert src["head"] == row["observedHead"]
            elif kind == "reservoir":
                assert src["sourceNodeId"] == row["githubNodeId"]
                assert HEX40.fullmatch(src["metadataBlob"])
                assert src["metadataPath"].endswith("/metadata.json")
                assert src["head"] == row["observedHead"]
            else:
                raise ValueError("Unexpected source " + kind)
    assert source_counts == {"gigalean": 72, "downstream": 2, "reservoir": 2}
    assert len(observed_ids) == len(observed_nodes) == 4
    assert kinds == sel["candidateKinds"]
    assert sel["gigaleanLean4Slugs"] - sel["gigaleanKnownOverlap"] == sel["gigaleanUnmatched"]
    return {"candidates": len(seen), "sources": dict(source_counts),
            "observedIdentityIds": len(observed_ids), "candidateKinds": dict(kinds),
            "proofsAuditedByThisPilot": 0}


def git_blob(raw):
    return hashlib.sha1(b"blob " + str(len(raw)).encode() + b"\0" + raw).hexdigest()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parent.parent)
    parser.add_argument("--giga-manifest", type=Path)
    parser.add_argument("--pinned-baseline", action="store_true",
                        help="also require exact historical baseline blob hashes")
    args = parser.parse_args()
    data = read(args.root / "docs/recon/lean-source-cohort.json")
    registry = historical_registry(args.root, data["baseline"]["sourceBlobs"]["docs/registry.json"])
    if args.pinned_baseline:
        for path, expected in data["baseline"]["sourceBlobs"].items():
            if path == "docs/registry.json":
                continue  # Already checked against the exact historical blob.
            assert git_blob((args.root / path).read_bytes()) == expected, path
    manifest = None
    if args.giga_manifest:
        raw = args.giga_manifest.read_bytes()
        assert git_blob(raw) == data["sourceRefs"]["gigalean"]["manifestBlob"]
        records = json.loads(raw)["shards"]
        lean = [x for x in records if x["proof_assistant"] == "lean4"]
        manifest = {x["repo"].lower(): x for x in lean}
        assert len(records) == data["selection"]["gigaleanAllRows"]
        assert len(lean) == len(manifest) == data["selection"]["gigaleanLean4Slugs"]
    base = baseline(args.root, registry)
    if manifest is not None and len(base[1]) == data["baseline"]["slugAndAliasUnion"]:
        known = set(manifest) & base[1]
        unmatched = [r for k, r in manifest.items() if k not in base[1]]
        assert len(known) == data["selection"]["gigaleanKnownOverlap"]
        assert len(unmatched) == data["selection"]["gigaleanUnmatched"]
        assert sum(r["discovery_source"] == "palomar_registry" for r in unmatched) == data["selection"]["excludedUnmatchedPalomarRows"]
    print(json.dumps(validate(data, *base, manifest=manifest), sort_keys=True))


if __name__ == "__main__":
    main()
