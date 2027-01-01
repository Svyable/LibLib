# Checking Tau Ceti queue landings

A closed pull request can reach the default branch through a queue while GitHub still reports no native merge. LibLib gives priority to the GitHub native record and keeps one receipt per repository and PR number.

The [Git reader](../../scripts/tau-history.mjs) traverses the complete first-parent history of TauCetiProject/TauCeti on main without checking out or running project code. Among numbered subjects, the PR suffix must be unique. The commit must have exactly one parent and change its tree. The final two trailers must identify this project's exact Source-PR and the full Accepted-Head revision. Duplicate trailer lines and ambiguous accepted revisions are rejected.

The [collector](../../scripts/ingest.mjs) then requires a closed, marked PR on main, an identical title after stripping the marker, the exact accepted GitHub head, a numeric author account and a closing time within seven days of the commit. Both timestamps must be within the snapshot. The PR author gets the event. Neither the Git committer nor a title marker alone supplies authorship. This measures repository activity. Accounts can represent automation or teams.

For example, compare [PR 75866](https://github.com/TauCetiProject/TauCeti/pull/75866), [the canonical commit](https://github.com/TauCetiProject/TauCeti/commit/80b09c9cd36f75e3c29177097b659746c14dc22f) and [the queue message](https://github.com/TauCetiProject/TauCeti/pull/75866#issuecomment-8226991622). The queue message corroborates this example. Messages are not a matching criterion.

## Auditing each refresh

The [receipt stream](https://svyable.github.io/LibLib/receipts.json) records the PR URL, head, closure time, canonical commit and landing date for each tauceti-queue receipt. The [coverage snapshot](https://svyable.github.io/LibLib/leaderboard.json) includes queueHead, queueMatched, queueScan and the remaining unresolvedExternalIds. Partial coverage stays visible. Replaying the latest canonical history checks earlier receipts and withholds matches whose revision disappears or becomes ambiguous. If the history cannot be loaded, earlier verified observations remain and coverage stays partial.

The regular REST pass checks recent updates. A separate [bounded history pass](../../scripts/tau-backfill.mjs) looks up candidates from earlier unresolved numbers, in descending batches of up to 80, using only public GitHub pull request metadata. A time or rate limit pauses the pass. An incomplete response leaves the batch pending. Previously unmatched candidates are revisited after the retry interval. Old unmarked PRs, missing identities, nonmatching titles and ambiguous histories can remain outside the sample.

Run the following from the repository root to test the matching, failed lookups, restart behavior, duplicate protection, native precedence and rank sensitivity.

```sh
node --test scripts/tau-history.test.mjs scripts/tau-backfill.test.mjs scripts/profile-breakdown.test.mjs
```
