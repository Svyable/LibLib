# Mizar Mathematical Library

The [snapshot](mizar.json) indexes **1,525 file pairs** in [Mizar release 8.1.15_5.106.1517](https://mizar.uwb.edu.pl/version/8.1.15_5.106.1517/). Each identifier appears in both the [source directory](https://mizar.uwb.edu.pl/version/8.1.15_5.106.1517/mml/) and the [HTML directory](https://mizar.uwb.edu.pl/version/8.1.15_5.106.1517/html/). The release reports **1,517 articles** in [mml.ini](https://mizar.uwb.edu.pl/version/8.1.15_5.106.1517/mml.ini). These are separate measures. An identifier in this index means that both files appeared in the directory listings.

Each row contains a lowercase identifier and a bibliographic title or `null`. For example, `tarski` links to [Tarski Grothendieck Set Theory in Mizar](https://mizar.uwb.edu.pl/version/8.1.15_5.106.1517/mml/tarski.miz) and its [HTML rendering](https://mizar.uwb.edu.pl/version/8.1.15_5.106.1517/html/tarski.html).

The [Formalized Mathematics bibliography](https://mizar.uwb.edu.pl/fm/fm.bib) supplies **1,468 titles**. The generator accepts an exact uppercase identifier followed by `.ABS` in an article or miscellaneous entry. It excludes keys with additional suffixes such as `.REMOVED.ABS` and checks any MML link against the filename. The remaining **57 identifiers** have no exact match. Publication titles may differ from source headings. TeX formatting and symbols are converted to plain text for search.

This index contains metadata only. It verifies neither proofs nor attribution and contributes no activity to the contributor ranking.

## Reproduction

Run the following from the repository root with Python 3.9 or newer and Node.js. The [generator](../../scripts/libraries-mizar.py) reads four local files. No Mizar installation or source download is required.

```sh
set -eu
inputs=$(mktemp -d)
release=https://mizar.uwb.edu.pl/version/8.1.15_5.106.1517
curl -fsS "$release/mml/" -o "$inputs/mml_"
curl -fsS "$release/html/" -o "$inputs/html_"
curl -fsS "$release/mml.ini" -o "$inputs/mml.ini"
curl -fsS https://mizar.uwb.edu.pl/fm/fm.bib -o "$inputs/fm.bib"
python3 -B scripts/libraries-mizar.py "$inputs" > "$inputs/mizar.json"
cmp docs/libraries/mizar.json "$inputs/mizar.json"
MIZAR_RELEASE="$inputs" node --test scripts/libraries-mizar.test.mjs
```

The `sha256` object in the snapshot records the digest of every input under its local filename. The bibliography can change independently of a Mizar release. If replay differs, compare the four input digests before reviewing changed rows. A mismatch between the two sets of filenames or conflicting bibliography keys stops generation. Run `node --test scripts/libraries-mizar.test.mjs` for offline checks without the original files.
