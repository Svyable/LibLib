# Lock Atlas

[Explore the matrix](https://svyable.github.io/LibLib/locks/) · [All pins](plan.json) · [Direct pins](direct.json) · [Lean checks](../../LibLibTest/LockSnapshot.lean)

How many projects can be combined if each dependency source is allowed one exact revision? How many separate environments cover every selected project?

| Scope | Package entries | Pairs in conflict | Largest group | Fewest environments |
| --- | ---: | ---: | ---: | ---: |
| Direct only | 178 | 3,240 | 27 | 29 |
| Direct and inherited | 957 | 4,710 | 22 | 34 |

Both views use the same 102 roots and 5,151 unordered pairs. Each conflict requires at least one shared key pinned differently. The full comparison adds 1,470 pair conflicts. A pair appears only once even if several dependency pins differ.

[Compare dart-lean and exotic-s4](https://svyable.github.io/LibLib/locks/?a=vlad902%2Fdart-lean&b=kim-em%2Fexotic-s4&view=full#compare). They share a Mathlib revision and disagree on TauCeti. [Compare AgriLib and FormalChem](https://svyable.github.io/LibLib/locks/?a=Svyable%2FAgriLib&b=FormalChem%2FFormalChem&view=full#compare). All nine common keys agree at these source pins.

## Exactly two maximum groups

The full graph admits exactly two maximum vertex sets. Any member of a group of size 22 must have at least 21 nonconflicting partners. Only 23 vertices survive this test. The sole conflict between them is [FormalChem and the Svyable fork](https://svyable.github.io/LibLib/locks/?a=FormalChem%2FFormalChem&b=Svyable%2FFormalChem&view=full#compare). The two manifests request different chemlib revisions. The 21 other projects are present in every maximum group, including AgriLib, the two MathEconLib snapshots and Formal Conjectures.

[LockAlternatives](../../LibLib/LockAlternatives.lean) proves a sufficient test for this pattern. The [application](../../LibLibTest/LockAlternatives.lean) proves that a valid packing has at least 22 entries iff, up to order, it is one of the two specified sets.

The direct projection loses much of the overlap. In its exhibited 27-member group, 213 of the 351 pairs share no source key. In both full maximum groups every member pins Batteries at the same revision.

## Input boundary

The sample uses LibLib source revision [d8726b2](https://github.com/Svyable/LibLib/tree/d8726b2566643ccabd7f0e6de29ca9b066576898). The [registry projection](tracked.json) has 41 of 59 tracked roots. The [discovery projection](discovery.json) has 61 of 134 selected GigaLean candidates. Selection, original source cohorts, the GitHub repository, commit, root manifest blob ID, observed package fields and exclusions are recorded in those files. Discovery is a purposive sample with a two-per-owner cap. It does not represent all Lean projects. No new registry tracking or score is implied.

Only nonempty all-Git root manifests enter the comparison. Missing root files, empty packages and local paths are held out, including the whole manifest if any package is local. A missing file could reflect a subproject or a different build strategy. The data retain fork snapshots as separate consumers. A consumer's own root revision locates the observed manifest and is not injected as an additional dependency.

For each Git source remove the trailing slash and .git suffix, lowercase the GitHub owner and repository, and pair that slug with the literal subdirectory (null or missing means root). The revision is the resolved 40-hex Git ID. Distinct repository aliases are not resolved beyond these transformations. Package names, requested tags, source equivalence, toolchains, compiled declarations, path resolution and network availability are outside this model. A pair with no common source keys has no recorded conflict. These results cannot establish that a joint build will succeed.

## Why the numbers are exact

A consistent assignment exists exactly when no two consumers demand different revisions at a common key, including self-comparisons. [LockModel](../../LibLib/LockModel.lean) proves this result for arbitrary keys and revisions and connects it to the Boolean checker conditional on the input adapter. The same file realizes every simple symmetric conflict graph using only two revisions per key. Two-colour scheduling can fail even when every clique has size at most two, as in the five-cycle [regression](../../LibLibTest/Locks.lean).

* The 22 members of `cohort` share a lock. The 22 blocks of `cliques` cover the universe. Any two distinct members of a block conflict, so any shared group can take at most one per block.
* The 34 blocks of `environments` cover the universe without internal conflicts. The 34 members of `obstruction` conflict pairwise, so no smaller cover works.

The direct projection repeats both checks with its own witnesses. [LockPacking](../../LibLib/LockPacking.lean) proves the general bounds, including for overlapping covers. The generated snapshot uses ordinary kernel reduction on adjacency masks. Its four theorems use no native evaluator. Lean checks the stated graphs. The recorded manifests and the conversion from URLs to graph bits remain separate trust boundaries.

The browser and generator use deterministic saturation-first greedy coloring and a bounded search for one vertex per block. They accept exact answers only when witnesses meet. A failure to close the gap halts snapshot generation. A future graph may require a different solver. The maximum-weight subsequence algorithm in [LockFrontier](../../LibLib/LockFrontier.lean) is a separate proved reference algorithm with exponential worst case.

For a required project, remove each neighbor and retain the project. It is then isolated and may be added to any compatible group without it. The browser computes a new packing and matching cover on this restricted graph. Tests check all 204 anchored answers in JavaScript. The four Lean snapshot theorems cover the two global questions in the two scopes.

## Reproduce locally

Use the pinned Lean release, Node 22 and Python 3.11+ from the repository root.

```sh
node --test checks/locks/solver.test.mjs
node checks/locks/generate.mjs
python3 checks/locks/replay.py
bash checks/verify.sh
```

The replay command above assumes the registry and discovery sources still contain the original pins. After a registry refresh, use `git worktree add --detach /tmp/liblib-sources d8726b2566643ccabd7f0e6de29ca9b066576898` and pass `--sources /tmp/liblib-sources/docs` to replay.py. CI uses the recorded revision independently of current registry heads.

The first command enumerates every labelled simple graph on at most five vertices and checks the packing bounds against an exhaustive search. The generator checks both JSON plans and Lean masks byte for byte. Python builds conflicts independently by crossing revision buckets at every key, verifies membership against the two source cohorts and checks both partitions in each plan. The Lean verification script includes warning-fatal elaboration, named axiom audits and separate leanchecker replays.

To compare the package projections against original bytes, obtain the root lake-manifest.json at each listed repo/head independently. Store each as `CACHE/<blob>.json` without transcoding or newline changes. Run `python3 checks/locks/replay.py --replay CACHE`. This compares Git blob identities and package projections. The normal offline job uses the recorded fields. An observed blob ID alone cannot prove tree membership.

For the browser checks, serve docs on port 4173 and run `node docs/tests/locks.mjs` with Playwright 1.56.1 and Chromium installed. To update the data, retain source observations and exclusion reasons, then run `node checks/locks/generate.mjs --write` and recheck all counts, examples, page copy and regression expectations. The generator never fetches live data.
