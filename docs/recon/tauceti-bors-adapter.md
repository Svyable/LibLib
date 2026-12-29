# Tau Ceti external landing adapter — held verification, not a leaderboard update

## Evidence and scope

At the published LibLib snapshot 2026-12-29T02:10:11.470Z, 52,798 Tau Ceti PR IDs were unresolved external merge markers. The old code matched only Mathlib/master against canonical history, while Tau Ceti markers remained unresolved. The staged [41-repository metadata audit](https://github.com/Svyable/LibLib/blob/687c9f700004210b2a6112846c0e8f6d8ce4013a/docs/recon/tracked-cohort-41.md) documents three representative public source checks, selected as the first, median and last unresolved PR number from that snapshot.

| PR | Trusted successful landing comment | Exact canonical commit / UTC committer time |
|---|---|---|
| [#8194](https://github.com/TauCetiProject/TauCeti/pull/8194) | [Bot ID337246530](https://github.com/TauCetiProject/TauCeti/pull/8194#issuecomment-6159720364) | [331cba4750](https://github.com/TauCetiProject/TauCeti/commit/331cba4750f2074be37b8641fdf5354f7b686e58), 2026-10-14 02:18:55 |
| [#40885](https://github.com/TauCetiProject/TauCeti/pull/40885) | [Bot ID352291600](https://github.com/TauCetiProject/TauCeti/pull/40885#issuecomment-6971447359) | [3656f4675c](https://github.com/TauCetiProject/TauCeti/commit/3656f4675c8c17fdaaed16acd8d6a0bbae979a76), 2026-11-18 02:05:35 |
| [#74194](https://github.com/TauCetiProject/TauCeti/pull/74194) | [Bot ID352291600](https://github.com/TauCetiProject/TauCeti/pull/74194#issuecomment-8171232545) | [2ea344329d](https://github.com/TauCetiProject/TauCeti/commit/2ea344329df32d0c6328e7fd7efff5c81e010a74), 2026-12-28 23:20:26 |

The three API rows are closed with native `merged_at=null`. All three trusted comments explicitly say the PR merged into main, and the three canonical commits have the corresponding unique `(#PR)` subject suffix and matching normalized title. Public compare against [observed Tau Ceti/main](https://github.com/TauCetiProject/TauCeti/commit/5913d8b60a940c8c57897a33cf1351bfc45298aa) found behind_by=0 for all three canonical commits. The first API merge SHA and the two later bot-reported "Merged revision" SHAs diverge from main; they are not the canonical landings.

These are sampled exact source observations, not a proof of all 52,798 entries. The executable fixture supplies simulated first-parent TSV input assembled from those actual commit subjects and GitHub raw committer times. Actual ancestry is verified; **a complete first-parent traversal was not performed**, so the isolated fixture successes are not published credits.

## Conservative evidence rule

- Allowlists only canonical Mathlib/master and TauCeti/main. Tau Ceti additionally requires actual base repository numeric ID 1256881326 and canonical slug, not a fork or renamed lookalike. Existing Mathlib logic stays compatible.
- Require unique first-parent `(#PR)` suffix, exact normalized title, closed canonical base, matching observed/close/commit times, and a trusted PR-specific successful landing comment. A canonical match with no bot evidence is a separate pending candidate, not a credited merge.
- For the older bot, numeric identity 337246530 plus exact success notice on the correct PR and plausible close time. For the newer queue bot, numeric identity 352291600 and exact landed marker must name the same canonical commit and PR. Duplicate identical markers within the same comment are harmless; contradictory, missing or ambiguous markers fail closed. The textual "Merged revision" is never used as canonical evidence.
- Retain one receipt per repository plus PR number. Native receipts take precedence even if a duplicate stale external marker appears later; known failed matches remain unresolved. Existing validated external receipts retain canonical history head and trusted bot comment URL/ID/time. Incorrect previously cached bot evidence is rejected.

## Bounded API and resumable scan

This PR does **not** enable Tau Ceti in the production workflow or `main()`. Only the native `collectRepo` call can be explicitly supplied all of:

1. Tau Ceti's successfully captured, complete `git log --first-parent --format='%H%x09%ct%x09%s'` from a pinned canonical main revision (the caller is responsible for acquiring and validating that history).
2. Exact SHA `canonicalHistoryHead`, plus the parsed per-repository history map.
3. A trusted comment reader (use `createTauBotReader(readPage)` to enforce a maximum three 100-comment pages per PR and reject truncated comment histories).
4. An explicit `maxTauBotLookups` from 1 to 64 per collection invocation. The caller must separately respect the shared API quota and wall-clock deadline.

Missing evidence leaves Tau Ceti partial and creates no new external credits. Once combined-history ingestion has begun, missing evidence pauses its cursor entirely. The new strategy version restarts initial full traversal while retaining known unresolved IDs. At the lookup cap, stop on the partially processed PR page and resume with overlap. Skip previously confirmed canonical receipts and already attempted ambiguous comment histories on the same interrupted traversal; preserve ambiguous IDs as unresolved, rather than looping forever or pretending coverage complete.

Synthetic native test: one page with three candidates and budget two. Two ambiguous comments consume the first invocation's two lookups, leaving all three unresolved and cursor page 1. Resume at page 1; both attempted ambiguities are skipped, the third is looked up and confirmed. Exactly one credit, two ambiguous candidate IDs remain unresolved, plus any prior unresolved marker IDs. This is not an extrapolation or actual historical crawl.

Strict confirmation of the 52,798 previously unresolved IDs would cost **at least 52,798 issue-comment requests**, up to 158,394 under the three-page cap, plus closed-PR page reads and history capture; at 64 lookups per invocation, at least 825 invocations even without retries or new markers. This is why scheduled live activation is held. A later batch protocol may be considered only after an independent source audit establishes strong canonical commit-author/signature and per-PR identity invariants for each historical period. A title marker, ancestor relationship or raw reported revision alone cannot replace provenance. Keep matched-but-unconfirmed candidates separate and use a sharded acquisition plan.

## Verification

Run `node --test scripts/bors.test.mjs scripts/ingest.test.mjs scripts/tau-bors.test.mjs`. Exact source test logic was executed in memory with Node because the verification filesystem is read-only: 26/26 passed, including original Mathlib and ingestion regressions, exact public source fixtures, wrong identity/branch/URL/title/time, duplicate and forged receipt controls, bounded comment reads, missing history, resumable one-page budget and native precedence. Existing Pages PR workflow test list includes the new module; no live history download, comment crawl, deployment, leaderboard count edit or registry promotion is part of this change.
