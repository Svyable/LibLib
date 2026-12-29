# When can two predictors be separated?

This case follows the compiled proof bodies of [MEL draft #1986](https://github.com/matheconlib/matheconlib/pull/1986). Both provider and consumer live in MEL. It carries no ranking, merge or cross-repository adoption credit.

## Replay

With Lean 4.36.0 and a clean [MEL checkout](https://github.com/Svyable/matheconlib/tree/6b8759bfec12c5e98ca0ba0087575253bb483ef9), run from LibLib

    MEL_ROOT=/absolute/path/to/matheconlib bash checks/feature-pruning.sh
    python3 checks/pruning_cases.py

The [reader](FeaturePruningRefs.lean) checks four references from the [example](https://github.com/Svyable/matheconlib/blob/6b8759bfec12c5e98ca0ba0087575253bb483ef9/MathEconLibExamples/Decision/FeaturePruning.lean) to [FinDist](https://github.com/Svyable/matheconlib/blob/6b8759bfec12c5e98ca0ba0087575253bb483ef9/MathEconLib/Probability/FinDist/Expect.lean) and one internal edge. A statement-only mention fails. FinDist.expect_pure is imported but must be absent from these proof bodies.

| Consumer | Required in proof body |
|---|---|
| loss_eq_zero_iff | eq_expect_of_pmf_pos_of_forall_le_expect and expect_mono_of_support |
| loss_le_exposure | expect_sub |
| aggregate | expect_mono |
| sharp_envelope | loss_le_exposure |

[Upstream CI](https://github.com/matheconlib/matheconlib/actions/runs/52572596840) and [pinned replay and reference check](https://github.com/Svyable/matheconlib/actions/runs/52572590685) report their own outcomes. The LibLib Pages job runs the independent finite tests only.

## Economic interpretation

Within a retained report, let f(i) be an optimal action and w(i) bound the payoff lost from a mistake. The most one can lose by dropping i is the total expected stake minus the largest stake carried by any single action class. This is a worst case over compatible payoff tables. A fixed table may have a smaller loss. Pruning is safe exactly when some action is optimal at every positive-mass row. Differing choices among ties do not preclude safety.

The finite tests use integer masses, include ties and zero-mass observations, and enumerate every optimal selector. A second test enumerates all decision rules for two fair bits with a parity target. Retaining either bit alone gives the same expected payoff as retaining neither. Their joint value is strictly greater.

[Ivakhnenko (1971), §IX](https://gmdh.net/articles/history/polynomial.pdf) motivates selection of intermediate variables. [Zhuravlev and Mukhamedgaliev (1976)](https://www.mathnet.ru/eng/zvmmf6057) motivate evaluating the encoder and predictor together. This finite loss bound is a modern application with known payoffs and conditional laws. It makes no assertion about estimation error or priority.
