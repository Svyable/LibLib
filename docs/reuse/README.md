# Source-observed reuse: bounded pilot

This is a separate evidence type from merge, popularity, registration, or proof-check counts. It does not modify the formal cross-repository receipt invariant or any score.

## Observed relationships

Two open MathEconLib clients authored by GitHub account 1121490 (`bocowgill`) explicitly invoke six declarations from four provider PRs authored by account 129682319 (`Svyable`). Both clients have successful CI at their pinned heads; neither client had merged at observation. One client has an additional independently reported fresh kernel replay.

* [#1920](https://github.com/matheconlib/matheconlib/pull/1920): three comparative-statics declarations, in one private theorem of a worked example. The client uses #1359 at a51b5634, not the later doc-only head da4f67c2, and #1370 at 86c96a60. The exact provider theorem blocks and resolved declaration blocks in its combined stack are equal as source text. The three invocation lines are separately pinned.
* [#1451](https://github.com/matheconlib/matheconlib/pull/1451): three stationary-energy/reward-variance declarations from #1130 and #1315 in an anonymous regression example; both providers had merged at observation. The actual invoked theorem blocks equal the pinned provider source text. The regression's green CI is recorded; no independent replay is claimed for this client here.

`pilot.json` records observed PR roles and states, explicit GitHub numeric account IDs, pinned source revisions, blob SHAs, source line links and separate CI/review receipts. `model.mjs` validates the shape and counts distinct (provider PR, fully qualified declaration, client PR) triples. It intentionally deduplicates repeated invocations of one declaration in one client PR and identical repeated observations. Conflicting duplicates are rejected rather than silently counted or overwritten.

Do not infer mathematical priority from PR authorship. Independent here means distinct observed PR author accounts, not independent funding, human authorship, or peer-review endorsement. This is not a general declaration-graph extraction or proof-authenticity checker. Status is an observation, not a continuously refreshed current state. No claim of complete coverage.

Excluded controls: #1704 is a merged collaborative result with a proposed, not observed, follow-up transport client. #1748 is a credited coauthored extension, not a counted invocation in this pilot. LibLib #4 proves a distinct cross-repository same-author reuse invariant; that is not independent-author adoption.

Run the dependency-free model tests with `node docs/reuse/model.test.mjs`. A browser-facing relationship view can consume the same model without modifying the leaderboard. Keep source-observed draft reuse distinct from landed client reuse and avoid combining heterogeneous units into a score.
