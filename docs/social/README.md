# Public social-signal observatory

Social signals are a separate point-in-time public metadata layer. Stars and forks refer to **repositories**, followers and following to **GitHub accounts**. An account does not have a native "stars received" counter. Nothing in this layer affects merge rankings, proof credibility, scientific value, contributor credit, or authorship.

## Checked first day

The seed at `observations/2026-12-29.json` records 24 of the 59 tracked repositories (including six explicitly tracked forks) and 11 stable numeric actor IDs. GitHub public REST endpoints returned 35 observations between 04:38:26 and 04:40:23 UTC. The 35 unsampled tracked repos are marked not-sampled; no synthetic histories or zeroes are assigned. This is a bounded initial sample, not a census. The source registry revision is `307f22ee2ccb28526522be76e2e6ee41c1814d3a`; exact leaderboard snapshot time 2026-12-29T04:27:40.754Z, history stamp 7232f8b981cc2cd76771d635a497dd1c6ab4504d51e2246e42588a0fa1f9e573. Seed bytes SHA-256: `105a267d5a290c190bf7c6f45b21854efb4569c5c5a9b355fbe67549e34c4e74`.

The starter actor cohort comes from that snapshot's primary merged PR activity, with tracked-library breadth as a tie-break and Svyable included. Account identities were checked against returned numeric IDs; API type User is not proof of human authorship. Breadth means distinct tracked repositories **including** separate fork records. It is not an independent-adoption count. Preserve primary/fork evidence separately. No star/follower popularity leaderboard changes are made here.

## Daily generation and durable storage contract

`node --test scripts/social-observations.test.mjs` runs offline tests only.

`node scripts/social-observations.mjs docs/registry.json leaderboard.json <exact-registry-commit> <day-directory> <out-directory>` validates and preserves the prior day files, records at most one new UTC day, and generates `signals.json` plus the new exact date-named file. Already-recorded days produce zero API calls. Default daily collection covers the tracked registry and up to 50 stable numeric actor IDs (top primary merged counts, breadth tie-break, Svyable if present), cap 120 requests with three workers and two-minute admission budget. The collector validates identity, counts and source links; transient errors, unavailable identities and skipped requests never become zero counters.

`node scripts/social-observations.mjs --assemble <day-directory> <out-directory>` creates the combined history offline, without any network request. A missing or modified checked seed fails closed. No pre-observation history is reconstructed from current stargazers (which would omit people who unstarred).

Deployment integration:

1. The dedicated **social-observations data branch** is seeded at commit `7aaca58968e98fe310d51904ce9b19f7fa62f5f9` with the exact checked day bytes under `docs/social/observations/`. No generated commits to main, no forced pushes, no branch rewriting. All future commits on this branch must add one new unique UTC-day file; old files stay byte-identical. Retain branch history indefinitely. A data-branch failure must not silently reset the history.
2. A tiny main-only persistence job in the existing Pages workflow runs at 00:47 UTC; the heavy build/deploy skips this event and keeps its existing hourly cadence. The persistence job checks the exact day filename first; only when absent, it reads the newest published leaderboard, exact current registry revision and existing data branch into a temporary checkout, runs the collector, and appends the one new day using a non-force fast-forward push. GitHub concurrency and an explicit branch-head check reject conflicting writes; a failure is reported, not retried destructively. No extra source build or proof-check job. Grant `contents:write` only to this narrow persistence job, never PR tests or Pages deploy. Use the standard scoped workflow token only for direct REST calls; do not publish it or include it in data.
3. The existing read-only Pages job assembles `_site/social/signals.json` from the data branch via `--assemble`. Publish only validated history; on unavailable data branch/seed, fail closed rather than overwrite prior evidence. An ordinary scheduled run can publish the new day on the next hourly deployment. Initial one-point histories are shown as points, never a trend forecast. Calendar gaps are null.
4. Existing merge and proof charts remain independent. For a repo chart join by verified canonical numeric repository ID; keep primary/fork distinct. For account chart join by stable numeric account ID. Display metrics in separate units/colors, show observation timestamp when appropriate, and expose missing status. No mixed additive score.

Public REST sources: https://docs.github.com/en/rest/repos/repos#get-a-repository and https://docs.github.com/en/rest/users/users#get-a-user . Data schema is straightforward: day-level source stamp, cohort policy, and individually timestamped rows with a stable key, source endpoint, canonical GitHub ID and explicit status. No name/email/bio/location collected. Daily values may fall, and the changing bounded actor cohort is visible.
