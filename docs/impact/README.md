# Contribution impact (bounded public pilot)

This route is a sourced observation, not a score or exhaustive historical count. It uses three independently authored review-adoption receipts and joins existing LibLib public data files without writing to the ranking. The existing profile refresh continues to supply tracked merge receipts; this route does not add a schedule, token, crawl, or external API request.

## Separate units

- Primary and fork merged PR records: read the existing generated profile. These are tracked-library receipts and do not include all GitHub work. The directory snapshot supplies its repository coverage denominator.
- Review events: union the existing dated review sample with the exact review IDs in the adoption pilot. Deduplicate by immutable review ID; reject conflicting observations.
- Review adoption: one consumer PR key per independently authored follow-up or changed original PR. Its source pin and blob, author account and commit actor, direct acknowledgment, exact review ID/commit, and CI status are separate fields. Count at the source commit's committer timestamp, not the PR opening or merge date. Acknowledgment of a PR body's contents has an observation date, not an invented first-authoring time.
- Consumer merge: only an actual recorded merged consumer PR, never the original reviewed PR. Open or closed-unmerged is distinct. An acknowledged review need not be a proof, nor is source adoption a merge. A commit authored by an automated account is shown separately from the PR author.
- Independent declaration reuse and maintainer integrations: use the existing `reuse/pilot.json` and `profiles/integrations.json` snapshots. No reverse-inferred author, conversion rate, additive composite score, or historical backfill. Time filters apply to dated events; the snapshot cards show the separately scoped source evidence (repository filter only).

For example, the independent Chematic #2674 regression actually checks identical first errors immediately below and at the low-link cut-count switch. Review #2668's original merge is not an adoption landing for #2674. MEL #2018 explicitly formalizes the reviewed missing-cross argument; MEL #1962's author explicitly credits the score-level suggestion and extends it to infinite spaces, with a separate local-author verification report but hosted action required. No source adoption credited from the Tetsuya #1958 thread without an actual Sven-attributed changed source; its publicly posted later coauthorship concerns a different reviewer.

## Update / reproduce

The manually enrolled `adoptions.json` is a dated **positive-evidence sample**, not a live PR tracker. For an additional receipt, inspect actual review and author acknowledgment, exact source/diff and immutable blob, PR author and commit actor, exact UTC review/comment/commit time, current consumer disposition and head-specific CI. Use a stable consumer PR key. Never mark it merged based on the reviewed PR. If first acknowledgment time is unavailable, retain the observation timestamp; do not infer publication date from commit time. Update the observation date on a new source-inspected revision, keep older pins in repository history, and do not treat an uninspected outcome as negative evidence.

`node --test scripts/impact.test.mjs` tests dedup, no attribution or merge inflation, strict pin/date checks, time bins, and independent snapshot counts. Existing Pages browser coverage checks actual entry through profile navigation, mobile widths, filter URL round-trip, missing data. The tracked merge records in the browser test are explicit test fixtures, not public data.
