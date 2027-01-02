# Contribution impact (bounded public pilot)

This route is a sourced observation, not a score or exhaustive historical count. It uses four independently authored review-adoption consumer PR receipts and joins existing LibLib public data files without writing to the ranking. The existing profile refresh continues to supply tracked merge receipts; this route does not add a schedule, token, crawl, or external API request.

## Separate units

- Primary and fork merged PR records: read the existing generated profile. These are tracked-library receipts and do not include all GitHub work. The directory snapshot supplies its repository coverage denominator.
- Review events: union the existing dated review sample with the exact review IDs in the adoption pilot. Deduplicate by immutable review ID; reject conflicting observations.
- Review adoption: one consumer PR key per independently authored follow-up or changed original PR. Its source pin and blob, author account and commit actor, direct acknowledgment, exact review ID/commit, and CI status are separate fields. Count at the source commit's committer timestamp, not the PR opening or merge date. Acknowledgment of a PR body's contents has an observation date, not an invented first-authoring time.
- Consumer merge: only an actual recorded merged consumer PR, never the original reviewed PR. Open or closed-unmerged is distinct. An acknowledged review need not be a proof, nor is source adoption a merge. A commit authored by an automated account is shown separately from the PR author.
- Independent declaration reuse and maintainer integrations: use the existing `reuse/pilot.json` and `profiles/integrations.json` snapshots. Merged-PR and manual-commit integrations are separately counted snapshots; a manually landed source from a closed-unmerged PR never changes either PR-merge series or consumer-adoption counts. No reverse-inferred author, conversion rate, additive composite score, or historical backfill. Time filters apply to dated events; the snapshot cards show the separately scoped source evidence (repository filter only).

For example, the independent Chematic #2674 regression actually checks identical first errors immediately below and at the low-link cut-count switch. Review #2668's original merge is not an adoption landing for #2674. MEL #2018 explicitly formalizes the reviewed missing-cross argument; MEL #1962's author explicitly credits the score-level suggestion and extends it to infinite spaces, with a separate local-author verification report but hosted action required. No source adoption credited from the Tetsuya #1958 thread without an actual Sven-attributed changed source; its publicly posted later coauthorship concerns a different reviewer.

## Two review changes, one consumer: Chematic #2698

On 2027-01-02, the independent consumer [#2698](https://github.com/kent-tokyo/chematic/pull/2698) merged at
[`3e707eeb4515b12be3ca1bda70a37a513916c288`](https://github.com/kent-tokyo/chematic/commit/3e707eeb4515b12be3ca1bda70a37a513916c288)
(11:49:21 UTC). Its exact PR head `9f7263c0b1fe790ca29ff465f5d8c9815cc531dd` passed
[CI](https://github.com/kent-tokyo/chematic/actions/runs/53289097354);
both inspected regression blobs are identical in that merge. Two distinct
review suggestions are present, but **one consumer PR and one merge** are counted:

- [Review #2697, event 6589357787](https://github.com/kent-tokyo/chematic/pull/2697#pullrequestreview-6589357787)
  (09:46:37 UTC; reviewed head `b887cd4fa6287b3b5bfe3075396fddde4b675700`).
  The maintainer [explicitly acknowledged and reported running the regression](https://github.com/kent-tokyo/chematic/pull/2697#issuecomment-8305735359)
  at 11:26:41 UTC on the original thread, linking the consumer #2698.
  The test `each_component_keeps_its_supplied_charge` was absent from the
  reviewed head, and is present in the inspected [consumer source at dc7f0e42](https://github.com/kent-tokyo/chematic/blob/dc7f0e42d139c5bd906ebb26e0418f298198d41b/crates/chematic-chem/tests/gasteiger_inputs_contract.rs#L91-L108)
  (commit timestamp 10:18:24 UTC), exact blob `0988e7a3dc96f71fb3c5d834d91f19a94a25897a`,
  retained in the [consumer merge](https://github.com/kent-tokyo/chematic/blob/3e707eeb4515b12be3ca1bda70a37a513916c288/crates/chematic-chem/tests/gasteiger_inputs_contract.rs#L91-L108).
  The original #2697 merge is not counted as a separate adoption landing.
- [Review #2698, event 6589591854](https://github.com/kent-tokyo/chematic/pull/2698#pullrequestreview-6589591854)
  (10:46:32 UTC; reviewed head `dc7f0e42d139c5bd906ebb26e0418f298198d41b`).
  The maintainer [acknowledged adding the stereo test](https://github.com/kent-tokyo/chematic/pull/2698#issuecomment-8305460857)
  at 11:10:36 UTC. The test was absent from the reviewed head and exists at the
  [consumer head](https://github.com/kent-tokyo/chematic/blob/9f7263c0b1fe790ca29ff465f5d8c9815cc531dd/crates/chematic-mol/tests/ccd_stereo_modes.rs#L226-L246)
  (commit timestamp 11:07:31 UTC), blob `e9aca490451959164a0f454ef4cb18b38b0df8ce`,
  retained in the [merge](https://github.com/kent-tokyo/chematic/blob/3e707eeb4515b12be3ca1bda70a37a513916c288/crates/chematic-mol/tests/ccd_stereo_modes.rs#L226-L246).

The current schema stores one primary review/acknowledgment per consumer PR
and requires its acknowledgment on that consumer's thread. The second stereo
review is therefore the enrolled record; the charge review is preserved here
as supplementary correspondence, not another adoption row or merge count.
PR actor kent-tokyo and commit actor Claude remain distinct. These are
ordinary Rust regression/source observations and hosted CI, not independently
replayed toolkit tests, Lean theorem credit, L4/L5 proof dependencies, or
ranking points.

## Update / reproduce

The manually enrolled `adoptions.json` is a dated **positive-evidence sample**, not a live PR tracker. For an additional receipt, inspect actual review and author acknowledgment, exact source/diff and immutable blob, PR author and commit actor, exact UTC review/comment/commit time, current consumer disposition and head-specific CI. Use a stable consumer PR key. Never mark it merged based on the reviewed PR. If first acknowledgment time is unavailable, retain the observation timestamp; do not infer publication date from commit time. Update the observation date on a new source-inspected revision, keep older pins in repository history, and do not treat an uninspected outcome as negative evidence.

`node --test scripts/impact.test.mjs` tests dedup, no attribution or merge inflation, strict pin/date checks, time bins, and independent snapshot counts. Existing Pages browser coverage checks actual entry through profile navigation, mobile widths, filter URL round-trip, missing data. The tracked merge records in the browser test are explicit test fixtures, not public data.
