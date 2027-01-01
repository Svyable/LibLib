#!/usr/bin/env python3
# SPDX-License-Identifier: 0BSD
"""Check pinned source bytes, named declaration locations and cited call lines.

Reads public raw GitHub files or an offline directory containing Git blobs
named by hash. This is a source consistency check, not a Lean proof checker.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
from urllib.parse import quote
from urllib.request import urlopen


def require(ok, context):
    if not ok:
        raise ValueError(context)


def fetch(source, path, cache):
    sha = source["blobs"][path]
    repo, rev = source["repo"], source["rev"]
    require(re.fullmatch("[0-9a-f]{40}", sha) and re.fullmatch("[0-9a-f]{40}", rev), path)
    require(re.fullmatch(r"[\w.-]+/[\w.-]+", repo) and ".." not in path, path)
    if cache:
        buf = (cache / sha).read_bytes()
    else:
        url = f"https://raw.githubusercontent.com/{repo}/{rev}/{quote(path)}"
        with urlopen(url, timeout=30) as response:
            buf = response.read(4_000_000)
    header = f"blob {len(buf)}\0".encode()
    require(hashlib.sha1(header + buf).hexdigest() == sha, f"Git blob mismatch {repo}/{path}")
    return buf.decode().splitlines()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--offline", type=Path)
    args = parser.parse_args()
    data = json.loads((Path(__file__).resolve().parents[1] /
                       "docs/claims/evidence.json").read_text(encoding="utf8"))
    sources = data["sources"]
    lines = {(key, path): fetch(s, path, args.offline)
             for key, s in sources.items() for path in s["blobs"]}
    targets = calls = 0
    for p in data["problems"]:
        by_id = {c["id"]: c for c in p["claims"]}
        for c in p["claims"]:
            for t in c["proofs"]:
                if "source" not in t:
                    continue
                code = lines[t["source"], t["path"]]
                start, end = t["line"], t["end"]
                name = t["declaration"].split(".")[-1]
                require(1 <= start <= end <= len(code), name)
                require(re.search(r"\b(?:theorem|lemma)\s+(?:[\w.]+\.)?" + re.escape(name)
                                  + r"(?![\w'])", code[start-1]), t["declaration"])
                require(":=" in "\n".join(code[start-1:end]), f"Missing proof {name}")
                targets += 1
                for edge in t.get("uses", []):
                    n = edge["line"]
                    require(start <= n <= end, f"Outside {name}")
                    names = ([edge["name"]] if edge["kind"] == "call" else
                             [r["declaration"] for r in by_id[edge["claim"]]["proofs"] if "source" in r])
                    line = code[n-1].split("--", 1)[0]
                    require(any(re.search(r"(?<![\w'])" + re.escape(target.split(".")[-1]) +
                                          r"(?![\w'])", line) for target in names),
                            f"Missing call in {t['path']} line {n}")
                    calls += 1
    print(f"Checked {len(lines)} source locations, {targets} Lean targets and {calls} call sites")


if __name__ == "__main__":
    main()
