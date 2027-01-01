# Offline law declaration prototype and scale plan

**Status:** one immutable source shard projected and independently replayed locally. This is an
offline experiment, not a served search index, proof verification, contributor record or
leaderboard input. The deployed historical declaration bundle remains 30 of 31 exact repository
pins, 690,151 parsed locations out of the provider's 4,367,585 reported raw rows.

## Exact first-shard receipt

The [official December 8 manifest](https://github.com/ricfulop/mit-cba-gigalean/blob/f93da79ad0e0a372f30e41940da80744e41315c9/index/decls_manifest.json)
is pinned at Git blob `831e5b2a261f3e4b2d22c4ac0108597ee0a53fd2`. The unserved legal
project is `lexifina/lean-us-law`, source head `9f8e368526c7a6db4af7a6f9f699249053ca071f`.
Its 45 provider source shards total 40,552,161 compressed bytes and 3,677,434 reported
rows. [All source file pins](lean-law-source-pins.json) are GitHub file metadata at that
provider revision. Only part 01 has been fetched and byte-verified for this prototype.

The [exact receipt](lean-law-prototype.json) records 80,281 input rows, 80,281 distinct
(name, kind, path, line) tuples in the one shard, no within-shard duplicates, and four
contiguous output partitions of 25,000, 25,000, 25,000 and 5,281 rows. The 1,062,305-byte
source gzip is Git blob `20edcfb601e912fd28460fc332142d3b427a02b8`; it decodes to
17,499,673 bytes. The output partitions total 503,759 gzip bytes, each at most
1,456,843 raw bytes. Existing index workers already accept the same per-partition
payload and preserve source order. No source proof bodies are copied.

Local Node 24.24.0 measurements for the isolated projector were approximately 0.993 s
and 102,644 KiB peak process RSS. The existing worker replay with file-backed responses
took approximately 101 ms for the cold first page, 18 ms for the warm page at the
first partition seam, and 25 ms for a warm exact-name query. It read four partitions
(503,759 bytes) on the cold query and zero additional bytes on the warm queries. These
are one-machine, single-shard timings, not full-corpus estimates or phone measurements.
The independent test compares all 80,281 output tuples to the original source, ten
query/page/kind cases to an unpartitioned search, and verifies actual worker cancellation.

The source is GigaLean MIT CBA / Ric Fulop metadata, licensed under its
[MIT licence](gigalean-cohort-LICENSE.md). The underlying repository source retains
its own licence. Names, paths and lines are parsed locations, not proof receipts,
authorship or legal conclusions.

## Reproduce

From the repository root, use a new scratch directory with Node 22+ and curl:

```sh
scratch=$(mktemp -d)
node scripts/lean-search-law-prototype.mjs --fetch "$scratch/cache"
node scripts/lean-search-law-prototype.mjs "$scratch/cache" "$scratch/out"
LAW_PROTOTYPE_CACHE="$scratch/cache" LAW_PROTOTYPE_OUTPUT="$scratch/out" \
  node --test scripts/lean-search-law-prototype.test.mjs
```

The output directory must not already exist. The generator verifies both public source
Git blob IDs before parsing the single shard; bounded streaming strict UTF-8 decode
validates every tuple and deduplicates by first encounter. It writes only the isolated
output, not `docs/search`. A source/input budget breach fails rather than silently
omitting rows. Raw JSON digests are the cross-zlib replay identity; compressed-byte
digests are recorded for each concrete generation. The no-network synthetic test
also exercises duplicate tuples crossing output-partition boundaries.

## Scale milestones (not yet implemented)

1. **Bounded source ingestion:** keep source shard metadata separate from verified byte
   receipts. Extend 1 → 5 → 45 source shards under a single pinned manifest. Each shard
   is Git-blob checked, strict-decoded and counted before promotion. A source shard
   can be fetched separately and bounded by its exact compressed size; no 40 MB
   aggregate download or repository clone is needed. Sum source rows must equal
   3,677,434, not an extrapolation from the one-shard sample.

2. **Global dedup on disk:** the current one-shard seen set is deliberately capped.
   The corpus-scale implementation should store the canonical tuple with binary
   collation in a disk-backed SQLite unique table or equivalent external sort, with
   its minimum global encounter ordinal `(source shard index, row index)`. Read
   retained rows by this ordinal, preserving exact first-occurrence search ordering.
   Cap DB cache and temp storage on disk, test duplicates across shard boundaries
   and total reconciliation. Emit deterministic contiguous partitions with no more
   than 25,000 rows and at most 8 MiB raw JSON (subdivide before overflow).
   Keep per-partition count, kind counts, path dictionary, decoded and compressed
   byte digests and source-ordinal bounds. Never sum per-shard unique counts to
   claim global uniqueness.

3. **One project, many partitions:** extend the declaration manifest schema with
   a project-level `partitions` array. Keep one `repo,head,inputCount,count` record
   for coverage; the UI selects a repository once, then flattens its ordered
   partitions for the existing worker. The worker already has a 250,000-row /
   32 MiB raw cache, progress, abortable fetch and exact tier/page windows.
   For empty searches the exact per-partition kind counts can determine total and
   page windows without decoding unrelated partitions. For nonempty searches,
   compare against the existing exact name/path semantics and use partition scans
   as the correctness fallback. Optional normalized name/path n-gram partition
   summaries may eliminate a partition only on a definite negative for a required
   term; short terms need exact compatible summaries or full-scan fallback.
   Preserve tier ordering, total matches and available kinds even on skipped
   partitions. A false positive adds work, but a false negative is unacceptable.
   Test invariant output at partition seams, absent/short/multiterm queries,
   stale cancellation and actual 320/390/1440 browser widths. Measure cold/warm
   latency, transferred bytes and peak sampled heap, not just elapsed project build.

4. **Historical completeness gate:** only after all 45 inputs, global dedup and
   exact partition search pass can the law project be counted as covered, bringing
   the historical project denominator to 31/31. The actual globally distinct
   location denominator is recomputed then; do not assert 4,367,585 unique results
   in advance. A future intentionally served partial law sample needs an explicit
   incomplete scope separate from complete-project count.

5. **Further source coverage:** monitor current official provider manifest revisions
   as separate dated cohorts; reconcile changed project heads and exact source pins
   without conflating historical and current denominators. Add independently pinned
   native Lean declaration/locational exports under actual supported toolchain and
   licence, distinguishing parsed command headers, elaborated declarations and
   clean kernel verification. Prototype on a small native cohort, then expand
   50 → 100 → 500 → 1,000 exact source projects if coverage and memory gates pass.
   The wider repository-name directory remains a separate evidence layer.
