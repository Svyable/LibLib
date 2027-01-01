<!-- SPDX-License-Identifier: CC0-1.0 -->
# Lean file bylines

These four snapshots cover **10,977 files with usable bylines out of 11,382 scanned**.
Each file links to the start of its `Authors:` field at the same revision as
[Lean Search](../search/catalog.json). Read on to the end of the comment for a wrapped list.

| Project and revision | Source directories | Files scanned | Files with bylines | Distinct labels | File and label pairs |
|---|---|---:|---:|---:|---:|
| [Mathlib](lean-credits.json) [366308a](https://github.com/leanprover-community/mathlib4/tree/366308a354b211e62779aa11011c3f9021ec3d88) | Mathlib | 8,805 | 8,706 | 699 | 13,731 |
| [Physlib](physlib-credits.json) [b0285e5](https://github.com/leanprover-community/physlib/tree/b0285e50a1a074bc7e65040a1772118d915379a3) | Physlib, PhyslibAlpha, QuantumInfo | 1,975 | 1,975 | 104 | 2,582 |
| [MathEconLib](mel-credits.json) [aca55a5](https://github.com/matheconlib/matheconlib/tree/aca55a5f3b99acce6c22ef64f3a56c278854c041) | MathEconLib | 296 | 296 | 31 | 434 |
| [FormalChem](formalchem-credits.json) [a87b61a](https://github.com/FormalChem/FormalChem/tree/a87b61af0511edc93adf8abd148279577d28de5b) | FormalChem | 306 | 0 | 0 | 0 |

The 16,747 pairs measure byline appearances. One file can list several names. A name can
represent a person, group or tool. Exact spellings stay separate within each repository.
Even identical names can refer to different people. This index makes no GitHub identity
matches and awards no PR points. File headers alone cannot determine who proved a theorem,
identify every contributor or establish proof validity.

## What's included

The [generator](../../scripts/profile-headers.py) reads regular `.lean` files under the listed
directories directly from Git. It skips symlinks and submodules. Physlib covers 807 files in
Physlib, 1,087 in PhyslibAlpha and 81 in QuantumInfo. The timestamp `at` dates the pinned
commit. Each row contains the relative path, the one-based field line and the labels in
source order. A label [repeated in one file](https://github.com/leanprover-community/mathlib4/blob/366308a354b211e62779aa11011c3f9021ec3d88/Mathlib/Algebra/Module/Submodule/RestrictScalars.lean#L4-L5)
appears once there.

The parser reads only the opening copyright block with a release statement and an explicit
`Authors:` field. It follows the [Mathlib header convention](https://github.com/leanprover-community/mathlib4/blob/366308a354b211e62779aa11011c3f9021ec3d88/Mathlib/Tactic/Linter/Header.lean)
for comma-separated names and continuation lines. It accepts initials, parenthetical names
and model version labels. Unrecognized punctuation, contact details, nested comments or
mixed roles exclude the whole field. Labels in code or subsequent comments never qualify.
The snapshots contain metadata only. Consult the linked sources for license and attribution terms.

Of the 99 remaining Mathlib files, 94 lack a qualifying opening header. Five bylines
include tool use, source acknowledgements, adaptation details or a nonstandard separator.
For example, [ChineseRemainder.lean](https://github.com/leanprover-community/mathlib4/blob/366308a354b211e62779aa11011c3f9021ec3d88/Mathlib/Data/Nat/ChineseRemainder.lean#L4)
distinguishes the original author from the person who adapted the work. We leave this record
out to preserve that distinction. FormalChem has no matching header in this snapshot.
The project's [citation file](https://github.com/FormalChem/FormalChem/blob/a87b61af0511edc93adf8abd148279577d28de5b/CITATION.cff)
identifies project-level authors. Individual file authorship remains unknown.

## Replay

Run `node --test scripts/profile-headers.test.mjs` offline. The tests check each digest,
coverage denominator and included path against Lean Search. They also exercise false
attribution cases, repeated labels and unsafe paths.

To reproduce all four snapshots, use Git, Python 3.11+ and Node.js 22 or later in the
LibLib root. The fetches retrieve only the pinned revisions. Nothing is checked out or run
from those projects. The final command compares regenerated JSON byte for byte.

```sh
set -eu
mirrors=$(mktemp -d)
for repo in leanprover-community/mathlib4 leanprover-community/physlib matheconlib/matheconlib FormalChem/FormalChem
do
  mirror="$mirrors/${repo#*/}"
  rev=$(node -p "require('./docs/search/catalog.json').modules.find(m => m.repo === '$repo').head")
  git init --bare -q "$mirror"
  git -C "$mirror" fetch --no-tags --depth=1 "https://github.com/$repo.git" "$rev"
done
LEAN_MIRRORS="$mirrors" node --test scripts/profile-headers.test.mjs
```

For one project, `python3 -B scripts/profile-headers.py "$mirrors/physlib" --repo leanprover-community/physlib`
prints its snapshot. On a refresh, review changed paths, header conventions and omitted
records before updating the pinned revisions, digests and coverage totals.
