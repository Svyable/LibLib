#!/usr/bin/env python3
# SPDX-License-Identifier: 0BSD
"""Offline bounded legal declaration projection; never writes docs/search."""
import argparse
from collections import Counter
import gzip
import hashlib
import json
from pathlib import Path
import resource
import re
import sqlite3
import subprocess
import time

HERE = Path(__file__).resolve().parent.parent
PIN = HERE / "docs/recon/lean-law-source-pins.json"
SCOPE = 5
MAX_SCOPE = 45
ROW_LIMIT = 25_000
PART_BYTES = 8 * 1024 * 1024
SOURCE_ROWS = 150_000
SOURCE_BYTES = 64 * 1024 * 1024
LINE_BYTES = 1024 * 1024
KINDS = {"def", "lemma", "theorem", "instance", "structure", "axiom",
         "inductive", "class", "opaque", "abbrev"}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


def hashes(path, size):
    require(path.stat().st_size == size, f"wrong size: {path.name}")
    git = hashlib.sha1(f"blob {size}\0".encode())
    sha = hashlib.sha256()
    n = 0
    with path.open("rb") as f:
        while data := f.read(64 * 1024):
            n += len(data)
            git.update(data)
            sha.update(data)
    require(n == size, f"short source: {path.name}")
    return git.hexdigest(), sha.hexdigest()


def check_pins(pins):
    require(pins["providerRevision"] == "f93da79ad0e0a372f30e41940da80744e41315c9"
            and pins["manifest"] == "index/decls_manifest.json"
            and pins["manifestBlob"] == "831e5b2a261f3e4b2d22c4ac0108597ee0a53fd2",
            "unexpected provider snapshot")
    require(pins["project"] == {"repo": "lexifina/lean-us-law",
            "head": "9f8e368526c7a6db4af7a6f9f699249053ca071f",
            "providerRows": 3677434, "providerBytes": 40552161}, "unexpected legal project")
    require(len(pins["sourceShards"]) == 45, "wrong shard metadata count")
    for i, p in enumerate(pins["sourceShards"], 1):
        require(p["path"] == f"index/decls/lexifina__lean-us-law__part{i:02d}.jsonl.gz"
                and re.fullmatch("[a-f0-9]{40}", p["blob"])
                and type(p["bytes"]) is int and 0 < p["bytes"] <= 8 * 1024 * 1024,
                "invalid source file metadata")


def verify_manifest(cache, pins):
    check_pins(pins)
    path = cache / pins["manifest"]
    require(path.stat().st_size <= 1024 * 1024, "manifest too large")
    digest, _ = hashes(path, path.stat().st_size)
    require(digest == pins["manifestBlob"], "wrong manifest Git blob")
    manifest = json.loads(path.read_text(encoding="utf-8"))
    require(manifest["checked_at_utc"] == "2026-12-08T15:45:40Z", "manifest date")
    require(manifest["repo_count"] == 31 and manifest["decl_count"] == 4_367_585,
            "manifest denominator")
    project = pins["project"]
    item = next(p for p in manifest["repositories"] if p["repo"] == project["repo"])
    require(item["head_sha"] == project["head"] and item["decl_count"] == project["providerRows"]
            and item["gz_bytes"] == project["providerBytes"], "project pin mismatch")
    shards = pins["sourceShards"]
    require(len(shards) == 45 and [p["path"] for p in shards] == item["shard_files"],
            "wrong source shard order")
    require(sum(p["bytes"] for p in shards) == item["gz_bytes"], "source byte total")
    return item


def fetch_prefix(cache, pins, scope=SCOPE):
    """Only missing, pinned files. No retry or silent replacement."""
    require(SCOPE <= scope <= MAX_SCOPE, "source scope")
    check_pins(pins)
    base = "https://raw.githubusercontent.com/ricfulop/mit-cba-gigalean/" + pins["providerRevision"]
    manifest = cache / pins["manifest"]
    manifest.parent.mkdir(parents=True, exist_ok=True)

    def fetch(path, expected_blob, expected_size=None):
        dest = cache / path
        if not dest.exists():
            dest.parent.mkdir(parents=True, exist_ok=True)
            tmp = dest.with_suffix(dest.suffix + ".partial")
            require(not tmp.exists(), "previous partial source remains; use a fresh isolated cache")
            subprocess.run(["curl", "--fail", "--silent", "--show-error", "--location",
                            "--max-time", "60", "--max-filesize", "8388608",
                            base + "/" + path, "-o", str(tmp)], check=True)
            digest, _ = hashes(tmp, expected_size or tmp.stat().st_size)
            require(digest == expected_blob, "unexpected fetched source Git blob")
            tmp.rename(dest)
        digest, _ = hashes(dest, expected_size or dest.stat().st_size)
        require(digest == expected_blob, "cached source Git blob mismatch")

    fetch(pins["manifest"], pins["manifestBlob"])
    verify_manifest(cache, pins)
    for i, p in enumerate(pins["sourceShards"][:scope], 1):
        fetch(p["path"], p["blob"], p["bytes"])
        print(f"verified source {i}/{scope} {p['blob']}", flush=True)


def validate(row, repo):
    require(row["r"] == repo, "wrong project")
    n, k, p, l = (row[x] for x in ("n", "k", "p", "l"))
    require(isinstance(n, str) and n.strip() and all(ord(ch) >= 32 for ch in n),
            "invalid name")
    require(isinstance(k, str) and k in KINDS, "invalid kind")
    require(isinstance(p, str) and p.endswith(".lean") and "\\" not in p
            and all(ord(ch) >= 32 for ch in p)
            and all(x and x not in (".", "..") for x in p.split("/")), "invalid path")
    require(type(l) is int and 1 <= l <= 2**53 - 1, "invalid source line")
    # Disallow lone surrogates in escaped JSON, rather than silently normalizing identifiers.
    n.encode("utf-8")
    p.encode("utf-8")
    return n, k, p, l


def open_disk(path):
    db = sqlite3.connect(path)
    db.execute("PRAGMA temp_store=FILE")
    db.execute("PRAGMA cache_size=-32768")
    db.execute("PRAGMA journal_mode=DELETE")
    db.execute("PRAGMA synchronous=FULL")
    db.execute("""CREATE TABLE locations (
        name TEXT COLLATE BINARY NOT NULL,
        kind TEXT COLLATE BINARY NOT NULL,
        path TEXT COLLATE BINARY NOT NULL,
        line INTEGER NOT NULL,
        ordinal INTEGER NOT NULL UNIQUE,
        shard INTEGER NOT NULL,
        source_row INTEGER NOT NULL,
        PRIMARY KEY(name,kind,path,line)
    ) WITHOUT ROWID""")
    db.commit()
    return db


def insert(db, tup, ordinal, shard, source_row):
    # Only the named tuple collision may be ignored. Other constraints fail closed.
    cur = db.execute("""INSERT INTO locations(name,kind,path,line,ordinal,shard,source_row)
        VALUES(?,?,?,?,?,?,?) ON CONFLICT(name,kind,path,line) DO NOTHING""",
                     (*tup, ordinal, shard, source_row))
    if cur.rowcount == 1:
        return "new"
    old = db.execute("SELECT ordinal,shard FROM locations WHERE name=? AND kind=? AND path=? AND line=?",
                     tup).fetchone()
    require(old is not None and old[0] < ordinal, "lost earliest source ordinal")
    return "within" if old[1] == shard else "cross"


def ingest(db, path, pin, shard, start, repo):
    git, sha = hashes(path, pin["bytes"])
    require(git == pin["blob"], f"unverified source shard {shard}")
    counts = {"new": 0, "within": 0, "cross": 0}
    raw_bytes = rows = 0
    with db, gzip.open(path, "rb") as z:
        while raw := z.readline(LINE_BYTES + 1):
            require(len(raw) <= LINE_BYTES, "source line exceeds cap")
            raw_bytes += len(raw)
            rows += 1
            require(raw_bytes <= SOURCE_BYTES and rows <= SOURCE_ROWS, "source shard budget exceeded")
            tup = validate(json.loads(raw.decode("utf-8", errors="strict")), repo)
            result = insert(db, tup, start + rows, shard, rows)
            counts[result] += 1
    require(rows > 0 and sum(counts.values()) == rows, "source conservation failure")
    return {"sourceShard": shard, **pin, "sourceSha256": sha, "rawBytes": raw_bytes,
            "inputRows": rows, "uniqueAdded": counts["new"], "withinShardDuplicates": counts["within"],
            "crossShardDuplicates": counts["cross"]}


def encode_parts(db, out, project, row_limit=ROW_LIMIT, byte_limit=PART_BYTES, scope=SCOPE):
    require(0 < row_limit <= ROW_LIMIT and 0 < byte_limit <= PART_BYTES, "output cap")
    dest = out / "decls"
    dest.mkdir()
    parts = []
    empty_size = len(b'{"paths":[],"rows":[]}')
    rows, paths, estimated = [], {}, empty_size
    first = last = None

    def flush():
        nonlocal rows, paths, estimated, first, last
        if not rows:
            return
        raw = encode({"paths": list(paths), "rows": rows})
        require(len(raw) == estimated and len(raw) <= byte_limit, "partition byte accounting")
        blob = gzip.compress(raw, compresslevel=9, mtime=0)
        ordinal = len(parts) + 1
        name = f"law-prototype-{scope}-{ordinal:03d}"
        file = f"decls/{name}.bin"
        (out / file).write_bytes(blob)
        parts.append({"id": name, "repo": project["repo"], "head": project["head"], "file": file,
                      "ordinal": ordinal, "count": len(rows), "paths": len(paths),
                      "firstOrdinal": first[0], "lastOrdinal": last[0],
                      "firstSource": list(first[1:]), "lastSource": list(last[1:]),
                      "rawBytes": len(raw), "bytes": len(blob),
                      "jsonSha256": hashlib.sha256(raw).hexdigest(),
                      "sha256": hashlib.sha256(blob).hexdigest()})
        if scope > SCOPE:
            parts[-1]["kindCounts"] = dict(sorted(Counter(row[1] for row in rows).items()))
        rows, paths, estimated = [], {}, empty_size
        first = last = None

    def record(n, k, p, l):
        new = p not in paths
        row = [n, k, paths.get(p, len(paths)), l]
        extra = len(encode(row)) + bool(rows)
        if new:
            extra += len(encode(p)) + bool(paths)
        return row, new, extra

    last_ordinal = 0
    for n, k, p, l, ordinal, shard, source_row in db.execute(
            "SELECT name,kind,path,line,ordinal,shard,source_row FROM locations ORDER BY ordinal"):
        require(ordinal > last_ordinal, "unstable global order")
        last_ordinal = ordinal
        row, new, extra = record(n, k, p, l)
        if len(rows) >= row_limit or estimated + extra > byte_limit:
            flush()
            row, new, extra = record(n, k, p, l)
        require(estimated + extra <= byte_limit, "one row exceeds output cap")
        if new:
            paths[p] = len(paths)
        if first is None:
            first = (ordinal, shard, source_row)
        last = (ordinal, shard, source_row)
        rows.append(row)
        estimated += extra
    flush()
    return parts


def run(cache, out, pins, scope=SCOPE):
    require(SCOPE <= scope <= MAX_SCOPE, "source scope")
    started = time.monotonic()
    item_manifest = verify_manifest(cache, pins)
    out.mkdir()
    db_path = out / "locations.sqlite"
    db = open_disk(db_path)
    entries, total = [], 0
    try:
        for i, p in enumerate(pins["sourceShards"][:scope], 1):
            item = ingest(db, cache / p["path"], p, i, total, pins["project"]["repo"])
            entries.append(item)
            total += item["inputRows"]
            print(f"source {i}/{scope} rows={item['inputRows']} new={item['uniqueAdded']} "
                  f"cross={item['crossShardDuplicates']}", flush=True)
        require(db.execute("PRAGMA integrity_check").fetchone() == ("ok",), "disk integrity")
        unique = db.execute("SELECT COUNT(*) FROM locations").fetchone()[0]
        within = sum(p["withinShardDuplicates"] for p in entries)
        cross = sum(p["crossShardDuplicates"] for p in entries)
        require(unique == sum(p["uniqueAdded"] for p in entries) and total == unique + within + cross,
                "aggregate row conservation")
        if scope == MAX_SCOPE:
            require(total == item_manifest["decl_count"] and sum(p["bytes"] for p in entries) == item_manifest["gz_bytes"],
                    "complete historical corpus input mismatch")
        parts = encode_parts(db, out, pins["project"], scope=scope)
        require(sum(p["count"] for p in parts) == unique, "output row conservation")
    finally:
        db.close()
    receipt = {"schemaVersion": 1, "scope": ("Offline five-source-shard prototype, not served by Lean Search." if scope == SCOPE else
                 f"Offline {scope}-source-shard prototype, not served by Lean Search."),
               "corpusComplete": scope == MAX_SCOPE, "served": False, "verifiedSourceShards": scope,
               "providerRevision": pins["providerRevision"], "manifestBlob": pins["manifestBlob"],
               "project": pins["project"], "outputLimits": {"rows": ROW_LIMIT, "rawBytes": PART_BYTES},
               "sourceRows": total, "uniqueRows": unique, "withinShardDuplicates": within,
               "crossShardDuplicates": cross, "sourceBytes": sum(p["bytes"] for p in entries),
               "sourceRawBytes": sum(p["rawBytes"] for p in entries), "sourceReceipts": entries,
               "parts": parts}
    if scope > SCOPE:
        kinds = Counter()
        for part in parts:
            kinds.update(part["kindCounts"])
        require(sum(kinds.values()) == unique, "kind count conservation")
        receipt["kindCounts"] = dict(sorted(kinds.items()))
    (out / "receipt.json").write_text(json.dumps(receipt, indent=2, ensure_ascii=False)+"\n", encoding="utf-8")
    print(json.dumps({"sourceRows": total, "uniqueRows": unique, "within": within, "cross": cross,
                      "partitions": len(parts), "sourceBytes": receipt["sourceBytes"],
                      "outputBytes": sum(p["bytes"] for p in parts),
                      "maxPartRawBytes": max(p["rawBytes"] for p in parts),
                      "dbBytes": db_path.stat().st_size,
                      "elapsedMs": round((time.monotonic() - started)*1000),
                      "maxRssKiB": resource.getrusage(resource.RUSAGE_SELF).ru_maxrss}))
    return receipt


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("cache", type=Path)
    parser.add_argument("out", type=Path, nargs="?")
    parser.add_argument("--fetch-five", action="store_true")
    parser.add_argument("--fetch-prefix", action="store_true")
    parser.add_argument("--shards", type=int, default=SCOPE)
    args = parser.parse_args()
    pins = json.loads(PIN.read_text(encoding="utf-8"))
    if args.fetch_five or args.fetch_prefix:
        require(args.out is None and not (args.fetch_five and args.fetch_prefix), "fetch only needs CACHE")
        require(not args.fetch_five or args.shards == SCOPE, "legacy five-shard switch")
        fetch_prefix(args.cache, pins, args.shards)
    else:
        require(args.out is not None, "provide CACHE and NEW_OUTPUT_DIRECTORY")
        run(args.cache, args.out, pins, args.shards)


if __name__ == "__main__":
    main()
