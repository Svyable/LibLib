# Another 83 tracked Lean projects

On December 30, 2026 the [registry](../registry.json) grew from [120](registry.md) to **203 repositories**. The additional projects span 74 GitHub owner namespaces. Examples include [Seymour’s decomposition theorem](https://github.com/Ivan-Sergeyev/seymour), [statistical learning theory](https://github.com/Robby955/FormalSLT), [tensor networks](https://github.com/LionSR/TNLean), [formal linguistics](https://github.com/linglib-community/linglib) and [Lennard-Jones interactions](https://github.com/ATOMSLab/LeanLJ).

## How projects were selected

We selected mathematics, science, computing and teaching projects from the intersection of the [GitHub Lean survey](github.json) and the [GigaLean inventory](https://github.com/ricfulop/mit-cba-gigalean/blob/main/api/repos.json) observed on December 30 at 01:22:40 UTC. We looked for a Lean 4 toolchain, at least ten formal files in the inventory and a history of closed pull requests. This favors visible projects that use PRs. Projects with direct commits alone can still have substantial formalizations.

Each addition has a distinct numeric repository ID across the entire registry. We checked GitHub metadata and the default branch via Git, excluding forks and private, archived or disabled repositories. The 60 matches in the [Reservoir snapshot](reservoir.json) retain their package identity. The registry uses the Reservoir node ID where GitHub returned a legacy ID encoding the same numeric repository ID.

## Checking the source

Each addition records the commit in `head`. Its `intakeProbe` gives a relative `leanPath`, Git blob ID and a count of matching paths at that commit. Across these 83 trees we counted **737,831 paths**. Large generated developments account for much of that total. Copies can recur within and between repositories. This count measures neither unique proofs nor successful builds.

To reproduce a count, run `git ls-tree -rz <head>` in a clone containing the recorded commit. Count regular files ending in `.lean`, excluding `lakefile.lean` and directories named `.lake`, `build`, `vendor`, `vendored`, `node_modules`, `deps`, `third_party`, `.git`, `packages`, `.cache` or `.elan` case-insensitively. Compare `git rev-parse "<head>:<leanPath>"` with the recorded `blob`. No project code was executed.

## Collection cost and credit

The initial history estimate is **252 pages** for **19,231 closed PRs**. We used the last page of the closed-PR list at one result per page for 46 projects, counting a lone result directly. For the other 37 projects we used the total from GitHub issue search scoped to one repository and filtered to closed pull requests. We excluded incomplete search responses. Each probe records its URL and observation time. Search indexing and later activity can change totals.

The budget calculation sums `1 + floor(closed / 100)` for every project, allowing for an empty final page. It stays within the 260-page allowance for this batch. Closed PRs include rejected proposals. Only the [collector](../../scripts/ingest.mjs) can establish merged events for contributor profiles. Neither source paths nor discovery metadata earn credit.

Run `node --test scripts/registry-next.test.mjs scripts/census-registry.test.mjs` from the repository root for offline identity, metadata and budget checks.
