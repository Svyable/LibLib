<!-- SPDX-License-Identifier: CC0-1.0 -->
# Reservoir source inventory

The [public projection](reservoir.json) covers every package in the December 29, 2026 [Lean Reservoir index commit](https://github.com/leanprover/reservoir-index/tree/4095422a5b3472b205b97807fe6e24d0f27ed292). The commit time is the observation date of this index. The linked project revisions may be much older.

| Evidence | Observations |
|---|---:|
| Package metadata records with distinct GitHub source names and opaque repository IDs | 1,030 |
| Package names differing from their source name after case folding | 424 |
| Packages with at least one recorded version | 1,029 |
| Version rows across all packages | 6,366 |
| Distinct package and revision pairs | 6,222 |
| Historical aliases pointing to existing package names | 600 |
| Additional source names found in direct dependency records | 281 |

## Reading the file

- Each `rows` entry holds the GitHub repository, Reservoir package ID, most recent listed revision by version date, version row count, reported license identifier and opaque GitHub repository ID. The projection takes the exact source from `metadata.json` and requires agreement between the GitHub URL and source name. For example, [the kimina metadata](https://github.com/leanprover/reservoir-index/blob/4095422a5b3472b205b97807fe6e24d0f27ed292/0art0/kimina/metadata.json) and [version history](https://github.com/leanprover/reservoir-index/blob/4095422a5b3472b205b97807fe6e24d0f27ed292/0art0/kimina/versions.json) provide different evidence. Equal dates select the lexicographically last revision. A missing version list yields a null revision.
- Each `aliases` entry maps a former package name to its target. Aliases contribute no additional repositories. To locate a package record, lowercase the package ID, URL-encode its two segments and append `/metadata.json` or `/versions.json` under the index commit.
- Each `dependencies` entry holds a repository name absent from the 1,030 package sources, an exact dependency revision, one citing package ID, its citing revision and the number of distinct packages that cited the repository across their recorded versions. The witness comes from the latest citing date. Ties use the lexicographically last tuple of citing package ID, citing revision, dependency revision and source name.
- The extractor reads only Git dependencies explicitly marked direct. Of 9,762 such records, 9,761 contain both a supported GitHub URL and a full revision. One uses a different host. Repeated references from a package count once per case-insensitive repository name, even across several versions. Historical names can include forks, moves and unavailable repositories. These are leads for source inspection. They do not certify Lean content at the current head, successful builds, mathematical reuse, PR counts or individual authorship.

The inventory publishes factual identifiers and counts with their source pin. The upstream tree has no root license file at this revision. Package license fields reproduce upstream metadata and grant no rights to linked content. Each source retains its own terms.

## Reproduce

Run from the LibLib root with Node 22 or newer. The first check needs only the checked-in files. The second reads Git objects at the pinned commit from a local [index clone](https://github.com/leanprover/reservoir-index). It compares all output bytes, regardless of working tree edits. Neither step visits the listed source repositories.

```sh
node --test scripts/census-reservoir.test.mjs
RESERVOIR_INDEX=/path/to/reservoir-index node --test scripts/census-reservoir.test.mjs
node scripts/census-reservoir.mjs /path/to/reservoir-index > /tmp/reservoir.json
cmp docs/census/reservoir.json /tmp/reservoir.json
```
