# What does genericTempered conclude?

Mathematical audit, not a Lean proof. Fix the
[frozen definitions](https://github.com/constantterm/gln/blob/2e2c0bfdd88ec0fd0bc137d3b503558aeb2d7474/Challenge.lean#L37525-L37572)
used by [Results.genericTempered](https://github.com/constantterm/gln/blob/2e2c0bfdd88ec0fd0bc137d3b503558aeb2d7474/Challenge.lean#L37775).
Here is an interface result **for each local representation satisfying the
antecedents**, without using the GLn proof. Write G for the subgroup with
its induced topology and π for the given unitary homomorphism.

* π is strongly continuous.
* The consequent IsTempered is equivalent to G being closed in the ambient
  local GL and π being weakly contained in the left regular representation
  of G, in the finite-sum sense of Bekka, de la Harpe and Valette,
  [Definition F.1.1](https://ncatlab.org/nlab/files/BekkaHarpeValetteOnKashdanPropertyT.pdf#page=426).

### Continuity

IsGeneric supplies a vector f with open stabilizer and a linear functional
nonzero on f. So f is nonzero and its orbit map is locally constant. All
translates have this property by conjugation. Their complex span is dense
since its closure is nonzero, invariant and closed, and IsIrreducible applies.
For any v and any approximation w from this span, the two orbit maps differ
by exactly ‖v−w‖ at every group element. Uniform limits give continuity.
This uses neither a bounded Whittaker functional nor a continuity assumption
on the original homomorphism.

### Why the topology is substantive

At [37286](https://github.com/constantterm/gln/blob/2e2c0bfdd88ec0fd0bc137d3b503558aeb2d7474/Challenge.lean#L37286)
and [37433](https://github.com/constantterm/gln/blob/2e2c0bfdd88ec0fd0bc137d3b503558aeb2d7474/Challenge.lean#L37433)
Subgroup.closure is algebraic generation. Both G are metrizable and
σ-compact. Indeed the base field is a finite-place completion of a number
field. The root generators are polynomial matrices on the open locus of
invertibility, and the split torus uses integer powers of nonzero coordinates.
Their parameter spaces are second countable locally compact, hence σ-compact.
Finite words in these sets and their inverses give a countable union of
σ-compact sets.

Suppose the Borel measure in IsTempered exists. Its
[Mathlib conditions](https://github.com/leanprover-community/mathlib4/blob/v4.34.1/Mathlib/MeasureTheory/Group/Measure.lean)
are left invariance, positivity on nonempty open sets and finiteness on
compact sets. Some compact K has positive measure by σ-compactness.
If G is not locally compact, the compact KK⁻¹ has empty interior. Choose
xₙ tending to the identity, recursively avoiding the finitely many previous
xᵢKK⁻¹ in each shrinking neighborhood. This is possible because a finite
union of closed nowhere dense sets has empty interior. The disjoint xₙK
all have the same positive mass, yet lie in the compact product of K on
the right with the convergent sequence and its limit on the left. This
contradicts finiteness. Hence G is locally compact, thus closed in local GL:
a compact identity neighborhood contains G intersected with an ambient open
identity neighborhood, so G is open in its closure and therefore closed there.

### Coefficients

Conversely a closed subgroup is locally compact. In this second countable
setting Borel Haar measures are regular and unique up to positive scale.
The challenge uses conjugate-linear first argument. The integral is exactly
the coefficient of λ(g)φ at φ with λ(g)φ(x)=φ(g⁻¹x). Left invariance
preserves null sets and the L² norm, and Cauchy–Schwarz gives integrability.
Passing between MemLp representatives and L² classes changes no integral
for any fixed g, so the equality holds for every g without choosing a common
exceptional set. Multiplying Haar measure by c>0 requires dividing each
test function by √c. Switching inner product conventions conjugates both
sides and preserves the error. The quantifiers are one vector, one compact
set, one positive tolerance, then one finite family working over that entire
set. A zero term absorbs the empty sum. This proves both directions.

### Scope

This identifies the **consequent**. It does not establish equivalence of
the global antecedents to a textbook cuspidal or discrete-spectrum condition.
The Chevalley branch uses invariant probability, the split branch invariant
σ-finite measure, and both ask for approximation by coefficients. Weak
containment alone does not imply occurrence. For example the trivial
representation of ℤ is weakly contained in its regular representation by
normalized indicators of longer and longer intervals (error at k bounded
by |k| divided by interval length), yet no nonzero constant is square
summable. This counterexample concerns the general inference, not a
counterexample to the challenge. A native bridge still needs the L² action,
the group identification, and a separate comparison of those antecedents.
