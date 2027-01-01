# Public submissions outside the account namespace

The [daily sample](https://svyable.github.io/LibLib/profiles/submissions.json) follows GitHub account **129682319** across public repositories outside the Svyable owner namespace. It uses two independent GitHub searches, one for [pull requests](https://github.com/search?q=is%3Apublic+is%3Apr+author%3ASvyable+-user%3ASvyable&type=pullrequests) and one for [issues](https://github.com/search?q=is%3Apublic+is%3Aissue+author%3ASvyable+-user%3ASvyable&type=issues). Projects may use any language and may be absent from LibLib's tracked history. A different owner name does not establish independence or upstream acceptance.

## Counts and status

Each entry requires the observed GitHub user ID and login, a repository name matching its exact public link, a positive work number, a creation date and a recognized state. Pull request links must also match the corresponding GitHub API resource. A case-insensitive repository name and number can appear at most once across both lists. The export excludes titles, bodies and comments.

| State | GitHub observation |
| --- | --- |
| Draft | Open PR with the draft flag set |
| Open | Open issue or open PR without a positive draft flag |
| Merged | Closed PR with a valid merge timestamp in the search result |
| Closed | Closed issue or closed PR with an explicit null merge timestamp |
| Closed-unknown | Closed PR without a reported merge field |

A null timestamp can occur with an external landing process. A closed issue does not imply resolution. The separate merge board can independently recognize canonical-history matches. The same PR can occur in both sources. This sample adds no rank or credit points.

## Coverage and freshness

Both queries sort by creation time ascending, reading up to ten pages of 100 results per type. If the 1,000-result search limit is reached, later items may be missing. The export displays the captured rows newest first. A complete traversal requires stable reported totals, no incomplete responses, no invalid or duplicate records, and matching observed counts. GitHub search can lag or omit records even after a complete traversal. A null reported total means that source was unavailable.

The collector reuses a validated Pages snapshot already attempted on the current UTC date. Otherwise it refreshes the two lists sequentially. Any failure marks the result partial. If an older complete or larger sample is available, the fallback keeps the two lists together with their original observation timestamp and a stale flag. The last attempt has a separate timestamp. Without a fallback the export retains available observations and explicit errors. The build can continue when this optional data source is unavailable.

Run `node --test scripts/profile-submissions.test.mjs` for the offline identity, status, pagination, cache and failure checks. Pages calls `refreshSubmissions(site, mode)` during the profile build. The static JSON is a generated artifact.

## Recovery for incomplete public search results

The first hosted PR check accepted 532 PRs but no issue rows. An independent public search returned 416 eligible issues. The collector makes the issue query without an installation token and spaces public search pages by at least 6.2 seconds. It retains the same strict account and link checks. A missing issue sample is displayed as unavailable.

The [verified December 30 baseline](../../scripts/profile-submissions-baseline.json) contains 532 PRs and 416 issues at 18:36 UTC. It can supply a complete starting snapshot when no usable release exists. A partial response lacking either category triggers a retry, with the complete dated fallback marked stale on failure. A successful refresh replaces both lists together. The baseline stores the same limited public metadata as the live export.
