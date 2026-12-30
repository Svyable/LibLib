# SPDX-License-Identifier: 0BSD
"""Rebuild the pin conflict graph and check both optimality certificates offline.

--replay DIR additionally verifies each included root lake-manifest.json from
DIR/<git-blob-sha>.json, in original bytes. Blob identity does not establish
membership in a source tree. Obtain those bytes independently at repo/head.
"""
import argparse
import hashlib
import json
import re
from collections import defaultdict
from itertools import combinations, product
from pathlib import Path

DOCS = Path(__file__).resolve().parents[2] / "docs"
SHA = re.compile(r"[0-9a-f]{40}")
FIELDS = ("name", "url", "rev", "inherited", "type", "subDir")


def check(condition, message):
    if not condition:
        raise ValueError(message)


def read(path):
    return json.loads((DOCS / path).read_bytes())


def replay(row, directory):
    blob = row["blob"]
    raw = (directory / f"{blob}.json").read_bytes()
    digest = hashlib.sha1(f"blob {len(raw)}\0".encode() + raw).hexdigest()
    check(digest == blob, f"Git blob mismatch for {row['repo']}")
    manifest = json.loads(raw)
    for key in ("name", "version"):
        if key in row:
            check(row[key] == manifest.get(key), f"{key} mismatch for {row['repo']}")
    projection = [{k: pkg.get(k) for k in FIELDS} for pkg in manifest["packages"]]
    check(json.dumps(projection, sort_keys=True) == json.dumps(row["packages"], sort_keys=True),
          f"Manifest projection mismatch for {row['repo']}")


def observations(directory, sources):
    def inventory(path):
        return json.loads((sources / path).read_bytes())

    tracked = {(r["repo"], r["head"]) for r in inventory("registry.json")["libraries"]}
    discovery = {(r["repo"], s["head"])
                 for group in ("cohort", "batch2")
                 for r in inventory(f"recon/lean-source-{group}.json")["libraries"]
                 for s in r["sources"] if s["source"] == "gigalean" and s.get("head")}
    seen = set()
    for name, pins in (("tracked", tracked), ("discovery", discovery)):
        data = read(f"locks/{name}.json")
        for row in data["libraries"] + data.get("excluded", []):
            repo, head = row["repo"], row["head"]
            check((repo, head) in pins and SHA.fullmatch(head), f"Unknown pin for {repo}")
            check(repo.lower() not in seen, f"Repeated source {repo}")
            seen.add(repo.lower())
        for row in data["libraries"]:
            check(SHA.fullmatch(row["blob"]), "Invalid blob ID")
            check(isinstance(row["packages"], list) and row["packages"], "Empty manifest")
            if directory is not None:
                replay(row, directory)
            yield row


def coordinate(pkg):
    url = pkg["url"].lower().rstrip("/").removesuffix(".git")
    match = re.fullmatch(r"https://github\.com/([\w.-]+/[\w.-]+)", url, re.ASCII)
    check(match and pkg["type"] == "git" and SHA.fullmatch(pkg["rev"]), "Bad package pin")
    check(isinstance(pkg["inherited"], bool) and isinstance(pkg["name"], str), "Bad metadata")
    subdir = pkg["subDir"]
    check(subdir is None or isinstance(subdir, str), "Bad package subdirectory")
    return match[1], subdir or ""


def conflicts(rows):
    # Group consumers by coordinate and revision, then cross incompatible buckets.
    buckets = defaultdict(lambda: defaultdict(set))
    for i, row in enumerate(rows):
        pins = {}
        for pkg in row["packages"]:
            key, rev = coordinate(pkg), pkg["rev"]
            check(pins.setdefault(key, rev) == rev, f"Internal conflict for {row['repo']}")
            buckets[key][rev].add(i)
    return {(min(i, j), max(i, j)) for by_rev in buckets.values()
            for a, b in combinations(by_rev.values(), 2) for i, j in product(a, b)}


def verify(plan, rows):
    check(rows and plan["vertices"] == [r["repo"] for r in rows], "Vertex mismatch")
    universe = set(range(len(rows)))
    edges = conflicts(rows)
    supplied = plan["edges"]
    check(all(type(i) is int and type(j) is int and i < j for i, j in supplied)
          and len(supplied) == len(edges) and set(map(tuple, supplied)) == edges,
          "Conflict edges do not match the pins")

    def block(ids, clique):
        check(isinstance(ids, list) and ids and all(type(i) is int for i in ids)
              and len(set(ids)) == len(ids) and set(ids) <= universe, f"Invalid group {ids}")
        for pair in combinations(sorted(ids), 2):
            check((pair in edges) == clique, f"Wrong relation for {pair}")

    for witness, cover, clique in (("cohort", "cliques", False),
                                   ("obstruction", "environments", True)):
        block(plan[witness], clique)
        groups = plan[cover]
        check(len(groups) == len(plan[witness]), f"Bounds disagree for {witness}")
        for group in groups:
            block(group, not clique)
        check(sorted(i for group in groups for i in group) == sorted(universe),
              f"{cover} is not a partition")
    print(f"{len(rows)} sources, {len(edges)} conflicts, maximum cohort "
          f"{len(plan['cohort'])}, minimum environments {len(plan['environments'])}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--replay", metavar="DIR", type=Path)
    parser.add_argument("--sources", type=Path, default=DOCS,
                        help="docs directory at the recorded LibLib source revision")
    args = parser.parse_args()
    rows = list(observations(args.replay, args.sources))
    verify(read("locks/plan.json"), rows)
    direct = [dict(r, packages=[p for p in r["packages"] if not p["inherited"]]) for r in rows]
    verify(read("locks/direct.json"), direct)
