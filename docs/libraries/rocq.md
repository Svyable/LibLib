<!-- SPDX-License-Identifier: CC0-1.0 -->
# Rocq and Coq released packages

[rocq.json](rocq.json) indexes all **616 package IDs and 3,739 version manifests** in the
[Rocq opam release archive at 39ff49b](https://github.com/rocq-prover/opam/tree/39ff49be3a18fbb4e1b482004f793b3d7c026a0d/released/packages)
on 18 December 2026. The [archive](https://github.com/rocq-prover/opam/blob/39ff49be3a18fbb4e1b482004f793b3d7c026a0d/README.md)
includes libraries, extensions, tactics and paper artifacts. One project can publish multiple
packages under both Coq and Rocq names. Package counts alone cannot establish the number of
independent projects, verified proofs or author contributions.

Each row contains the case-sensitive package ID, number of released version manifests,
GitHub owner/repository if unambiguous and sorted category paths.

- Each regular `released/packages/<id>/<id>.<version>/opam` path counts once. The index
  omits the development archives and makes no assumptions about version ordering or compatibility.
- A GitHub slug requires agreement across **every** version's `dev-repo` field. The generator
  accepts direct GitHub paths using `git+https` or `git`, stripping an optional `.git`
  suffix, trailing slash and branch fragment. Missing fields, unsupported URLs and competing
  destinations leave a null value. This yields 497 package links to 376 distinct declared
  repositories. A declaration alone does not confirm the repository is still available.
- Categories come from the union of explicit `category:` tags across releases. There are 57
  distinct category paths on 379 packages. Missing categories stay empty.

The [archive license](https://github.com/rocq-prover/opam/blob/39ff49be3a18fbb4e1b482004f793b3d7c026a0d/LICENSE)
is LGPL 2.1. Individual packages have their own terms. This projection includes no package
source, build instructions, descriptions or maintainer details.

## Reproduce the snapshot

Run from the LibLib root with Python 3, Git and Node.js. The generator reads metadata directly
from Git objects without running opam, downloading packages or invoking build tools. The test
compares its output byte for byte with the saved index.

```sh
registry=$(mktemp -d)
git init -q "$registry"
git -C "$registry" fetch --depth=1 https://github.com/rocq-prover/opam.git 39ff49be3a18fbb4e1b482004f793b3d7c026a0d
ROCQ_OPAM="$registry" node --test scripts/libraries-rocq.test.mjs
```

To regenerate the index, redirect the output of `python3 scripts/libraries-rocq.py "$registry"`
to `docs/libraries/rocq.json`.
