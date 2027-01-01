#!/usr/bin/env python3
# SPDX-License-Identifier: 0BSD
"""Build formal-source path indexes from exact Git trees, without checkout."""
import argparse
import collections
import json
from pathlib import Path
import posixpath
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1] / "docs/libraries"
SUFFIXES = {
    "Agda": (".agda", ".lagda", ".lagda.md", ".lagda.tex", ".lagda.rst",
             ".lagda.org", ".lagda.typ"),
    "Rocq": (".v",),
    "Isabelle": (".thy",),
    "HOL4": ("Script.sml",),
    "HOL Light": (".ml", ".hl"),
    "ACL2": (".lisp",),
    "Metamath": (".mm",),
}


def index(cache, system, repo, sha, fetch):
    if (not re.fullmatch(r"[\w-]+/[\w.-]+", repo) or repo.split("/")[1] in (".", "..")
            or not re.fullmatch("[0-9a-f]{40}", sha)):
        raise ValueError(repo)
    directory = cache / repo.replace("/", "__")

    def git(*args):
        return subprocess.check_output(["git", "-C", directory, *args]).decode("utf-8")

    if fetch:
        if not directory.exists():
            directory.mkdir(parents=True)
            git("init", "--bare", "--quiet")
        git("fetch", "--quiet", "--filter=blob:none", "--no-tags", "--depth=1",
            "https://github.com/" + repo + ".git", sha)
    if git("rev-parse", "--verify", sha + "^{commit}").strip() != sha:
        raise ValueError(repo)
    dirs = collections.defaultdict(list)
    for item in git("ls-tree", "-r", "-z", sha).split("\0"):
        if not item:
            continue
        metadata, path = item.split("\t", 1)
        if not metadata.startswith(("100644 blob ", "100755 blob ")):
            continue
        if system == "ACL2" and not path.startswith("books/"):
            continue
        if path.endswith(SUFFIXES[system]):
            if (any(part in (".", "..", "") for part in path.split("/"))
                    or re.search(r"[\x00-\x1f\\]", path)):
                raise ValueError(path)
            dirs[posixpath.dirname(path)].append(posixpath.basename(path))
    if not dirs:
        raise ValueError("Empty tree for " + repo)
    return [system, repo, sha, git("log", "-1", "--format=%cI", sha).strip(), dirs]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    parser.add_argument("--fetch", action="store_true", help="Fetch the listed Git commits first")
    parser.add_argument("--out", type=Path, default=ROOT)
    args = parser.parse_args()
    shards = collections.defaultdict(list)
    seen = set()
    for system, repo, head in json.loads((ROOT / "pins.json").read_text()):
        if repo.lower() in seen or head in seen:
            raise ValueError("Duplicate repository or pin " + repo)
        seen.update([repo.lower(), head])
        shard = system.lower() if system in ("Rocq", "Agda", "ACL2") else "other"
        shards[shard].append(index(args.cache, system, repo, head, args.fetch))
    args.out.mkdir(exist_ok=True, parents=True)
    for name, rows in shards.items():
        text = json.dumps(rows, ensure_ascii=False, separators=(",", ":")) + "\n"
        (args.out / ("paths-" + name + ".json")).write_text(text, encoding="utf-8")
        print(name, len(rows), sum(len(v) for *_, dirs in rows for v in dirs.values()))


if __name__ == "__main__":
    main()
