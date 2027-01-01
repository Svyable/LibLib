# Canonical elaborated expression fingerprint prototype

This is a separate, small source-only research fixture for the Fresh Lean
pipeline. It does **not** populate the 2026 rankings. Lean 4.36.0 compiler
commit `611c117bfaf7b7ae1cfcf246ce6fba31e8f509e9` pinned by the existing
root `lean-toolchain`. No Mathlib dependency. The implementation imports
Lean only and inspects explicitly named theorem declarations already in
the trusted current elaborated environment. No code from a third-party
repository is downloaded, loaded or executed by this fixture.

## Candidate encoding

The source elaborator supplies de Bruijn bound indices. Erase binder
display names, universe parameter spelling (replace by its declared
ordinal), metadata wrappers and the let nondependency optimization hint.
Retain binder kind, universe arity/order/structural max/imax/succ,
constant Name constructor components (including numeric vs string), projection
index, literals, application structure and the elaborated cast/coercion
constants themselves. No pretty-printed expressions or Lean's opaque
non-cryptographic expression hashes. Free variables, unresolved metavariables,
escaping bound indices, missing universe parameters and a 4,096-step expression-depth cap fail closed.
The theorem's own name is excluded from the statement and proof preimages;
referenced constant names are *not* stripped or renamed.

The tagged type and proof arrays are separately domain-separated, encoded
as Python canonical compact JSON with UTF-8 (no key ordering problem because
the grammar uses only arrays, strings and nonnegative integers), and independently
SHA-256 hashed by a standard-library checker. Lean prints preimages only in a
temporary log for these **own test fixtures**; the harness emits only named
digests. Do not treat this as permission to collect other proof bodies,
download a corpus, or train a model. A source-file comment edit, renamed
binder or theorem with the same elaborated expression should not alter
the type digest. A different proof may preserve type digest while changing
proof digest. Exact structural equality is not definitional equality,
cast normalization, algebraic equivalence, mathematical novelty, or a
proof that the statement has never appeared elsewhere. Distinct constant
aliases can cause false negatives. The compiler version and effective
dependency manifest must remain pinned and separate from the expression
digests. This is theorem-only, not a definition/structure/code semantics
extractor.

The eleven fixtures aim to check binder/universe renaming, binder-kind
separation, same-statement distinct proof reference, cast/type separation,
let binder names, literal values and constant identities. Additional
`#guard` tests reject malformed variables/universe parameters.
Run from the repository root with the exact official Lean4.36 toolchain:

```sh
python3 research/fingerprint/check.py --self-test
bash research/fingerprint/replay.sh
```

The first command tests synthetic serialization controls, **not Lean**.
The second compiles both own source leaves warning-fatal, checks eleven
rows with Python normal and optimized modes, and independently fresh
replays the fixture module. The source is uncompiled at staging because
the local official compiler was unavailable. No proof/kernel claim.

## Two equal-rule real enrollment leads (not counted)

These public records qualify only for consideration. Neither has a
complete baseline/head canonical theorem inventory, reviewed origin
comparison and fresh per-artifact audit bundle, so **both are withheld
from the Fresh Lean boards**. No third-party proof execution in this
prototype.

- Sven Benson, [MEL #1439](https://github.com/matheconlib/matheconlib/pull/1439):
  public integration 2026-12-30 15:48:56 UTC; exact head
  `3e47d474a9de8224d646d11e9260396c2a9de5ca`, merge
  `c2af96a281c6a25c58bf29ff8fd49128088c50a0`. Source
  `MathEconLibExamples/Choice/ProductionLot.lean`, blob
  `e8626059046aace6463623ffbd43db1035b102d4` preserved at merge,
  sole public file header and added declaration commit
  `ec2648d0400783d7492478332462212cc79ebe1e`; `cost_gap` and
  `mem_maximizers_iff` source blocks unchanged. Head [CI](https://github.com/matheconlib/matheconlib/actions/runs/52085778539)
  and merge [CI](https://github.com/matheconlib/matheconlib/actions/runs/52784616314)
  successful. That does not provide the missing compiler fingerprint,
  baseline coverage, origin adjudication or exact reviewed fresh receipt.
- Tetsuya Kaji, [MEL #1214](https://github.com/matheconlib/matheconlib/pull/1214):
  public integration 2026-12-29 22:47:47 UTC; exact head
  `d361ffb2acc249fac5e362747f08cd835d349860` and merge
  `40b9d35a98cbcfb29560c3ff5b3e4000ae3459e9`, new source
  `MathEconLib/CausalInference/Compliance.lean`, blob
  `c25f28fb5bbad70198c9c5d9dc4119e9c4cead3e` identically landed
  and sole public Tetsuya Kaji header. Candidate theorem
  `MathEconLib.CausalInference.PotentialResponse.NoExit.refl` at line 155.
  Exact [head CI](https://github.com/matheconlib/matheconlib/actions/runs/52213207508)
  successful; exact [merge CI](https://github.com/matheconlib/matheconlib/actions/runs/52630639210)
  cancelled. Apply the same receipt and source-lineage policy, not a
  different threshold based on identity. This is an enrollment lead
  rather than an original mathematical discovery claim.

Future reviewed extraction must isolate trusted exact base/head modules
with matching effective compiler/dependency environment and complete
bounded production declarations, explicitly inspect external origin
matches, and join actual public integration receipts. No ranking from the
two named lines alone, no global corpus novelty declaration, no model
training.
