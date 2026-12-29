# Shared feature welfare • declaration receipts

This evidence record concerns [MEL draft PR #1988](https://github.com/matheconlib/matheconlib/pull/1988), [design issue #1987](https://github.com/matheconlib/matheconlib/issues/1987) and the [exact submitted tree](https://github.com/Svyable/matheconlib/tree/98897c6c397a2b0b6e244d24bae380c08caa5220/MathEconLibExamples/Decision). The historical source is [Zhuravlev and Mukhamedgaliev (1976), §3, p. 1556](https://www.mathnet.ru/eng/zvmmf6057). Product budgets and the welfare comparison are additional assumptions.

For k actions, nonnegative gains for correct strict decisions, and arbitrarily many independently weighted exemplars, one product retains at least 1/k of any free table's expected gain. No fixed positive budget improves that uniform factor. The witness uses one fixed training table with unit tolerances. With m exemplars per action and 1 ≤ r ≤ m, the free table scores km successes, and r products attain exactly m + (k−1)r on this family. This is a finite panel optimum, with no assertion that this panel is worst for fixed m.

## Why the bound changes

Write the coefficient of exemplar $e$ of class $c$ on feature $j$ as $M_{cej}=\sum_{t=1}^r w_{tce}x_{tj}$, with both factors nonnegative. On any observation won by a free table, the correct class must have at least one match. Give just that class unit weight on every exemplar and feature. It keeps every such win for that class. Averaging these single-class policies gives the guarantee for every finite prior, even with unequal nonnegative payoffs on correct decisions. Mistakes and abstention pay zero.

For the upper bound use features and queries indexed by pairs $(c,i)$. Feature $(c,i)$ in training has value $0$ on exemplar $i$ of $c$, $3$ elsewhere in $c$, and $9$ in all other classes. Query $(c,i)$ sets that feature to $0$, its other same-class features to $6$, and every outside feature to $3$. A tolerance of one leaves a single correct diagonal entry. Each rival contributes its own full off-diagonal sum.

Choose a class with largest off-diagonal sum. In each other class mark one maximum-weight exemplar per product, breaking ties arbitrarily. At an unmarked index, each diagonal term is bounded by the term from that product's marked exemplar at the same feature. Their sum is therefore bounded by the class's own off-diagonal mass, hence by the largest rival mass. A strict win is impossible. At most $r$ indices remain in each such class.

For equality use a dense block of ones in one class, producing rival mass $m(m-1)$. Use the same $r$ products to realize $r$ separate diagonal entries, each of size $m(m-1)+1$, in each other block. Cross-block coefficients never match. A free table can instead use the identity in every block. The ratio on this family is

$
\frac{m+(k-1)r}{km}=\frac{1}{k}+\frac{(k-1)r}{km}.
$

For every proposed improvement above $1/k$, a sufficiently large finite $m$ defeats it. This is a sharp uniform guarantee over growing panels. For $k=r=2$ and $m=3$ the shared optimum already drops from six to five.

## Verification scope

The [pinned verification job](https://github.com/Svyable/matheconlib/actions/runs/52588151836) checks out 98897c6c397a2b0b6e244d24bae380c08caa5220 explicitly and checks HEAD before compilation. Its workflow lives on a separate verifier branch to keep testing infrastructure out of the submitted example. It compiles the three modules with warnings fatal, audits the listed declarations, replays each module against its imports and runs leanchecker --fresh on the final module with both earlier modules in its dependency closure. This reruns Lean's kernel separately. It does not use a different kernel implementation. Three pre-existing FinDist.Basic deprecations are outside the added modules.

The manifest records SHA-256 over raw source bytes. The dependency digest hashes the concatenation of lean-toolchain and lake-manifest.json in that order. Signature digests cover the UTF-8 source declaration from the word theorem up to but excluding the proof delimiter consisting of a space, :=, a space, by, and a newline. They pin source text. They are not hashes of elaborated expressions.

The exact-key ledger records build, standard axiom audit, kernel replay and hosted CI separately. The checker tests the pinned public inputs. The Lean examples check complete bundles and reject stale revision, signature and dependency keys. The ledger itself does not authenticate the external issuer. No Palomar submission, accepted upstream contribution, adoption credit or leaderboard event is inferred.

Run `python3 checks/exemplar/check.py /path/to/pinned/matheconlib` from the LibLib root, followed by `lake build LibLib` and `lake env lean -DwarningAsError=true checks/exemplar/ExemplarLedger.lean`. The integer test in this directory reconstructs the tolerance masks and both witness tables for 180 parameter triples. It provides a separate check of the examples. The universal upper bound comes from Lean.

The manifest preserves the named axiom lists and replay messages extracted from [the successful job](https://github.com/Svyable/matheconlib/actions/runs/52588151836/job/162722331671). The checker compares their coverage with the pinned source. To repeat the mathematical verification, use the [verifier workflow](https://github.com/Svyable/matheconlib/blob/b815bddd1f46e225b43a3f7c90c4081cad7f5d80/.github/workflows/check-products.yml) at the recorded revision.
