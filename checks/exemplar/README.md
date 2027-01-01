# Shared feature welfare • declaration receipts

This evidence record concerns [MEL PR #1988](https://github.com/matheconlib/matheconlib/pull/1988), [design issue #1987](https://github.com/matheconlib/matheconlib/issues/1987) and the [exact submitted tree](https://github.com/Svyable/matheconlib/tree/390e45bf946dae4c51833be3f706a4c8235e330f/MathEconLibExamples/Decision). The historical source is [Zhuravlev and Mukhamedgaliev (1976), §3, p. 1556](https://www.mathnet.ru/eng/zvmmf6057). Product budgets and the welfare comparison are additional assumptions.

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

## Exact finite guarantee under private matches

There are $k$ nonempty classes and $m$ exemplars per class. Index observations and features by pairs $(c,i)$. The observation $(c,i)$ must match exemplar $i$ of class $c$ on feature $(c,i)$. A rival $d$ may never match any of its own exemplars $e$ on that exemplar's diagonal feature $(d,e)$ for this observation. Every other match is unrestricted. Weights are nonnegative, an action must beat all rivals combined and the budget is $r\ge 1$. All observations have equal prior mass and unit reward when correct.

The free identity table wins all $km$ observations. With $r$ products the guaranteed number of wins is exactly

$
\min\{km,\ m+r-1\}.
$

Here is the quantifier order. Every incidence table satisfying the private-match hypotheses admits a product policy with at least that many wins. A single integer training table with tolerance one prevents **every** such policy from winning more. MEL's uniform FinDist turns counts into expected rewards by dividing by $km$. This result only applies to these private panels. The earlier unrestricted result still applies to arbitrary incidences, prior weights and nonnegative gains.

**Guarantee.** Choose one class and give every exemplar in it weight one on every feature. Each extra product protects one more observation with an isolated diagonal of weight $km^2+1$. No isolated diagonal can hurt a different class. A protected observation beats the total possible contribution of the dense class. Full recovery is thus guaranteed at $r=1+(k-1)m$.

**Obstruction.** On feature $(c,i)$ put its owner at zero, the other exemplars of $c$ at $-2$, and all rivals at $2$. Query $(c,i)$ uses value $1$ there, $5$ on other features of $c$ and $-3$ outside $c$. Consequently, in addition to its within-class off-diagonal sum, every rival scores its entire column on the requested feature.

Pick a globally heaviest exemplar for each product, breaking ties arbitrarily. For an observation outside those picks, a product picked in another class is covered by rival column mass. A product picked in the correct class is covered by that class's off-diagonal mass. For such an observation to win, its class must have a pick and must have strictly larger off-diagonal mass than every rival. Only one class can satisfy this, so at most $m-1$ extra wins are possible beyond the $r$ picks.

At $(k,m,r)=(2,3,2)$ the separate-block example allows five out of six. The coupled example permits exactly four. Both examples satisfy the same private-match conditions.

## Full recovery with rival diagonal matches

Suppose $k,m\ge 2$. Observation $u=(c,i)$ must match its own diagonal. Assume some nonnegative free table $M$ makes that one diagonal contribution strictly exceed the **sum** of all rival scores at each observation. This suffices even if many other entries also match. In particular, when each correct score has only its diagonal term, free perfect fit implies this condition.

The sharp universal budget for full recovery in this class is

$
r_{\rm full}=km-1.
$

The earlier $1+(k-1)m$ threshold requires private matches. The difference is $m-2$. For two classes with three exemplars each, four products guarantee full recovery on private panels, while the overlapping example requires five. This theorem concerns the full-recovery threshold. It does not characterize the payoff at every lower budget or require the number of exemplars to be unbounded.

**Sufficiency.** Choose an observation $z$ of minimum winning diagonal weight. No rival diagonal can match there, since it alone would tie or exceed the winning weight. Keep the other diagonal coefficients and use one of their products for $z$ as well. Choose its partner $v$ in the same class. Give $z$ row weight $\delta$ and feature weight $\delta/(M_{vv}+\delta)$ in the partner's product. Then the diagonal at $z$ is positive. The two extra off-diagonal contributions are bounded by $\delta$ and are in the same class. The rivals of $z$ still receive zero. Every other winning diagonal is unchanged. The proof chooses $\delta$ strictly below the smallest free margin divided by the number of table entries.

**Necessity.** Choose a root and a bridge in different classes. Every observation outside the root class faces the root as an extra rival diagonal. Each non-root observation in the root class faces the bridge. This uses the previous integer training table, shifting just one rival query coordinate from $-3$ to $-1$ at each non-root observation. Give the root weight one, the bridge two and other diagonal entries three. The free table is perfect.

Pick a globally heaviest exemplar in each product. A missed diagonal of class $c$ is bounded by its own within-class off-diagonal mass plus the rivals' column contributions. But the additional rival diagonal, if it wins its own observation, must strictly exceed that same mass. The missed non-root observation therefore loses. All $km-1$ non-root rows have to be picked. The Lean statement `overlap_welfare` translates the threshold to attaining expected reward one under MEL's uniform prior.

## Verification scope

The [pinned verification job](https://github.com/Svyable/matheconlib/actions/runs/52600480191) checks out 390e45bf946dae4c51833be3f706a4c8235e330f explicitly and checks HEAD before compilation. Its workflow lives on a separate verifier branch to keep testing infrastructure out of the submitted example. It compiles the five modules with warnings fatal, audits the listed declarations, replays each module against its imports and runs leanchecker --fresh on the final module with all four earlier modules in its dependency closure. This reruns Lean's kernel separately. It does not use a different kernel implementation. Three pre-existing FinDist.Basic deprecations are outside the added modules.

The manifest records SHA-256 over raw source bytes. The dependency digest hashes the concatenation of lean-toolchain and lake-manifest.json in that order. Signature digests cover the UTF-8 source declaration from the word theorem up to but excluding the proof delimiter consisting of a space, :=, a space, by, and a newline. They pin source text. They are not hashes of elaborated expressions.

The exact-key ledger records build, standard axiom audit, kernel replay and hosted CI separately. The checker tests the pinned public inputs. The Lean examples check complete bundles and reject stale revision, signature and dependency keys. The ledger itself does not authenticate the external issuer. No Palomar submission, accepted upstream contribution, adoption credit or leaderboard event is inferred.

Run `python3 checks/exemplar/check.py /path/to/pinned/matheconlib` from the LibLib root, followed by `lake build LibLib` and `lake env lean -DwarningAsError=true checks/exemplar/ExemplarLedger.lean`. The integer test in this directory reconstructs the tolerance masks and both witness tables for 180 original parameter triples, 580 coupled budgets and 100 overlapping cases with exact rational weights. It provides a separate check of the examples. The universal upper bound comes from Lean.

The manifest preserves the named axiom lists and replay messages extracted from [the successful job](https://github.com/Svyable/matheconlib/actions/runs/52600480191/job/162764781846). The checker compares their coverage with the pinned source. To repeat the mathematical verification, use the [verifier workflow](https://github.com/Svyable/matheconlib/blob/d93c06092e940702bf3bc3c528700320a5b0d603/.github/workflows/check-products.yml) at the recorded revision.
