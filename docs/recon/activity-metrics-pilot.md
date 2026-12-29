# Activity metrics — bounded evidence pilot

[Machine-readable sample](activity-metrics-pilot.json). This is a read-only evidence experiment, not a new ranking, a repository census or a published production feed. The existing accepted merge receipt schema and charts are unchanged.

The sample consists of the three returned recently updated **merged** PR search results in nine explicitly selected registered repositories, rechecked by individual PR detail. This is not a random sample or a search ordered by merge date. All 27 native merge events have exact reported head/merge/base SHA, merge date, GitHub PR author, and the four requested detail metrics. They span 2026-12-26 through 2026-12-29 UTC. Mathlib's reconciled Bors-only events are deliberately outside this pilot.

| Observed track | PRs | PR-reported commit occurrences | Lines added | Lines deleted | Changed-file occurrences |
|---|---:|---:|---:|---:|---:|
| Primary | 18 | 55 | 5,521 | 151 | 87 |
| Fork | 9 | 50 | 8,320 | 3 | 48 |

Every column has complete coverage **within this sample**. The dates are the merge dates, not individual commit dates. GitHub PR commit counts can overlap across stacked or repeated PRs. PR additions/deletions are diff line counts across files (including generated data, documentation, source and tests), not authored source lines or active LOC. Changed files may repeat across PRs. The PR author's identity is **not** the author identity of every included commit. Svyable's sample has 11 primary and 9 fork PR authorship events; their PR-reported commit occurrences are 28 and 50, respectively. Never add primary and fork records as unique work.

Five of the single-commit PRs had exact head commit details independently retrieved, including four heads with verified GitHub commit author ID 129682319 and one with ID 362831617. The current connector does not expose complete PR commit lists. We do not attribute the other commits. Future native REST collection should use the PR commits endpoint with explicit complete pagination, store deduplicated repository/commit identity, and count per-author commits by the actual commit's observed author ID and date only; GitHub's unlinked author identity remains unknown. Cross-repository commit deduplication is not established.

## Better than all-file churn: exact source-bound audits

The sample takes three native mathematical proof receipts and checks each source Git blob at the proof revision and the actual landed revision. Four comparison responses also show Lean-file line deltas between the PR-reported base revision and merge revision. These are still changed lines, including imports, comments and controls, not all executable lines.

| Proof PR | Named audits | Source theorems | Regression theorems | Definitions | Donor audits |
|---|---:|---:|---:|---:|---:|
| AgriLib #9 | 32 | 9 | 11 | 8 | 4 |
| WaveLib #16 | 48 | 29 | 8 | 11 | 0 |
| EnergyLib #21 | 23 | unknown | unknown | unknown | unknown |

AgriLib's audited theorem receipt is published by #11; the underlying proof file and test were added by #9 and remained byte-identical at #11, which changes no Lean files. This is a useful real negative control against awarding two rounds of proof credit. WaveLib's 48 audit names actually appear in the earlier run; although its combined audit/replay step hit the job time cap, a separate source-equivalent fresh transitive replay passed. EnergyLib's 23 audit names are taken from the actual successful job log, not a regex estimate of all Lean declarations. The existing workflow chooses audit targets, so we cannot claim its list exhausts every declaration. WaveLib #12's verification note at landing says "uncompiled candidate"; without checking a separate source-bound proof log, the fact of merge alone does not establish proof verification. This is not a claim that #12 is currently unverified.

Counts above do not establish exact **new** declarations against a prior environment, prove novelty, or assign individual authorship. For that exact metric, obtain matched base and landed module/environment exports from the same pinned toolchain, compare fully qualified declarations and signatures, classify definitions/theorems/tests/imported donors, and link the independent proof receipts. Do not regex Lean source to estimate exact new definitions. Current inventory-only and receipt-only counts need separate labels.

## Reproduction and next integration

```sh
node --test scripts/activity-metrics-pilot.test.mjs
```

The validator is standalone and network-free. It checks the observed metadata's consistency, strict uniqueness, missing metrics, artifact identity, stale proof fingerprints, and category totals; it does not independently authenticate GitHub responses. Equivalent assertions were executed directly in the V8 tool runtime on the recorded sample; Node's test runner itself is not claimed to have run here.

The lowest-overhead production option is to retain the existing merge-only history as the default and add an opt-in **reported change volume** overlay populated from PR details with a bounded incremental queue and explicit coverage/freshness. Use separate metrics for commit occurrences, added and deleted lines; never turn them into a scientific-value score. A Lean-file-only overlay would require a separate paginated file endpoint (or explicitly named immutable comparison interval); an exact definition/theorem overlay should use actual environment declarations or named proof receipts as a lower bound, not inferred counts. Keep synthetic Bors matches separate until equivalent artifacts are verified. No API collection or site schedule changes are part of this pilot.
