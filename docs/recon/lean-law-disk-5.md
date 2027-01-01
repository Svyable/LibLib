# Five-source-shard disk-backed legal prototype

**Status:** offline verified prototype, not served by LibLib Lean Search and not a
complete legal corpus. Public declaration coverage remains 30/31 exact historical
repository pins and 690,151 parsed declaration locations. No attribution, ranking,
proof-verification or current-provider completeness metric is changed.

The [one-shard prototype](lean-law-prototype.md) is preserved. This implementation
reuses its [45 source metadata pins](lean-law-source-pins.json) at the December 8
provider manifest revision `f93da79ad0e0a372f30e41940da80744e41315c9` and exact
manifest Git blob `831e5b2a261f3e4b2d22c4ac0108597ee0a53fd2`. The legal source
repository is `lexifina/lean-us-law` at
`9f8e368526c7a6db4af7a6f9f699249053ca071f`.

## Actual receipts

The first five source shards, and no others, were read and Git-blob verified.
The first source file was reused from the previous verified cache.

| Source shard | Raw input rows | New distinct tuples | Compressed source bytes |
|---|---:|---:|---:|
| 01 | 80,281 | 80,281 | 1,062,305 |
| 02 | 84,171 | 84,171 | 910,607 |
| 03 | 76,356 | 76,356 | 1,184,774 |
| 04 | 87,160 | 87,160 | 754,412 |
| 05 | 86,502 | 86,502 | 757,884 |
| **Total** | **414,470** | **414,470** | **4,669,982** |

Within-shard duplicates: **0**; cross-shard duplicates: **0** among these five.
No inference is made about duplicates across all forty-five. These five shards
account for approximately 11.27% of the law provider's historical input rows,
not 11.27% of any physical collection of legal documents.

The [machine-readable receipt](lean-law-disk-5.json) gives each source Git/SHA256
digest, input count, source bytes, first-occurrence dedup counts, and 17 output
partition receipts containing exact source-ordinal bounds, row/path counts,
compressed/raw bytes and hashes. Aggregate decoded source bytes: 87,499,239.
All output gzip partitions together: 2,477,698 bytes; largest decoded part:
1,513,101 bytes. The final part contains 14,470 rows. The raw hash of the first
partition matches the original one-shard Node projection, even though the gzip
encoding made by Python is different.

## Mechanism

Each source is size- and Git-blob checked before streaming strict-UTF8 gzip
lines. Every declaration tuple is validated (project, name, kind, safe Lean
path, positive safe-integer source line). A SQLite disk-backed table has a
binary-collated primary key `(name, kind, path, line)` and unique global input
ordinal. The source repository and source head are fixed by the manifest.
Only collisions on the declared tuple key can be ignored; other constraint
violations fail. Processing sources in exact manifest order ensures that the
retained row is always the earliest occurrence. A second query confirms this
ordering on every duplicate. The disk integrity check and aggregate row
conservation are mandatory.

The row store uses a 32 MiB SQLite cache and file-backed temporary storage.
Ordered retrieval uses the unique ordinal index. Output boundaries split at
25,000 rows or 8 MiB decoded JSON, whichever comes first, with exact incremental
UTF-8 accounting (including dictionaries and separators). No corpus-wide
declaration set is retained by the producer. The output format is identical to
the current Lean Search worker's per-partition payload. Generated binaries,
SQLite database and source cache remain scratch outputs, not committed public
search data.

Actual producer run: approximately 12.36 s, 58,268 KiB peak process RSS and
85,708,800-byte SQLite database. The independent Node test compared all 414,470
tuples and earliest source coordinates, each source and output digest, and ten
queries/page boundaries to an independent oracle. Its mock file-backed worker
run returned first page in 911 ms, source seam page 4014 in 639 ms, last page
20723 in 410 ms, and exact-name query in 515 ms. It read 17, 18, 16 and 17
partitions, respectively; the one extra read is a selected-part second pass.
Cancellation passed. The independent test deliberately retained the verifier
corpus and used approximately 494 MB peak RSS, which is **not** the producer's
bounded memory or actual browser/device memory. All timings are local,
not mobile-network benchmarks. Synthetic disk tests force within- and
cross-shard collisions, distinguish same name at distinct kind/location and
canonically equivalent Unicode spellings, and reject a nonduplicate ordinal
collision rather than dropping a record.

## Reproduction

From the repository root with Python 3.12+ and Node 22+:

```sh
scratch=$(mktemp -d)
python3 -B scripts/lean-search-law-disk.py --fetch-five "$scratch/cache"
python3 -B scripts/lean-search-law-disk.py "$scratch/cache" "$scratch/out"
python3 -B scripts/test_lean_search_law_disk.py
LAW_DISK_CACHE="$scratch/cache" LAW_DISK_OUTPUT="$scratch/out" \
  node --test scripts/lean-search-law-disk.test.mjs
```

Use the previous first-shard cache if available; fetch only missing pinned
inputs and verify the existing bytes, never overwrite a mismatch. The
command stops on failure and has a hard five-source scope. Use a new,
nonexistent output directory. A receipt exists only after successful
source validation, complete five-source ingestion and output conservation.
Cross-zlib replay compares the raw JSON hashes; the recorded gzip hashes
bind each concrete generated binary.

A separate second run can compare its receipt and all output binary bytes on
the same interpreter/zlib version. No CI workflow or Pages changes accompany
this prototype.

## Next decision

The remaining 40 shards require a separately reviewed expansion. The disk
design preserves global ordering as the prototype grows, but all 45 source
counts, distinct tuple totals and digests must reconcile before promotion.
Do not concatenate independently deduplicated partial batches. The current
scope deliberately cannot ingest a sixth shard.

The future served index needs one project-level manifest with many ordered
partitions, rather than duplicating the project count per partition. Exact
per-partition kind counts can accelerate empty-query total/page selection;
nonempty substring/name/path filters may use no-false-negative normalized
partition summaries, with exact scan fallback and existing ranking tiers.
Measure real mobile browser latency, bytes, heap and stale cancellation
before serving the complete law corpus. The wider future plan remains in
the [previous prototype](lean-law-prototype.md).
