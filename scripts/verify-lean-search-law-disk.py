#!/usr/bin/env python3
# SPDX-License-Identifier: 0BSD
"""Independent external-sort verifier; never reads producer SQLite or retains a corpus map."""
import argparse
from collections import Counter
import gzip
import hashlib
import json
import os
from pathlib import Path
import resource
import subprocess
import time
import unicodedata

HERE = Path(__file__).resolve().parent.parent


def require(ok, msg):
    if not ok:
        raise ValueError(msg)


def sha_file(path):
    h = hashlib.sha256()
    with path.open("rb") as f:
        while b := f.read(128 * 1024):
            h.update(b)
    return h.hexdigest()


def git_blob(path):
    return subprocess.check_output(["git", "hash-object", "--no-filters", str(path)], text=True).strip()


def json_key(t):
    # ASCII serialization across the external sort: tabs/newlines cannot split fields,
    # and equality is exact (no Unicode normalization or case folding for uniqueness).
    return json.dumps(t, ensure_ascii=True, separators=(",", ":")).encode("ascii")


def read_tuple(raw, repo):
    obj = json.loads(raw.decode("utf-8", errors="strict"))
    require(obj["r"] == repo, "source project mismatch")
    name, kind, path, line = map(obj.__getitem__, ("n", "k", "p", "l"))
    require(isinstance(name, str) and name.strip() and all(ord(c) >= 32 for c in name), "bad name")
    require(kind in {"def", "lemma", "theorem", "instance", "structure", "axiom",
                     "inductive", "class", "opaque", "abbrev"}, "bad kind")
    require(isinstance(path, str) and path.endswith(".lean") and "\\" not in path
            and all(ord(c) >= 32 for c in path) and all(p not in ("", ".", "..")
            for p in path.split("/")), "bad path")
    require(type(line) is int and 1 <= line <= 2**53-1, "bad source line")
    name.encode("utf-8")
    path.encode("utf-8")
    return (name, kind, path, line)


def write_source_records(cache, work, pins, receipt):
    path = work / "source-records.tsv"
    first = final = None
    total = 0
    source_checks = []
    with path.open("wb") as dest:
        for i, s in enumerate(receipt["sourceReceipts"], 1):
            pin = pins["sourceShards"][i-1]
            require(s["sourceShard"] == i and all(s[k] == pin[k] for k in ("path", "blob", "bytes")),
                    "source receipt conflicts with immutable pins")
            f = cache / pin["path"]
            require(f.stat().st_size == pin["bytes"] and git_blob(f) == pin["blob"]
                    and sha_file(f) == s["sourceSha256"], "source digest mismatch")
            row = raw_bytes = 0
            with gzip.open(f, "rb") as data:
                while raw := data.readline(1024*1024+1):
                    require(len(raw) <= 1024*1024, "source line bound")
                    row += 1
                    total += 1
                    raw_bytes += len(raw)
                    require(row <= 150000 and raw_bytes <= 64*1024*1024, "source bound")
                    tup = read_tuple(raw, receipt["project"]["repo"])
                    if first is None:
                        first = tup
                    final = tup
                    dest.write(json_key(tup) + f"\t{total:012d}\t{i}\t{row}\n".encode("ascii"))
            require(row == s["inputRows"] and raw_bytes == s["rawBytes"], "source count mismatch")
            source_checks.append({"sourceShard": i, "inputRows": row, "rawBytes": raw_bytes,
                                  "sourceGitBlob": pin["blob"]})
            print(f"independent source {i}/{receipt['verifiedSourceShards']} rows={row}", flush=True)
    require(total == receipt["sourceRows"], "aggregate input mismatch")
    require(first is not None and final is not None, "empty corpus")
    return path, first, final, source_checks


def external_sort(source, dest, work, keys):
    subprocess.run(["sort", "--stable", "--parallel=1", "--buffer-size=64M",
                    "--temporary-directory=" + str(work), "-t", "\t", *keys,
                    "-o", str(dest), str(source)], env={**os.environ, "LC_ALL": "C"}, check=True)


def select_earliest(source, dest, receipt):
    stats = [{k: 0 for k in ("uniqueAdded", "withinShardDuplicates", "crossShardDuplicates")}
             for _ in receipt["sourceReceipts"]]
    last_key = None
    first_shard = first_ordinal = None
    unique = 0
    with source.open("rb") as src, dest.open("wb") as out:
        for line in src:
            key, ordinal, shard_b, row = line.rstrip(b"\n").split(b"\t")
            shard = int(shard_b)
            if key != last_key:
                require(last_key is None or last_key < key, "nonordered external keys")
                last_key, first_shard, first_ordinal = key, shard, ordinal
                stats[shard-1]["uniqueAdded"] += 1
                unique += 1
                out.write(ordinal + b"\t" + shard_b + b"\t" + row + b"\t" + key + b"\n")
            else:
                require(ordinal > first_ordinal, "non-earliest external witness")
                cat = "withinShardDuplicates" if shard == first_shard else "crossShardDuplicates"
                stats[shard-1][cat] += 1
    require(unique == receipt["uniqueRows"], "independent unique total")
    for seen, wanted in zip(stats, receipt["sourceReceipts"]):
        require(all(seen[k] == wanted[k] for k in seen), "independent duplicate accounting")
    return stats


def normalize(s):
    # Independently implement worker's NFKD/lower/path normalization. Exact tuple
    # identity above never uses this, only query matching does.
    s = s.lower()
    if not s.isascii():
        s = "".join(c for c in unicodedata.normalize("NFKD", s)
                    if not unicodedata.category(c).startswith("M"))
    s = s.replace("/", ".")
    return s[:-5] if s.endswith(".lean") else s


class Case:
    def __init__(self, q, kind, page, label):
        self.q, self.kind, self.page, self.label = q, kind, page, label
        self.terms = normalize(q.strip()).split()
        self.query = normalize(q.strip())
        self.start, self.stop = page*20, (page+1)*20
        self.count, self.bins = 0, [[], [], [], []]

    def wants(self, kind):
        return not self.kind or self.kind == kind

    def scan(self, tup, name, pathnorm, project):
        title, kind, path, line = tup
        if not self.wants(kind):
            return
        if self.query and not all(t in name or t in pathnorm for t in self.terms):
            return
        tier = (3 if not self.query else 0 if name == self.query else 1 if
                name.endswith("." + self.query) else 2 if
                name.startswith(self.query) or "." + self.query in name else 3)
        n = self.count
        self.count += 1
        if ((not self.query and self.start <= n < self.stop)
                or (self.query and len(self.bins[tier]) < self.stop)):
            self.bins[tier].append({"title": title, "path": path, "type": kind, "line": line,
                                    "repo": project["repo"], "head": project["head"]})

    def result(self, types):
        rows = (sum(self.bins, [])[self.start:self.stop] if self.query else self.bins[3])
        return {"label": self.label, "query": self.q, "kind": self.kind, "page": self.page,
                "expected": {"count": self.count, "rows": rows, "types": sorted(types)}}


def verify_parts(order, out, receipt, first, final):
    last_page = (receipt["uniqueRows"]-1)//20
    cases = [Case("", "", i, label) for i, label in
             [(0, "first page"), (1249, "first partition end"), (1250, "next partition"),
              (4014, "first source boundary"), (last_page, "last page")]]
    cases += [Case("", "theorem", 26, "kind-filtered page"),
              Case(first[0], first[1], 0, "exact first-source declaration"),
              Case(final[0], final[1], 0, "exact last-source declaration")]
    kinds, count = Counter(), 0
    previous = 0
    with order.open("rb") as expected:
        for p in receipt["parts"]:
            file = out / p["file"]
            compressed = file.read_bytes()
            require(len(compressed) == p["bytes"]
                    and hashlib.sha256(compressed).hexdigest() == p["sha256"], "output blob mismatch")
            with gzip.open(file, "rb") as gz:
                raw = gz.read(8*1024*1024 + 1)
            require(len(raw) == p["rawBytes"] <= 8*1024*1024
                    and hashlib.sha256(raw).hexdigest() == p["jsonSha256"], "output raw digest/bound")
            obj = json.loads(raw.decode("utf-8", errors="strict"))
            rows, paths = obj["rows"], obj["paths"]
            require(len(rows) == p["count"] <= 25000 and len(paths) == p["paths"]
                    and len(set(paths)) == len(paths) and rows, "output shape/count")
            part_kinds, used = Counter(), set()
            for j, (n, k, pi, l) in enumerate(rows):
                require(type(pi) is int and 0 <= pi < len(paths), "invalid path dictionary index")
                used.add(pi)
                source_line = next(expected, None)
                require(source_line is not None, "extra output row")
                ordinal_b, shard_b, row_b, key = source_line.rstrip(b"\n").split(b"\t")
                ordinal, shard, row = map(int, (ordinal_b, shard_b, row_b))
                tup = json.loads(key)
                require(ordinal > previous and tup == [n, k, paths[pi], l], "tuple/ordinal mismatch")
                if j == 0:
                    require([ordinal, shard, row] == [p["firstOrdinal"], *p["firstSource"]],
                            "partition first ordinal mismatch")
                if j == len(rows)-1:
                    require([ordinal, shard, row] == [p["lastOrdinal"], *p["lastSource"]],
                            "partition last ordinal mismatch")
                previous = ordinal
                count += 1
                kinds[k] += 1
                part_kinds[k] += 1
                if any(c.query and c.wants(k) for c in cases):
                    name, pathnorm = normalize(tup[0]), normalize(tup[2])
                else:
                    name, pathnorm = "", ""
                for case in cases:
                    case.scan(tup, name, pathnorm, receipt["project"])
            require(len(used) == len(paths), "unused path dictionary entries")
            if "kindCounts" in p:
                require(dict(part_kinds) == p["kindCounts"], "partition kind count mismatch")
        require(next(expected, None) is None, "missing output rows")
    require(count == receipt["uniqueRows"], "global output count mismatch")
    if "kindCounts" in receipt:
        require(dict(kinds) == receipt["kindCounts"], "global kind mismatch")
    return {"count": count, "kindCounts": dict(sorted(kinds.items())),
            "firstSourceTuple": list(first), "lastSourceTuple": list(final),
            "cases": [c.result(kinds) for c in cases]}


def run(cache, out, work):
    start = time.monotonic()
    pins = json.loads((HERE/"docs/recon/lean-law-source-pins.json").read_text())
    receipt = json.loads((out/"receipt.json").read_text())
    require(receipt["served"] is False and receipt["project"] == pins["project"], "scope mismatch")
    require(receipt["providerRevision"] == pins["providerRevision"]
            and receipt["manifestBlob"] == pins["manifestBlob"]
            and git_blob(cache/pins["manifest"]) == pins["manifestBlob"], "manifest mismatch")
    manifest = json.loads((cache/pins["manifest"]).read_text())
    item = next(p for p in manifest["repositories"] if p["repo"] == receipt["project"]["repo"])
    require(item["head_sha"] == pins["project"]["head"]
            and item["decl_count"] == 3677434 and item["gz_bytes"] == 40552161
            and item["shard_files"] == [p["path"] for p in pins["sourceShards"]], "manifest continuity")
    scope = receipt["verifiedSourceShards"]
    require(5 <= scope <= 45 and len(receipt["sourceReceipts"]) == scope
            and receipt["corpusComplete"] == (scope == 45), "completion label")
    if scope == 45:
        require(receipt["sourceRows"] == item["decl_count"] and receipt["sourceBytes"] == item["gz_bytes"],
                "complete manifest conservation")
    work.mkdir()
    source, first, final, checks = write_source_records(cache, work, pins, receipt)
    sorted_key = work/"sorted-key.tsv"
    earliest = work/"earliest-key.tsv"
    ordered = work/"ordered-earliest.tsv"
    print("external sort by tuple then ordinal", flush=True)
    external_sort(source, sorted_key, work, ["-k1,1", "-k2,2"])
    stats = select_earliest(sorted_key, earliest, receipt)
    print("external sort retained earliest by ordinal", flush=True)
    external_sort(earliest, ordered, work, ["-k1,1"])
    print("streaming compare of ordered witnesses and every output partition", flush=True)
    oracle = verify_parts(ordered, out, receipt, first, final)
    sums = {k: sum(s[k] for s in stats) for k in stats[0]}
    require(sums["uniqueAdded"] + sums["withinShardDuplicates"] + sums["crossShardDuplicates"]
            == receipt["sourceRows"], "independent duplicate conservation")
    proof = {"schemaVersion": 1, "scope": "Independent external-sort tuple and ordinal replay; offline",
             "served": False, "verifiedSourceShards": scope, "corpusComplete": scope == 45,
             "project": receipt["project"], "providerRevision": receipt["providerRevision"],
             "manifestBlob": receipt["manifestBlob"], "sourceRows": receipt["sourceRows"],
             "uniqueRows": oracle["count"], "duplicateCounts": sums,
             "sourceChecks": checks, "orderedWitnessSha256": sha_file(ordered),
             "orderedWitnessBytes": ordered.stat().st_size, "verifiedOutputPartitions": len(receipt["parts"]),
             "oracle": oracle}
    (work/"independent-receipt.json").write_text(json.dumps(proof, indent=2, ensure_ascii=False)+"\n")
    disk = sum(p.stat().st_size for p in [source, sorted_key, earliest, ordered])
    print(json.dumps({"verifiedSourceShards": scope, "sourceRows": receipt["sourceRows"],
                      "uniqueRows": oracle["count"], "duplicateCounts": sums,
                      "parts": len(receipt["parts"]), "queryCases": len(oracle["cases"]),
                      "diskBytes": disk, "elapsedMs": round((time.monotonic()-start)*1000),
                      "verifierMaxRssKiB": resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,
                      "sortMaxRssKiB": resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss}))
    return proof


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("cache", type=Path)
    parser.add_argument("out", type=Path)
    parser.add_argument("work", type=Path)
    args = parser.parse_args()
    run(args.cache, args.out, args.work)
