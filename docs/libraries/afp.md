<!-- SPDX-License-Identifier: CC0-1.0 -->
# Isabelle Archive of Formal Proofs

The [Archive of Formal Proofs](https://isa-afp.org/) publishes Isabelle formalizations.
[afp.json](afp.json) covers **1,080 entries and 10,866 theory files** in the
[Isabelle 2026 release mirror at 12a158b](https://github.com/isabelle-prover/mirror-afp-2026/tree/12a158b68c170b8c2eb38bf3b96b9bdf65a41d02).
The mirror commit is dated 28 December 2026. The live archive can contain newer entries.

Each row holds the entry ID, plain-text title, submission date, topic paths, official entry URL,
one example theory path and the number of theory files. Titles have HTML entities decoded once.
The [AFP metadata format](https://github.com/isabelle-prover/mirror-afp-2026/blob/12a158b68c170b8c2eb38bf3b96b9bdf65a41d02/metadata/README.md)
defines the dates. The generator checks all 66 distinct topic paths against the upstream taxonomy
and excludes the submission template marked `statistics_ignore`.

[afp-files.json](afp-files.json) maps each entry ID to its sorted list of regular `.thy`
files, relative to `thys/<ID>/` in that same Git tree. The example prefers `<ID>.thy`
in the entry root, then the shallowest path in lexical order. Counted files include supporting
theories and examples. The inventory makes no claim about the number of theorems, builds or
kernel checks. These entries and paths carry no contributor or merge credit.

The archive's [license labels](https://github.com/isabelle-prover/mirror-afp-2026/blob/12a158b68c170b8c2eb38bf3b96b9bdf65a41d02/metadata/licenses.toml)
are LGPL for the 27 IDs in `lgpl` and BSD for the other 1,053. Consult the linked entry
and upstream files for attribution and terms. The index omits abstracts and theory text.

## Reproduce the snapshot

Run from the LibLib root with Python 3.11+, Git and Node.js. A sparse checkout retrieves metadata.
Git supplies theory filenames without checking out the theories. The test compares both generated
files byte for byte with the saved indexes.

```sh
mirror=$(mktemp -d)
git init -q "$mirror"
git -C "$mirror" remote add origin https://github.com/isabelle-prover/mirror-afp-2026.git
git -C "$mirror" fetch --depth=1 --filter=blob:none origin 12a158b68c170b8c2eb38bf3b96b9bdf65a41d02
git -C "$mirror" sparse-checkout set --cone metadata/entries
git -C "$mirror" checkout --detach FETCH_HEAD
AFP_MIRROR="$mirror" node --test scripts/libraries-afp.test.mjs
```

To regenerate the indexes, redirect the output of `python3 scripts/libraries-afp.py "$mirror"`
to `docs/libraries/afp.json` and repeat with `--files` for `docs/libraries/afp-files.json`.
