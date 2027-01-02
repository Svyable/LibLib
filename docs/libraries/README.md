# Formal libraries

[Search all nine systems](https://svyable.github.io/LibLib/libraries/) · [Compare Yoneda results](https://svyable.github.io/LibLib/libraries/?q=Yoneda) · [Browse the latest Lean additions](https://svyable.github.io/LibLib/libraries/?view=latest)

This directory groups public metadata and points to source files. The December 30 inventory contains the following overlapping kinds of evidence.

| System | Coverage | File links |
| --- | --- | ---: |
| Lean | 10,140 repository-name listings (dated expanded census + legacy registry observation; live counts refresh) | source links only where observed |
| Isabelle | [1,080 AFP entries](afp.md) and the Isabelle distribution | 10,866 + 1,958 |
| Rocq / Coq | [616 package IDs](rocq.md), 37 selected Git trees | 8,530 |
| Agda | [24 package records](../recon/agda-cohort.json), 25 selected Git trees | 9,217 |
| Mizar | [1,525 source and HTML pairs](mizar.md) with 1,468 matched titles | 1,525 |
| HOL Light | HOL Light and Flyspeck | 1,744 |
| HOL4 | HOL distribution | 1,604 |
| Metamath | set.mm repository | 9 |
| ACL2 | Community Books | 15,865 |

## Discovery and history coverage

The December 31, 2026 public census observation at 15:20:02 UTC
(`1c7920a762d71ddc1cd0bdd33f770a1372ed95ea` GigaLean source revision)
contains 10,120 case-insensitive repository names. The earlier directory
showed only 7,502 Lean names. It omitted 2,637 already recorded discovery
leads: 2,414 GitHub survey-only entries, 194 historical Reservoir dependency-only
entries, and 29 with both. The expanded directory joins these names without
creating PRs or source-file observations. Alongside the census, Lean Search has
19 GitLab-hosted Lean project names, yielding 10,139 Lean listings before the historical Lean 3 addition described below. Actual source overlaps and listing totals can change.

The same snapshot has 265 tracked PR histories: 262 complete, two partial,
one unavailable, and no unrecorded tracked history. Complete refers to the
collector's history scope, not an independent verification of mathematical
content. The historical Lean 3 join adds one distinct name; the corresponding 10,140 listing snapshot has 9,875 discovery-only names. A missing census
does not mean zero complete histories. The cards distinguish a GitHub survey
metadata observation (with its numeric repository ID and date) from a historical
package dependency. Neither establishes present source availability, authorship,
proof quality, or an accepted contribution. All ranking formulas and tracked
registry rows remain unchanged. Search, filters and counts use the same joined
listing model. No additional GitHub crawl is performed.

## Historical Lean 3 registry and benchmark

The independent [historical registry receipt](../census/legacy.json) contributes 20 listed names, one verified public repository identity and pinned native Lean 3.34.0 package (`gebner/super2`), and 27 exact source-path/blob metadata records. Nineteen other registry names already overlap other directory evidence; no current identity or version is inferred from a historical listing. The single additional name is not counted as GigaLean, Git tree ingestion, or tracked PR history. Source licence is unknown and no current build is claimed. The directory exposes a dedicated historical registry filter, distinct badges and links to its exact source. Current GitHub source paths are shown only if actually pinned. A missing registry input yields an unavailable note, never implicit complete coverage.

See the [dated benchmark](../recon/coverage-benchmark.md) for historical independent denominators, not an assertion that all mathematics is indexed. Its earlier Palomar deployment observation predates the successful 31 December production release; at 17:36 UTC the generated public Palomar catalog independently passed validation for 4,677 unique current result IDs, 3,496 provider-reported projects, no omitted source pins, and the recorded dataset digest. Its benchmark snapshot is preserved as historical evidence, not silently rewritten.

## Declaration coverage

The [pinned GigaLean metadata receipt](gigalean-coverage.json) is derived from
the official [repository export summary](https://github.com/ricfulop/mit-cba-gigalean/blob/1c7920a762d71ddc1cd0bdd33f770a1372ed95ea/api/summary.json)
and [declaration manifest](https://github.com/ricfulop/mit-cba-gigalean/blob/1c7920a762d71ddc1cd0bdd33f770a1372ed95ea/index/decls_manifest.json).
The December 30 repository export has 7,444 unique reported repositories:
7,440 Lean4 and four other entries, including 19 GitLab-hosted Lean repositories.
The historical declaration manifest is dated December 8 and has 31 repositories
and 4,367,585 reported parsed declaration rows. The January 1 local [Lean Search
projection](../search/declarations.json) covers all thirty-one exact historical
repository-source pins and 4,367,585 distinct location rows (100% of the
pinned provider row count). The prior thirty non-law projections are unchanged;
the legal project accounts for 3,677,434 locations in 148 bounded ordered
partitions, counted as one project. Its independent external-sort replay is
[recorded here](../recon/lean-law-disk-45-independent.json). This is complete
coverage of the December 8 historical declaration manifest, not a claim about
the current live provider index or independently verified proofs. A manifest row alone
does not make declarations locally searchable; the provider's live API can have
a different serving snapshot. Only parsed names and locations are indexed, not
declaration bodies. This is not a proof or attribution count. The earlier
three-project observation in the dated benchmark remains historical.
One repository alone accounts for 3,677,434 of those reported rows, illustrating
why declaration volume is not a merit ranking. Links retain the distinct
repository and declaration source commits. Metadata is licensed under
[the upstream MIT license](../recon/gigalean-cohort-LICENSE.md).
Source files retain their own licenses.

## Interpretation

The interface counts listings after grouping case-insensitive repository names within each system. Multiple releases and packages can share one repository. Rocq has 389 repository names after adding the tree sample and 119 package-only listings. Agda has 25 repository names and one package-only listing. Each AFP entry and Mizar file pair is independently searchable. The filters count each listing once. Mirrors and historical names can overlap, so a total across these units cannot measure distinct libraries or mathematical results.

The first cards are curated examples. Exact project names come first in search, then name and package matches, metadata and paths. All terms absent from the listing metadata must occur together in one path. A search for a topic does not inspect file contents. The file viewer filters the matching paths. The release or Git revision behind each result is visible there.

[Lean Search](../search/README.md) supplies the primary file inventory. The generated [census](../census/) adds repositories and path samples from the same published release. If this supplement is unavailable the interface shows a warning. A [newly tracked repository](../census/registry-growth.md) uses the sample at its own registry commit even if the GigaLean tree differs. A matching package or inventory does not establish a merged PR. Only the tracked collector affects profile ranks.

## Git tree reproduction

The [68 reviewed pins](pins.json) are triples of system, GitHub slug and full commit. These selections cover widely used foundations and smaller libraries, including the GitHub projects in the Agda package snapshot. The Agda index itself is historical. The selection is incomplete. It does not measure use or popularity.

From the repository root, with Git and Python 3, use an empty scratch directory for the cache. No repository checkout or execution of upstream code is needed.

```sh
cache=$(mktemp -d)
python3 scripts/libraries-trees.py "$cache" --fetch --out "$cache/check"
for f in docs/libraries/paths-*.json
do
  cmp "$f" "$cache/check/$(basename "$f")" || exit 1
done
node --test scripts/finder.test.mjs
```

Omit `--fetch` to replay from an existing cache. The [extractor](../../scripts/libraries-trees.py) checks the commit ID and reads regular blobs from the full recursive Git tree. It excludes symlinks and submodules. Each output row contains the system, slug, commit, commit timestamp and a map of directories to basenames. Suffixes include Agda and literate Agda forms, Rocq `.v`, Isabelle `.thy`, HOL4 `Script.sml`, HOL Light `.ml` and `.hl`, Metamath `.mm` and ACL2 `books/**/*.lisp`. These paths can include examples, tests, tools and generated material. No compilation or proof audit is implied.

The [AFP](afp.md), [Rocq](rocq.md) and [Mizar](mizar.md) snapshots have independent replay instructions. Linked works retain their upstream licenses. The [Lean inventory attribution](../recon/gigalean-cohort-LICENSE.md) applies to GigaLean data.

## Observed research catalogs (2027-01-02)

[Search the seven research programs](https://svyable.github.io/LibLib/libraries/?view=research-catalogs)
using the existing cross-system directory's dedicated discovery filter. The
[observation receipt](research-catalogs.json) records public GitHub numeric
repository identities, exact default-branch revisions, and exact manifest
blobs for MatterLib, ThermoLib, SpectraLib, GeoLib, WaterLib, ClimateLib and
ComputeLib. These are seven separate research programs with 100 proposed
targets in their catalog manifests at the observed revisions. The catalog
status does not count any theorem outside the catalog (including ComputeLib's
separate Plato's cave formalizations), nor establish completed proof,
independent adoption, merge history, or authorship. No registry records,
rank calculations, receipt data or declaration counts change. Six sites are linked after actual successful GitHub Pages deployment
job receipts for their exact current revisions (MatterLib, ThermoLib,
SpectraLib, ComputeLib, WaterLib and ClimateLib). GeoLib remains site-unknown
while its native proof gate is active. Its pinned manifest and source tree
remain available. Each site receipt records deployment revision, successful
run/job and observed completion time; no site is inferred from a repository name. Numeric identity conflicts with known census/registry records
are not silently merged.
