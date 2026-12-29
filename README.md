# LibLib

**The library of libraries.** A public, federated index for the Lean ecosystem, including transparent library- and author-level rankings of actual merged GitHub pull requests.

[Explore the galaxy](https://svyable.github.io/LibLib/) · [Public contributor tasks](https://svyable.github.io/LibLib/contribute.html) · [Contributing](CONTRIBUTING.md) · [Registry](docs/registry.json) · [LibLicense](LIBLICENSE.md) · [Snowball](https://github.com/Svyable/snowball) · [Lightcone](https://github.com/Svyable/lightcone)

## First mission: 50/100

The first registry covered 50 distinct public repositories. At the December 29, 2026 contributor-guide snapshot, the directory has 59 tracked repositories plus 500 discovery-only listings; the next 41 staged candidates are not yet tracked. At 50, audit pagination, coverage, duplicates, author identity, UI performance and ranking conservation before expanding to 100 and then hundreds. Each repository is pinned to an observed public revision. Registry membership is not endorsement, collaboration, project ownership or a claim of proof.

The existing repositories remain independent. LibLib stores public PR metadata only, deduplicating by repository and PR number. GitHub author IDs join renamed accounts where available. All base branches are included, and a merged PR counts once irrespective of commit count. Raw activity ranking is not a claim of scientific quality, proof validity, contribution credit beyond PR authorship, or maintainer status. Deleted authors are included in repository totals but not ranked as a person. For a proof, require an exact statement, source revision, toolchain/dependencies, independent kernel replay, standard-only axiom audit, and exact-head CI. A formal receipt model is a separate work stream.

## Data and reproducibility

- `docs/registry.json`: curated seed plus Lean toolchain-verified repository expansion. Manifest links distinguish direct vs inherited package entries and store consumed revisions, not inferred theorem-level dependencies.
- `scripts/ingest.mjs`: public closed-PR pagination, includes merged only. First crawl or resumed history uses creation order; subsequent refreshes use an overlapping update watermark. Bounded concurrency/rate/time budgets and explicit partial or unavailable coverage. Complete denotes a finished API traversal, not immutable real-time completeness; late changes can appear in the next refresh.
- Deployed `receipts.json`: all observed receipts with canonical source URLs, per-repository coverage and timestamps.
- Deployed `leaderboard.json`: compact rollups, derived from the same receipts. No extra service, no credential exposed, no source-history rewrites.
- `node --test scripts/ingest.test.mjs docs/tests/evidence.cjs` verifies dedup, history continuation, rate/error coverage, stable author identity and ranking conservation.

## Audit: native merge flags alone undercount Mathlib

The first 50-repository run completed 49 native API traversals. Mathlib reported only 372 native merges despite 442 closed-PR pages. [PR #47938](https://github.com/leanprover-community/mathlib4/pull/47938) is actually closed with `merged_at=null`, but [mathlib-bors confirmed the merge](https://github.com/leanprover-community/mathlib4/pull/47938#issuecomment-8155250501) and [canonical commit 8925ce55](https://github.com/leanprover-community/mathlib4/commit/8925ce551b37bcbbcbae8d83fd7e2cbf1fed6f5f) is on master. A native-only count therefore underreports Bors landings. The new opt-in Mathlib adapter captures first-parent canonical history without a worktree, requires a matching PR suffix, title and close/commit time, and deduplicates native versus history-matched records. Title markers alone never count. Unmatched cases are partial and require review. This is a conservative reconciliation proxy, not proof that any arbitrary commit mentioning a number is a PR merge. See [the audit](MERGE-AUDIT.md).

The public Pages artifact is refreshed on main changes, manual dispatch and an hourly scheduled run. Never confuse an unavailable feed with zero contributions; audit exact records before making claims. Respect all source licenses and contribution rules.

## 500 discoveries in one contribution

A separate **500-repository discovery cohort** is extracted from [Reservoir's exact index revision](https://github.com/leanprover/reservoir-index/tree/393f50de41fe5562a3c5b6bfab4d05c781e0c0cd). The reviewed batch has 500 distinct new GitHub source repositories, 333 source owners, 521 pinned metadata records examined, and 21 excluded due to existing or duplicate identities. 218 package paths differ from their source repository slug: the importer uses source identity, never guesses from the package path. The data, offline importer and synthetic invalid/duplicate controls are linked in [the cohort](docs/recon/reservoir-cohort-500.json). The original batch expanded discoverability from 50 tracked entries to 550 catalog/discovery entries. Tracking does not establish completed crawl coverage. It does NOT add 500 live-crawled libraries or claim full source build coverage. Active ranking remains restricted to the tracked registry while cohorts graduate through staged crawl and verification. User, merge and library counts are separate.

The browser catalog is paginated and searchable, graph rendering bounded to 50 tracked/selected nodes, and the author leaderboard paginated. Reservoir remains the package/build authority; LibLib links the data and adds contribution observations. Additional sources across proof assistants/Unicode/scientific computing will be scoped before 1,000, not copied indiscriminately.

## Fork lineage and contributor scope

LibLib tracks public primary repositories and explicitly selected forks as separate roles. A fork PR is not an upstream acceptance; inherited commits are not local PRs. Each native merge receipt has the actual baseRef when supplied; fork default-branch landings, other branch integrations and missing historical base fields are separate. User counts operate over the selected scope and apply GitHub author identity, not merger or reviewer. A proof can have local and upstream events; never infer unique research artifacts by adding those counts.

The [initial verified public fork snapshot](docs/recon/fork-tracks.json) covered six Svyable forks: 109 native PRs merged to their current default branches, 38 to other local branches, 665 open, 43 native upstream merges in those6 corresponding upstream repositories. These are date-specific GitHub counts, not proof or quality metrics. Physlib alone contains39 default-branch merges and326 open PRs; zero native upstream merges by the same account. Discovery candidates remain separate from tracked histories. Fork entries link their verified parent repository metadata and do not create an inferred dependency bond. Older receipts without a recorded base remain unknown rather than silently default. A seventh active parent, Formal Quantum Computation, was added for lineage continuity.

## Contribute without Lean

The [public backlog](https://svyable.github.io/LibLib/contribute.html) has 20 bounded directory, coverage, identity, accessibility and evidence tasks (including two reserved items). Start with the [contribution guide](CONTRIBUTING.md), check existing work, and bring one clear correction with source and a falsifier. LibLib is infrastructure; it has no theorem-molecule quota. The [Lightcone research cohort](https://svyable.github.io/lightcone/elements/cohort/) and [Field Desk](https://svyable.github.io/lightcone/libs/field/) organize separate scientific work and usable browser instruments.
