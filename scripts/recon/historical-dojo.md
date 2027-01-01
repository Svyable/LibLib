# Historical LeanDojo and native occurrence pilot

This is additive source-side evidence for the existing provider-lineage adapter.
It does not connect the gateway, change ranks, mirror the corpus, replay a
proof, or infer independent adoption. Live LeanDojo-v2 remains unavailable.

## One immutable historical split

Kaiyu Yang, *LeanDojo Benchmark 4*, version v10 (July 14, 2024),
[Zenodo 12740403](https://doi.org/10.5281/zenodo.12740403), CC BY 2.0
([license](https://creativecommons.org/licenses/by/2.0/)). Credit the paper
authors Yang et al., [LeanDojo: Theorem Proving with Retrieval-Augmented
Language Models](https://leandojo.org/). Official archive 68.1 MB; published
MD5 25e1ee60cd8925b9d2e8673ddcc34b4c was not independently computed.

The [immutable mirror revision](https://huggingface.co/datasets/1337xyz1337xyz/leandojo-benchmark4-v10/tree/b4518b8fd6d2353f23793889700ed02a6bfc31fe)
was read twice (second read matched SHA-256), only random/test.json (7,129,686 bytes; 2,000 JSON rows;
exact SHA-256 in receipt). The mirror labels its repository Apache-2.0; the
original dataset license remains CC BY 2.0. Underlying Lean source licensing
is separate. We retain only factual provenance and two short tagged tactic tuples, not the split or tactic states. We did not verify full mirror equivalence to the Zenodo archive.

The first raw row, ContinuousAt.comp_lowerSemicontinuousWithinAt_antitone,
has an empty traced_tactics field. Its actual pinned source nevertheless
directly invokes a named theorem. Missing traces therefore cannot establish
absence of dependencies. Two names inspected from the separate filtered
viewer were not found in this downloaded random test split.

## Two immutable raw trace rows, two viewer observations, one native control

Out of 2,000 raw split rows, 898 contain at least one nonempty annotated
premise list. The remaining 1,102 do not establish an absence of dependencies.
The first two qualifying single-premise tactic rows are row 3/tactic 0 and
row 4/tactic 0 (zero-based). The former simplifies the definition
CategoryTheory.Equivalence.invFunIdAssoc at line 346 of
Mathlib/CategoryTheory/Equivalence.lean; the latter rewrites using the theorem
ENNReal.rpow_one at line 732 of Mathlib/Analysis/SpecialFunctions/Pow/NNReal.lean.
Exact source, annotation names/locations and file blobs were cross-checked.
These two reduced, tagged tactic tuples are derived from the historical
LeanDojo dataset, credited above under CC BY 2.0.

The [filtered public viewer](https://huggingface.co/datasets/LLParallax/LeanDojo-Benchmark4-filtered)
displayed annotated occurrences from Mathlib 29dcec074de168ac2bf835a77ef68bbe069194c5.
The viewer repository head was separately observed, but the actual rendered
rows were not verified to that immutable revision. Its metadata did not
declare a license; no copied rows or tactic states are retained here.
Only declaration names, file/source pins and observed relations are retained.
Mathlib's pinned lean-toolchain says v4.10.0-rc1.

* EisensteinSeries.vecMul_SL2_mem_gammaSet invokes IsCoprime.vecMulSL at
  source line 64. The observed annotation resolves a lemma.
* Matrix.toBlocks₂₂_diagonal unfolds Matrix.toBlocks₂₂ at source line 313.
  The target is a definition, not a theorem.
* MEL #2072's Ramsey tradeoff_error_bound explicitly invokes the same Bellman
  residual theorem at source lines 134 and 136. One pinned relationship, two
  occurrence locations. The Bellman file is byte-identical between the fork
  consumer's revision and the specified upstream revision.

All five relationships were corroborated against actual immutable GitHub
source pins. The viewer observations are not claims of membership in the
downloaded random split, independently reproduced elaboration, complete
proof dependency closure, or kernel acceptance. The native source control
is distinct from the historical provider.

## Reproduce the source adapter

`node --test scripts/recon/historical-dojo.test.mjs` gives synthetic
regression controls for the exact factual receipt. Use
`resolveHistoricalDojo(receipt, read)` with a reader supplying verified
Git blob bytes. Actual source readback, declaration location and kind
checks were performed separately against the immutable GitHub pins.
Like the existing provider-lineage adapter, the reader is responsible for
verifying the Git blob identity. This pilot does not implement a crawler,
fetch unrelated datasets, or perform proof-body extraction. It deliberately
does not turn textual mentions or trace occurrence counts into credit.
