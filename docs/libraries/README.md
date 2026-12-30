# Formal libraries

[Search all nine systems](https://svyable.github.io/LibLib/libraries/) · [Compare Yoneda results](https://svyable.github.io/LibLib/libraries/?q=Yoneda) · [Browse the latest Lean additions](https://svyable.github.io/LibLib/libraries/?view=latest)

This directory groups public metadata and points to source files. The December 30 inventory contains the following overlapping kinds of evidence.

| System | Coverage | File links |
| --- | --- | ---: |
| Lean | 7,502 repository names including the registry, GigaLean, direct trees and Reservoir | 7,519 samples |
| Isabelle | [1,080 AFP entries](afp.md) and the Isabelle distribution | 10,866 + 1,958 |
| Rocq / Coq | [616 package IDs](rocq.md), 37 selected Git trees | 8,530 |
| Agda | [24 package records](../recon/agda-cohort.json), 25 selected Git trees | 9,217 |
| Mizar | [1,525 source and HTML pairs](mizar.md) with 1,468 matched titles | 1,525 |
| HOL Light | HOL Light and Flyspeck | 1,744 |
| HOL4 | HOL distribution | 1,604 |
| Metamath | set.mm repository | 9 |
| ACL2 | Community Books | 15,865 |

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
