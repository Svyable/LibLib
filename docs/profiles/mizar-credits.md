# Mizar bibliography bylines

The [byline index](mizar-credits.json) links **1,468 of 1,525** [Mizar source and HTML file pairs](../libraries/mizar.md) to the `AUTHOR` fields in the [Formalized Mathematics bibliography](https://mizar.uwb.edu.pl/fm/fm.bib). The remaining **57** pairs have no exact bibliography match. Their bylines are unknown. The release's official count of 1,517 articles uses a different denominator.

The 1,468 entries contain **2,368 byline occurrences** and **276 distinct display labels**. These labels include the Library Committee of the Association of Mizar Users. One person may appear under several labels and multiple people can share a label. No comparison to GitHub identities, proof authorship determination, ranking change or division of credit follows from these records.

## Reading a record

Each row pairs a lowercase file identifier with the ordered bylines of the corresponding uppercase `.ABS` key. For example, find `GROUP_6.ABS` in the bibliography to check the order of Wojciech A. Trybulec and Michał J. Trybulec. The [source](https://mizar.uwb.edu.pl/version/8.1.15_5.106.1517/mml/group_6.miz) and [rendering](https://mizar.uwb.edu.pl/version/8.1.15_5.106.1517/html/group_6.html) are separate records.

The [generator](../../scripts/profile-mizar.py) checks the bibliography digest and reuses the [library importer](../../scripts/libraries-mizar.py) to verify every matched title and any supplied MML filename. It accepts exact `ARTICLE` and `MISC` keys, excludes suffixes such as `.REMOVED.ABS`, and stops on conflicts, duplicate bylines or unrecognized formats. It displays BibTeX family-comma-given names in given-family order, normalizes spacing and renders observed TeX typography in Unicode. It preserves initials, mononyms and spelling differences. For example, `FIB_NUM2.ABS` uses a cedilla in `Jastrzȩbska`, while `FIB_NUM4.ABS` uses an ogonek in `Jastrzębska`. These remain separate bylines.

## Replay

Run `node --test scripts/profile-mizar.test.mjs` offline to check the snapshot and exercise altered inputs. To replay all observed bylines with the pinned bibliography, run the following from the repository root.

```sh
set -eu
inputs=$(mktemp -d)
curl -fsS https://mizar.uwb.edu.pl/fm/fm.bib -o "$inputs/fm.bib"
python3 -B scripts/profile-mizar.py "$inputs/fm.bib" > "$inputs/bylines.json"
cmp docs/profiles/mizar-credits.json "$inputs/bylines.json"
MIZAR_RELEASE="$inputs" node --test scripts/profile-mizar.test.mjs
```

The provider may update the bibliography separately from the release. If the SHA-256 differs from the `fm.bib` digest in [mizar.json](../libraries/mizar.json), use the original bytes or review a coordinated refresh of both indexes.
