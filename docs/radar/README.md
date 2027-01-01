# Release radar: discovery, not proof evidence

The seed was read from public GitHub repository metadata, current default heads and exact file blobs on Jan 1, 2027, before 23:53 UTC. OpenAI/math history blob 46b5d8f947bb508dc80f8b37d37bae998912667f and catalog blob 89355037a3d6f344f8492c1ed63ff59bf2e1099c are separately pinned; the history actually opens with December 31, 2026. The source is pinned at each commit; a history change triggers inspection, not a mathematical claim. The two observed new public Svyable Erdős repos have distinct repository IDs. Their work is not an original problem closure and adds no score or rank.

## Reproduce locally

- `node --test scripts/release-radar.test.mjs`
- `node --check scripts/release-radar.mjs`
- With a GitHub token scoped to public read, run `GITHUB_TOKEN=... node scripts/release-radar.mjs --prior docs/radar/snapshot.json --out /tmp/radar-next.json`. The script refuses to overwrite the output or modify a ref. Do not put tokens into files.
- The page fetches a separately published public data branch if one exists. Otherwise it displays the dated local fallback; no live data is fabricated.

## Planned deployment, not enabled yet

Dedicated GitHub Actions workflow on main, independent of the hourly full Pages workflow. Cron `7,22,37,52 * * * *`, concurrency group `liblib-release-radar`, no automatic proof builds/crawls. A scheduled run is best effort; GitHub may delay or skip it. External push webhooks are not assumed. Own-repository events may supplement polling if explicitly wired.

1. Check out current trusted main only, read the last radar state from a distinct `radar-observations` data branch; exact workflow source and observed data head are separate.
2. Use read-only authenticated REST GitHub requests: 35 maximum per poll, conditional ETags, metadata before any source access, public owner inventory capped at three 100-repo pages. A first complete traversal sets the initial baseline, not a batch of newly created repositories; subsequent newly observed stable IDs are discovery leads. Two new Erdős IDs per poll may receive a one-time exact source pin; others remain metadata-only until promoted to the watch list. Dynamic discovery pins are not silently treated as continuing live watches.
3. Compare exact Git object IDs. Head and publisher history/catalog pairs and other manifest revisions deduplicate independently by repository ID and revision; unchanged fork heads and old observations do not produce new mathematical credit. On partial pagination or rate limit retain earlier public inventory as historical; mark the failure and do not infer absence. A completed traversal is still not an atomic snapshot of changing pages.
4. A separate publisher job (contents:write only for its own public data branch, no source execution, native token never in browser data) can update only `docs/radar/live.json` and append immutable revision event receipts under `docs/radar/observations/`. Verify expected old branch head and allowed changed paths before nonforce publication; retries re-read latest and never overwrite existing event files. Publish when observations changed, error state changed, or heartbeat exceeds 30 minutes. Existing Git commit history records each snapshot revision. Do not trigger Pages for these data-only pushes.
5. The static page fetches public raw GitHub blob content with a timeout; it falls back to the seed on failure or older data. A 45-minute threshold clearly labels stale rows. Browser never uses a GitHub credential. Native Pages deployment of this static desk is independent of data polling.

Primary API contracts: [Conditional REST requests](https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api#use-conditional-requests-if-appropriate), [public owner repositories](https://docs.github.com/en/rest/repos/repos#list-repositories-for-a-user), [Git references](https://docs.github.com/en/rest/git/refs#get-a-reference), [repository contents](https://docs.github.com/en/rest/repos/contents#get-repository-content). No arbitrary caller repository URLs, no repository code execution, no theorem extraction, and no changes to existing registry/ranking inputs.

## Real missed-drop regression

[PR #12](https://github.com/openai/math/pull/12) landed 2026-12-31, reported 94,055 changed files; no GitHub Release was listed. The default-branch compare supplied only 300 paths. The guide README was absent from that compare but readable at the new immutable source head. The [fixture](missed-drop.json) records these source observations and the test uses the old/new actual history/catalog blobs to require exactly one publisher-manifest event, followed by no duplicate on replay. This is not a complete changed-file inventory. The guide is a manually pinned child inspection lead, not something the prototype claims it automatically extracted. Future publisher-specific parsing or subtree reconciliation must preserve partial status and exact source pins.
