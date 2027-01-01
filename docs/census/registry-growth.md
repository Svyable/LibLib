# Broadening tracked Lean projects

This expansion follows the [contributor intake](contributor-intake.md) and [GigaLean intake](giga-intake.md). The [tracked registry](../registry.json) now includes 265 repositories. The 40 new projects span 32 owner namespaces and 28 subject labels. Each includes evidence of a Lean source file at a recorded commit, a Lean 4 toolchain declaration and at least one merged GitHub pull request by an eligible account.

## How we selected projects

We used the [GigaLean inventory](https://github.com/ricfulop/mit-cba-gigalean/blob/7a4e5803bf57233085ef7bb4c51a915f4a8248d1/api/repos.json), the [LibLib search snapshot](../search/catalog.json), [GitHub coverage](github.json) and [Reservoir metadata](reservoir.json). A shortlist of projects with Lean files favored signs of collaborative activity, including recent pull request references and author diversity in Git logs. We also included smaller projects for subject variety. This is a selected sample. Git commit subjects and author names were never used for contributor attribution.

Each registry entry stores the exact public GitHub API URL and response digest under `growthProbe`. A single page of up to 20 recently updated closed pull requests supplies public base-repository metadata, including numeric repository identity and the fork, archived and disabled flags. We matched the default branch to the Git checkout and checked the tree for a nonempty source blob outside common dependency and build directories. Only metadata and source paths are recorded. A pinned source demonstrates presence, without establishing successful compilation or proof validity. The GitHub survey covers 34 of the 40 additions and Reservoir covers 23. All added projects already have Lean Search records.

## What the samples establish

For each distinct GitHub User ID per repository we retain one sampled merged PR, including the author's numeric ID, PR number, merge timestamp, head commit, merge commit and matching base-repository ID. Its public URL is `https://github.com/<owner>/<repository>/pull/<number>`. We exclude unmerged rows, bot types, placeholders and the index owner's account in this sample. One User ID need not represent one human. The collector separately applies the normal ranking rules to the full observed history.

Of these projects, 34 have multiple eligible sampled authors. Across 128 project–author observations, 114 distinct IDs occur. Against the published [profile index](https://svyable.github.io/LibLib/profiles/index.json) observed at 2026-12-30T20:36:53.922Z (SHA-256 `87b59bef2044239c8eeef28e4140e412c8d1856552fa3aa2c05f82d43b2d954e`, 27011 accounts and 2891 with positive primary PR counts), 49 had no profile and 54 lacked a positive primary observation. The sampled flags are historical observations and the published index can change. Missing accounts or activity outside the selected projects remain possible.

The cold collection estimate is 179 pages. Where GitHub returns a last page, the upper bound for closed PRs is 20 times that page number. Otherwise we use the number returned. We reserve one plus the floor of that bound divided by 100 for each initial traversal. The budget estimate can change with GitHub activity. The samples create no merge credits. The normal collector establishes observed primary and fork counts for the full registry.

Run `node --test scripts/registry-growth.test.mjs` to check identities, evidence consistency, sample membership, uniqueness and budget offline. The tests do not refetch mutable API pages.
