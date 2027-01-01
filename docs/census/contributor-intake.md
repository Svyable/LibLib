# Contributor-first registry intake: 19 more independent Lean repositories

**Observed:** December 30, 2026. This is a bounded intake audit, not a new leaderboard, complete crawl, or claim that the selected work is original to its repositories.

The previous 203-repository registry and published [profile index](https://svyable.github.io/LibLib/profiles/index.json) recorded 26,817 numeric GitHub accounts, 2,756 with positive primary PR counts, and 200 complete tracked histories at 19:55:01 UTC. The exact downloaded profile-index SHA-256 is `5f8f3d4f2ea476c3e4e219d31d5ae9404cd822ec913186ac9ab69c93d213874b`. The full index is mutable and is not duplicated here. [The receipt](contributor-intake.json) preserves the baseline membership comparison for the selected sample IDs, source response hashes, exact PR URLs and observations.

| Bounded sample result | Count |
|---|---:|
| Public project candidates queried (one closed-PR page each) | 35 |
| Projects accepted after native-source and live identity checks | 19 |
| Owner namespaces | 17 |
| Eligible native merged-PR receipts in accepted sample pages | 514 |
| Distinct eligible sampled author IDs | 89 |
| Distinct sampled IDs not in the baseline profile index | 48 |
| Distinct sampled IDs without a baseline positive primary-PR observation | 49 |
| Matched Reservoir packages | 14 |
| Conservative initial history page estimate | 115 / 260 |

## Selection and scope

Discovery started from the exact [GitHub survey](https://github.com/Svyable/LibLib/blob/2d316b57e67c043983b782d53ec29fa656fd24a6/docs/census/github.json) and [GigaLean inventory](https://github.com/ricfulop/mit-cba-gigalean/blob/7a4e5803bf57233085ef7bb4c51a915f4a8248d1/api/repos.json). We manually shortlisted 35 promising non-Svyable projects spanning formal verification, programming languages, automated reasoning, Lean tooling, education and mathematics; the discovery inventory's formal-file counts are not local theorem or distinct-proof counts.

For each candidate, one public REST page of up to 50 closed PRs sorted by most recently updated was read. Only PRs with an actual `merged_at`, matching base-repository numeric ID, positive numeric `User` account ID, and eligible login were retained. Closed-unmerged PRs, GitHub Bot accounts, system placeholders and Svyable were not counted. A GitHub `User` record cannot prove that its controller is human. We selected projects with at least two distinct eligible merged-author IDs and at least one ID absent from the prior primary-author population. This favors repositories using PRs and recent observed collaborative activity. It is not an exhaustive or randomized census.

The 19 accepted repositories were independently checked against current public GitHub metadata: exact canonical repo/owner IDs, not private, forked, archived or disabled; the default branch's observed exact commit, root Lean 4 toolchain and one nonempty, non-vendored Lean source path/blob are pinned. No project code was run. This proves the presence of a Lean source file and a toolchain declaration, not that all PRs change Lean or that any project builds.

## Budget and accounting

Where the closed-page response included a last page at 50 results/page, `closedUpperBound = 50 × lastPage50`; otherwise the page was the entire observed closed response. Sum `1 + floor(closedUpperBound / 100)` to reserve the native collector's 100-row initial history pages, including a possible final empty page. The 115-page estimate is conservative for the observed responses; future activity can increase costs. There is no new crawler or changed schedule.

**No score was added by this receipt.** The registry will expand from 203 to 222 only if the PR lands. Current native collection still determines actual coverage and contributor rankings. The 48/49 comparisons are distinct IDs in the bounded selected samples against the dated baseline, not new live ranked accounts or a guarantee of a rank shift. The same account can appear in several repositories; IDs are deduplicated.

## Reproduce

The receipt records the public REST sample URL for each project, API response digest and exact merge/head/source evidence. Compare a separately retained baseline with the SHA-256 above. API pages and profile indexes change over time. The validator checks identity, consistency of the sampled membership ledger, exact source pins, exclusion arithmetic, distinct IDs and page estimates; it does not turn historical observations into independently re-fetched live evidence.

```sh
node --test scripts/contributor-intake.test.mjs scripts/census-registry.test.mjs scripts/registry-next.test.mjs
```
