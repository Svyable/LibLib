# Library finder

[Open search](https://svyable.github.io/LibLib/finder/) · [Svyable](https://svyable.github.io/LibLib/finder/?q=Svyable%2F) · [Proof Atlas](https://svyable.github.io/LibLib/finder/?repo=Svyable%2F500)

This catalogue joins [GigaLean](https://github.com/ricfulop/mit-cba-gigalean) to LibLib using case-insensitive GitHub repository names. The build uses the same upstream Git revision as the contributor profiles and publishes its pin, timestamps and coverage in index.json. GigaLean metadata is distributed under the [upstream MIT license](../recon/gigalean-cohort-LICENSE.md). Individual repositories retain their own licenses.

## Choose a question

- Which projects cover a subject? Search names, descriptions, toolchains and domains using space-separated keywords. Exact field filters and sorting are available. PR author count is the default order. No featured project receives a ranking bonus.
- Who contributed? Expand a project's author list to see profiles and merged PR counts from eligible numeric accounts in the LibLib sample. Forks are labeled. The latest PR is selected by UTC day. Records can be missing and repository renames may split results. These totals are independent of indexed file counts.
- Where is the file? Search the featured path snapshots or open another indexed project and request its compressed paths from the pinned GigaLean source. The browser worker streams one shard at a time and displays the first 100 matches, with a total. Failed reads are explicitly unavailable. A path match does not establish a declaration or verified proof.

## Reproduce

After running the [profile build](../profiles/README.md), run `node scripts/finder.mjs docs`. The generator reads the upstream api/repos.json and the selected index/repos shards, validates repository identity and file counts and emits finder/index.json and finder/paths.json. All repository paths are relative to the Pages root. The snapshot contains public metadata only.

For Svyable, the separate inventory retains path and blob identifiers from complete GitHub tree responses, under the same exclusions and bounds as the profile scan. GitHub inventory paths open the current default branch and include a separate immutable blob link. Upstream paths open the recorded commit. A file may appear in both snapshots. Their path counts must not be added to estimate unique files. “LibLib additions” refers only to absence from the joined repository catalogue at that revision.

Browser searches run locally, with GitHub contacted when explicitly requesting a remote path index. No remote repository code is executed.
