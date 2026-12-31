# Lean source coverage

[Compare rankings](https://svyable.github.io/LibLib/census/?id=129682319) · [Raw source examples](https://svyable.github.io/LibLib/census/?filter=raw#results) · [Public inventory](https://svyable.github.io/LibLib/census/index.json)

LibLib counts **repository names, accounts, PRs and Git file contents separately**. A repository can appear in multiple sources. The explorer groups names case-insensitively and rejects known numeric identity conflicts. Moves, aliases, mirrors, generated repositories and forks can still appear under multiple names. Names are discovery leads. Some revisions or files may no longer be available.

## What goes into a rank

The [tracked sample](registry.md) expanded from 64 to 120 repositories on December 30, 2026. The live inventory reports which histories are complete and how many external merge markers remain unresolved. Inspect [individual PRs](https://svyable.github.io/LibLib/receipts.json) to check accepted events. The [profiles](../profiles/README.md) use the same evidence for all accounts. Ties share a place within each positive-count population.

| Comparison | Included primary PRs | Interpretation limit |
|---|---|---|
| Primary | Every recorded primary merge across branches | Includes work in personal repositories and documentation |
| Default branch | Registered default branch matches the observed base | Branch names can change |
| Outside namespace | Current sampled login differs from repository owner | Organizations and a contributor may be affiliated |
| Multi-author | At least two eligible authors with recorded primary merges in that repository | A second author can change earlier counts. Review is unverified |

[World](../credit/WORLD.md) also samples GitHub contributors, including accounts with no recorded primary PR. The original sample retains its three-page cap. Each additional tracked primary project contributes up to one page of 100 rows per daily refresh. GitHub can cache or omit accounts and include non-Lean activity. A mid-day extension keeps earlier sample dates. The explorer uses each group's date when available. Numeric account IDs deduplicate the sample. We do not add contributor, owner and PR author counts together.

## How to inspect the sources

- The explorer takes one eligible Lean path per project when available from the same [GigaLean repository snapshot](https://github.com/ricfulop/mit-cba-gigalean/blob/main/api/repos.json) as the [file finder](../finder/). The published inventory records the revision. [MIT license](../recon/gigalean-cohort-LICENSE.md). The separately pinned Lean Search catalog has its own observation date and scope.
- [Reservoir](reservoir.md) supplies 1,030 package sources and 281 additional historical direct dependency leads. These can include projects with no PR activity. A listed dependency alone does not establish use in a particular proof.
- The [GitHub sample](github.json) includes 4,987 public repositories, 2,478 distinct user owners and 553 organization owners on December 30. The query was `language:Lean fork:false archived:false created:SPAN`, ordered by descending stars. The first seven 100-result pages each cover projects created before 2025 and during 2025. Three pages per month cover 2026. This favors visible projects and omits many mixed-language ones. Results can move between pages. We filtered archived, disabled, private and fork rows and deduplicated by repository ID. Owner status earns no contributor credit.
- Each GitHub page records the creation interval, page, response date, changing search total and SHA-256 of the raw response. Rows record repository ID, name, owner ID, organization flag and zero-based page index. The digests support comparisons with independently saved responses. Live searches will differ.
- The [direct Git sample](trees.json) covers 30 projects selected by stars from page one of the 14 creation intervals outside the pinned Lean Search names. The Git script lists regular, tracked `.lean` files at exact commits. It excludes Lake configuration and common vendor, dependency and build directories. Rows record name, commit, path count, up to four example path and blob pairs, number of distinct blobs, and number of those blobs exclusive to this tree in the comparison.

- The [historical Lean 3 registry receipt](legacy.json) preserves 20 project names from the Lean community's pinned [legacy package list](https://github.com/leanprover-contrib/leanprover-contrib/blob/549f3b941f4652d005fc0145477199574902f62f/projects/projects.yml). This adds the previously missing `gebner/super2` as discovery only, with observed public GitHub ID 225600688, exact Lean 3.34.0 package descriptor and 27 pinned Lean file paths. Current build, authorship and license are unknown; the other 19 names are only historical listing observations. The same repository may also have newer Lean 4 evidence. This does not change the 30-tree comparison, history tracking or contributor ranks. [Explore the legacy source](https://svyable.github.io/LibLib/census/?filter=legacy#results).

The 30 trees contain **962,890 paths and 244,604 distinct blob IDs**. Of the distinct blobs, 184,640 occur in multiple trees. The 718,286 additional path occurrences include repetitions within a tree. Four trees have zero exclusive blobs in this sample. Matching content does not identify the original author or establish copying direction. Tiny edits can produce new IDs. These counts establish neither compilation nor a number of distinct theorems.

## Tau Ceti

The [live queue reconciliation](queue.md) checks the actual closed pull request against the canonical commit and its accepted revision. The earlier audit below remains a fixed structural snapshot.

The [dated audit](tau.json) preserves the 54,302 unresolved PR numbers from LibLib's December 30, 17:41 UTC leaderboard as inclusive ranges and records the full leaderboard's SHA-256. Across 89,184 first-parent commits at [addc90d](https://github.com/TauCetiProject/TauCeti/commit/addc90d241877d5c6b91cbe09b4d502bc85bd91c), 43,163 of those numbers occurred as unique final `(#number)` subject suffixes on single-parent commits whose tree differed from the parent's. Of those, 40,267 also had a single matching Source-PR line and one Accepted-Head line containing 40 lowercase hex digits. These are structural matches only. The check does not authenticate the landing bot, compare the accepted head with a PR revision, or establish who authored it. **Zero new rank credits** come from this audit. Live unresolved counts change independently.

## Reproduce

Run from the repository root. The first command checks local fixtures. The second generator reuses saved GitHub search pages when present and otherwise collects a new sample. The Git scripts inspect objects without checking out or running third-party projects.

```sh
node --test scripts/finder.test.mjs scripts/profiles.test.mjs scripts/world.test.mjs
python3 scripts/census-github.py /tmp/lean-search-cache > /tmp/github.json
python3 scripts/census-trees.py /tmp/lean-trees docs/census/trees.json > /tmp/trees.json
cmp /tmp/trees.json docs/census/trees.json
git clone --filter=tree:0 --no-checkout --single-branch --no-tags https://github.com/TauCetiProject/TauCeti.git /tmp/tauceti
python3 scripts/census-tau.py /tmp/tauceti docs/census/tau.json > /tmp/tau.json
cmp /tmp/tau.json docs/census/tau.json
```

The Pages build joins these discovery sources with the currently published contributor and PR evidence in [census.mjs](../../scripts/census.mjs). Only GigaLean, World, profile and merge data refresh through the existing scheduled build. GitHub search, Reservoir, Git trees and the Tau Ceti audit remain dated snapshots until refreshed explicitly.
