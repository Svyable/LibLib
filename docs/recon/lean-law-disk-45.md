# Complete historical legal projection — offline, independently replayed

**Status:** all 45 historical legal source shards have been projected and independently
verified offline. This prototype does **not** serve the legal corpus, change public
coverage, assign author identity or award proof/PR credit. The deployed historical
declaration search remains 30 of 31 repository pins and 690,151 locations.

The fixed provider is GigaLean / MIT CBA / Ric Fulop, its December 8, 2026 declaration
manifest at revision `f93da79ad0e0a372f30e41940da80744e41315c9`, Git blob
`831e5b2a261f3e4b2d22c4ac0108597ee0a53fd2`. Legal repository:
`lexifina/lean-us-law` source pin `9f8e368526c7a6db4af7a6f9f699249053ca071f`.
[Source metadata pins](lean-law-source-pins.json) are unchanged. The prior
[one-shard](lean-law-prototype.md) and [five-shard](lean-law-disk-5.md) receipts
remain historical prototype milestones.

## Exact complete offline result

| Evidence | Measured value |
|---|---:|
| Source files matched by Git blob, size and SHA-256 | 45 / 45 |
| Source compressed bytes | 40,552,161 |
| Source decoded bytes | 774,826,424 |
| Provider input rows | 3,677,434 |
| Globally distinct (repository, source pin, name, kind, path, line) locations | 3,677,434 |
| Within-source duplicate tuples | 0 |
| Cross-source duplicate tuples | 0 |
| Output partitions | 148 |
| Output compressed bytes | 22,077,944 |
| Output decoded bytes | 206,821,911 |
| Largest decoded output partition | 1,626,092 bytes |
| Final output partition rows | 2,434 |
| SQLite row store bytes | 746,758,144 |

The [producer receipt](lean-law-disk-45.json) contains all 45 source hashes and
actual counts, and all 148 output SHA-256, byte, row, kind and source-ordinal
receipts. The first sixteen complete output partitions are byte-identical to
the previous five-source result; its partial final partition is now extended.
The producer's global earliest-ordinal tuple identity uses binary collation,
not search normalization.

Kinds in this legal corpus are 1,478,235 abbreviated declarations, 2,080,307
definitions, 30 inductives, 31 structures and 118,831 theorem headers. These
are provider-parsed source locations, not elaborated or independently proven
mathematical theorems. The existing 690,151 non-law locations plus this legal
projection equal the historical provider denominator of 4,367,585 locations
across 31 repository pins **offline**. This calculation is not a production
coverage or live-provider freshness claim.

## Independent external-sort verification

The [independent receipt](lean-law-disk-45-independent.json) was generated
without opening SQLite and without a full-corpus in-memory tuple map. The
second implementation re-read every pinned source and independently checked
Git blob, SHA-256, byte and row counts. It wrote ASCII canonical tuple keys
with fixed-width source ordinals to disk, GNU-sorted by tuple and ordinal
with a 64 MiB buffer, retained the first occurrence, and sorted those retained
records again by source ordinal. It then compared each ordered witness with
each generated partition tuple, including exact first and last source coordinates,
raw and gzip digests, row/kind counts and dictionary usage.

The independent ordered-witness file is 404,009,828 bytes, SHA-256
`8359611eb1ffaaf23f605a704fc5fd21ca9b18bba2aab3133517f990412719a6`.
All 3,677,434 locations and all 148 parts matched. Synthetic independent controls
exercise duplicate tuples within and across source files, preserve binary-distinct
Unicode names and same-name different-kind locations, and reject mismatched
unique-count receipts.

Exact source query fixtures include `Godel.mem_procOf` (theorem,
`Godel/Kernel/Meta.lean:12`) and `UsLaw.Usc.T9.S0.index` (definition,
`UsLaw/Usc/T9/S0.lean:45`), each yielding one result at the pinned source
revision. The oracle also covers the first page, both sides of the first
partition seam, the first source seam, the final page (183,872nd, carrying
14 results) and a theorem-filtered page. Every result, ordering and count
matched the unmodified bounded worker, and stale cancellation passed.

## Measured resources

On the local Linux executor, the full SQLite producer elapsed 135.783 s with
60,516 KiB peak process RSS. Independent streaming/external-sort replay
elapsed 126.250 s, with 34,808 KiB verifier peak RSS and 66,308 KiB maximum
GNU sort child RSS. Its four retained external-sort files totaled 1,616,039,312
bytes of scratch. No full-corpus map was used for either projection or independent
verification.

The current 250,000-row / 32 MiB decoded-cache worker was exercised with local
file-backed responses, no corpus-wide in-memory data structure:

| Exact fixture | Wall ms | Partition reads | Compressed bytes |
|---|---:|---:|---:|
| First page | 4,760 | 148 | 22,077,944 |
| First partition end | 3,403 | 149 | 22,237,549 |
| Next partition | 3,199 | 148 | 22,058,491 |
| First source boundary | 2,889 | 148 | 22,128,920 |
| Last page | 4,006 | 147 | 21,886,816 |
| Kind-filtered page | 4,323 | 149 | 22,237,549 |
| Exact first-source declaration | 3,383 | 147 | 21,918,339 |
| Exact last-source declaration | 5,525 | 148 | 22,077,944 |

Maximum sampled worker heap was 187,398,240 bytes and process peak RSS was
393,208 KiB over eight queries. These are local Node file-backed timings, not
production browser/mobile/network benchmarks. In particular, 22 MB scans are
not an acceptable assumption for low-bandwidth phone searches. Do not deploy
this prototype unchanged as a world-wide search endpoint.

## Reproduce without touching public search

From the repository root with Python 3.12+, GNU sort, Node 22+, Git and curl,
using at least several GiB of available scratch disk:

```sh
scratch=$(mktemp -d)
for n in 5 10 15 20 25 30 35 40 45; do
  python3 -B scripts/lean-search-law-disk.py --fetch-prefix --shards "$n" "$scratch/cache" || exit 1
done
python3 -B scripts/lean-search-law-disk.py --shards 45 "$scratch/cache" "$scratch/out"
python3 -B scripts/verify-lean-search-law-disk.py "$scratch/cache" "$scratch/out" "$scratch/verify"
python3 -B scripts/test_lean_search_law_disk.py
python3 -B scripts/test_lean_search_law_verify.py
LAW_FULL_OUT="$scratch/out" LAW_FULL_VERIFY="$scratch/verify" \
  node --test scripts/lean-search-law-full.test.mjs
```

The fetch command reads only missing pinned inputs, in source order, and verifies
existing cached inputs. It does not retry a failed download or overwrite a mismatched
file. Use previous five-source cache if available. A scope below 45 retains the
partial label; a complete producer requires exact provider total rows and compressed
bytes. Output and verification directories must be new isolated directories.
A successful complete producer is separate from a successful independent
verification receipt. Gzip encoder versions can differ; decoded JSON digests
bind the deterministic projection. This commit contains code and small receipts,
not generated binary payloads, database or source cache. The previous five-source
CLI and default output schema are retained.

Metadata attribution: GigaLean MIT CBA / Ric Fulop, [MIT licence](gigalean-cohort-LICENSE.md);
upstream source files retain their own licences.

## Next serving gate (not implemented)

One project-level metadata record should expose 148 ordered partitions without
counting the project 148 times. Exact kind counts and partition counts can skip
unrelated parts for empty/kind-filtered queries while computing total and source-
order page windows directly from verified metadata. Nonempty term searches can
use normalized name/path partition synopses with no false negatives (including
short-string fallback); candidate partitions still need the existing exact
tier/order comparison. A missing, invalid or incomplete part must produce an
explicit unavailable/incomplete state, not a false zero. Replay all current
search fixtures plus exact names, mixed terms, deep page seams, corruption and
cancellation. Measure actual cold/warm mobile-browser latency, transfer and heap
before serving the verified legal corpus. No production API, coverage counter,
Pages workflow or ranking is changed in this offline prototype.
