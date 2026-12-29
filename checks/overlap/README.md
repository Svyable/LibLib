# Every copy matters

A regression test for external schedulers that assemble independently checked exports.
This is a local mutation experiment. The original MIT archives are unchanged.
It does not demonstrate a defect in con-ron's own modular mode.

## What fails

Give two workers a shared proof and some private leaves. In the second worker
substitute an earlier, well-typed leaf's type, universe parameters and proof under
the shared name. Leave the first worker intact. Both kernels can accept their
respective inputs. Selecting the first occurrence of each record reproduces the
reference **byte for byte**, yet the second worker used a different signature.

On the first 100,000 lines of MIT's GL(n) solution the shared name was
Finset.val_inj, the donor Iff.trans (ordinal 59956, zero-based, type ID
52600 replaced by 52184). On the ABC challenge they were exists_forall_ge_and
and rat_add_continuous_lemma (66810, 57460 replaced by 56374).
These leaves are unreferenced in the respective prefixes. This experiment
does not forge a proof of a false proposition or establish any effect on
a downstream theorem. It falsifies a proposed *archive identity* criterion.

## What suffices

Bind every worker to its ordered reference ordinals. Check every occurrence
against its immutable reference before merging, require all ordinals, then
compare the obligation multiset exactly. Preserve the entire inductive line
including constructors and recursors. Treat a missing scheduled worker as a
failure even if redundant. Keep reference bytes and the schedule trusted.

Coverage.lean proves extensional reconstruction for overlapping partial tables,
hence equality for every query including types, edges and transitive reach
computed from the table. It proves rejection conditions and the conflicting
copy example. Tables use exact Block equality. The proof assumes the reference
is correct. Parsing, scheduling, kernel soundness, and the Python implementation
are outside this theorem. The Python experiment compares raw lines, a stronger
requirement than definitional equality. Leaf IDs stand in for obligations in
the sample. They do not attest to discharge of the full challenge.

## Reproduce

Use Linux x86_64, Python 3.10+, curl, zstd and Lean 4.37.0-rc2 binaries.
Run in a disposable copy of checks/overlap. Generated files are overwritten.
Run bash verify.sh for the local proof and mutually inductive control.
Run bash reproduce.sh to also fetch inputs and replay the two archive samples.
The repository CI uses its own Lean pin for the warning-fatal theorem and
Python regression. It does not fetch archives. The replay script uses fresh
con-ron and con-leche processes. See tools.sha256 for binary identities.
The evidence/ logs are individual observations on a shared host, not stable
performance estimates. For the modular calibration use Lean 4.36.0 library files
and the 4.37.0-rc2 checker. Set DIR to the older lib/lean directory and run

    python3 bench.py con-ron --verified --olean --jobs=1 --search-path="$DIR" Init.Coe
    python3 bench.py con-ron --verified --olean --modular --jobs=1 --search-path="$DIR" Init.Coe

The two modes accepted 2136 declarations and 2 modules respectively.
The bundled 4.37.0-rc2 Init.Prelude declined in both modes (format 4 versus
reader 2). The [protocol](https://github.com/leanprover/con-ron/blob/45af676e734c2abdf6d3178f86bdf945b701b963/OVERVIEW.md)
requires an unchanged module closure. Its modular mode consumes oleans.

## Measurements

Sequential verified con-ron, one job. Wall and CPU in seconds, maximum
checker RSS in KiB. For two workers times sum and peak is the larger process
peak since they do not overlap. Excludes Python preparation and the separate
mutation run. There is no simultaneous-process or full pipeline RAM estimate.

| Input | records checked | wall | CPU | peak |
|---|---:|---:|---:|---:|
| ABC prefix | 1947 | 1.68 | 1.37 | 64732 |
| ABC workers | 1938 + 1939 | 3.88 | 2.64 | 70184 |
| GL(n) prefix | 1694 | 2.44 | 1.67 | 61976 |
| GL(n) workers | 1688 + 1688 | 4.49 | 3.04 | 62024 |

The ABC split repeats 1930 declarations. GL(n) repeats 1682. The conservative
split retains every expression and only removes singleton theorem leaves
unreferenced by constant expressions. It cannot fix an expression arena limit.
A capacity solution needs per-worker expression reach and checked ID relocation,
or compatible original module inputs. The GL(n) range is pinned locally, not
authenticated against the full 12,186,304,173-byte compressed object. ABC's
entire decompressed challenge was hashed, only a prefix replayed. No comparison
of the full solution against either challenge was performed here.

## Sources and semantics

[MIT GL(n)](https://math.mit.edu/~drew/gln/) and
[MIT Sernau ABC](https://math.mit.edu/~drew/abc-lean/) supply the archives.
The 3858 comparator names include 29 Results names and 3337 generated proof
names. The names file appends 33 support roots. Neither set is a replay log.
MIT's two GL(n) exit-2 arena declines do not reject mathematical claims.

[Results.Main](https://github.com/constantterm/gln/blob/2e2c0bfdd88ec0fd0bc137d3b503558aeb2d7474/Results/Main.lean#L132-L137)
ends its conjunction with root Mathlib RH, outside the earlier local-data
quantifiers. Four right projections suffice. The direct proof term is
[GaussianFoundations.Main.riemann](https://github.com/constantterm/gln/blob/2e2c0bfdd88ec0fd0bc137d3b503558aeb2d7474/GaussianModel/Foundations/RiemannHypothesisAndCodes.lean#L9),
which takes the zeta field of Join.weilBound over the rationals.
[Mathlib](https://github.com/leanprover-community/mathlib4/blob/d13f23b723b8a846827a245b89c10fc7d3f11612/Mathlib/NumberTheory/LSeries/RiemannZeta.lean#L185-L186)
excludes negative even integers and 1, with real part exactly 1/2 and no
completed-function normalization. NativeRH.lean is a source-level adapter
for lake env lean -DwarningAsError=true NativeRH.lean in that built GL(n)
checkout. It has not been compiled here. Only the abstract projection was
replayed. No new number-theoretic result is asserted.

Prepared with OpenAI Codex assistance. No third-party proof archive is vendored.

## Full ABC inventory control

The last pipeline in reproduce.sh scans the full hash-checked ABC challenge
for the Statements.*.proof family and compares the exact name multiset to the
justifications in MIT's pinned comparison log. All 287 names matched, including
Statements.abc.proof at type expression 1243325. This is a naming-convention
check on this frozen archive. It does not infer holes in arbitrary Lean terms
or independently certify the types in the solution. The upstream source is
[lsernau/abc-lean](https://github.com/lsernau/abc-lean/blob/6b1a33c1a32933e35fb9584b09ac00f74f4eea16/Challenge.lean).
