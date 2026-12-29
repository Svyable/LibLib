# Staged 100-track candidate cohort — Dec 29, 2026

**Decision: hold promotion.** The existing registry is a directory and activity leaderboard, not a theorem library. This cohort contains 41 metadata-verified public canonical repositories, not 41 completed merge-history crawls, proofs, affiliations, endorsements or scored repositories.

Base: [LibLib `19b85658`](https://github.com/Svyable/LibLib/tree/19b85658b073a6f99905844583985d642839d965). Original active registry: 59; separate Reservoir discovery: 500. Existing tracked canonical names and numeric GitHub IDs are distinct. No existing tracked repository overlaps the candidate cohort.

## Candidate audit

- All 41 candidates: live public GitHub metadata, nonfork, nonarchived, nondisabled, exact canonical repository name, numeric ID, node ID, default branch, exact observed commit, README and Lean toolchain blob. GitHub-reported SPDX is metadata only, not an independent license audit. No source build or contributor score was inferred.
- 39 promote already catalogued Reservoir records; 2 are new canonical sources, CSLib Frontier and LeanMachineLearning/Numeric. On later promotion, remove the 39 corresponding discovery rows rather than create duplicates. The projected directory is 100 tracked +461 remaining discovery =561 distinct, not 600.
- Real alias hazards: GitHub resolves `cslib-community/complexitylib` to `cslib-community/cslib-frontier` (same numeric repository ID 1420662136). The old `SamuelSchlesinger/complexitylib-v1` README directs current development elsewhere. `AxiomMath/PrimeNumberTheoremAnd` explicitly describes a temporary local fork despite its own GitHub repository. `leanprover/lean4export` is deprecated and incorporated in Lean core. Archived TensorLib directs users to Numeric. These are not additional primary candidates.
- Node-ID migration: mathematics_in_lean_source had a legacy raw node ID `MDEwOlJlcG9zaXRvcnkyNTg2NTk2NzA=`; querying the same GitHub REST repository with `X-Github-Next-Global-ID: 1` returned Reservoir's exact `R_kgDOD2rVVg`, with the same numeric ID 258659670. The other 38 selected Reservoir node IDs match directly. The unselected discovery records remain historical; only a structural check of their recorded unique modern node-ID payloads was performed, not a live crawl.
- Public metadata queries were bounded, including one retry on six transport timeouts and a separate migration check. Last observed public API route reported 14 of 60 remaining. This rate metadata is not the GitHub Actions installation's shared quota.

## Measured coverage and capacity

Public [receipts](https://svyable.github.io/LibLib/receipts.json) and [leaderboard](https://svyable.github.io/LibLib/leaderboard.json), observed snapshot 2026-12-29T02:10:11.470Z:

| Metric | Observation |
|---|---:|
| Tracked | 59 |
| Observed merged receipts | 95,171 |
| Ranked authors | 2,069 |
| Complete traversals | 56 |
| Partial | 2 |
| Unavailable | 1 |
| Pages on latest incremental cycle | 99 |

Mathlib still reports 83 unresolved external merge markers, Tau Ceti 52,798, and OpenAI NavierStokesAndEuler an HTTP 404 rather than zero. The original [midpoint audit](https://github.com/Svyable/LibLib/blob/19b85658b073a6f99905844583985d642839d965/MERGE-AUDIT.md) requires correction/triage before expansion to 100.

[Ingest source](https://github.com/Svyable/LibLib/blob/19b85658b073a6f99905844583985d642839d965/scripts/ingest.mjs): 3 workers; shared 14-minute deadline; up to 1,000 pages per repository per call; 20-second HTTP timeout; initial/resumed history and incremental overlap remain distinct. The current incremental 99 pages cannot estimate the new full histories. At least 41 new pages would be necessary, and actual full-history page demand is unknown. No bulk new PR-history calls were made here.

### Tau Ceti: sampled external landing seam

The current [Bors adapter](https://github.com/Svyable/LibLib/blob/19b85658b073a6f99905844583985d642839d965/scripts/bors.mjs) only recognizes Mathlib/master; other closed PRs with the Bors marker are retained as unresolved. The sample uses the first, middle, and last unresolved PR numbers from the published array. All three have native `merged_at=null`, a successful bot comment, an exact canonical PR-suffixed commit, and canonical ancestry to Tau Ceti/main observed at `5913d8b60a940c8c57897a33cf1351bfc45298aa`.

| PR | Bot success evidence | Canonical commit |
|---|---|---|
| [#8194](https://github.com/TauCetiProject/TauCeti/pull/8194) | [tau-ceti-bors ID337246530](https://github.com/TauCetiProject/TauCeti/pull/8194#issuecomment-6159720364) | [331cba4750](https://github.com/TauCetiProject/TauCeti/commit/331cba4750f2074be37b8641fdf5354f7b686e58) |
| [#40885](https://github.com/TauCetiProject/TauCeti/pull/40885) | [tauceti-queue ID352291600](https://github.com/TauCetiProject/TauCeti/pull/40885#issuecomment-6971447359) | [3656f4675c](https://github.com/TauCetiProject/TauCeti/commit/3656f4675c8c17fdaaed16acd8d6a0bbae979a76) |
| [#74194](https://github.com/TauCetiProject/TauCeti/pull/74194) | [tauceti-queue ID352291600](https://github.com/TauCetiProject/TauCeti/pull/74194#issuecomment-8171232545) | [2ea344329d](https://github.com/TauCetiProject/TauCeti/commit/2ea344329df32d0c6328e7fd7efff5c81e010a74) |

For each, compare against the pinned main shows the canonical commit is an ancestor (behind_by=0). The first sample's native merge SHA and the newer samples' bot-reported *Merged revision* hashes diverge from canonical main; the newer queue's landed marker instead identifies the canonical commit. This is evidence for a bounded correction, not proof all 52,798 markers are mergers or a new score. First-parent history for all of Tau Ceti was not downloaded.

Recommended next step: specifically allowlist Tau Ceti/main alongside Mathlib/master, capture separate canonical first-parent histories, require the native uniqueness/title/close-time rules and leave unmatched entries unresolved. Use a new strategy version and resumable or separately sharded full closed-PR traversal to avoid losing old unresolved IDs. Do not count title-only flags, reported staging revision or bulk extrapolation. No adapter code or leaderboard weights changed in this cohort.

## Validation and staged promotion protocol

`node --test scripts/tracked-cohort.test.mjs` validates the active-plus-staged registry via the native registry validator, stable numeric and canonical slug uniqueness, exact source provenance, role/status and projection arithmetic. Mutation controls exercise duplicate identity under distinct slugs, fake coverage, fork status, wrong discovery projection and mismatched source node ID. The exact test logic and native validator were executed locally in memory against these pinned data objects (2 tests passed, five mutation controls; no source writes on the read-only verification computer).

Recommended subsequent work: review the candidate cohort, resolve/characterize the two external marker feeds, shard first-history traversal and observe real page usage before expanding active membership. Reclassify the 39 staged Reservoir records atomically with registry promotion. Introduce no rank weights or score before native or canonical-history receipts are observed.

This is a staged source-only directory cohort. No new PR-history crawl, new proof, automatic promotion, external outreach, score adjustment or main change.
