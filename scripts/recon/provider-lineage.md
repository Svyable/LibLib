# Bounded Formal Papers and LeanDojo source adapter

This is a source-side recon pilot for the existing declaration lineage model, not another permanent registry, a deployed UI, a corpus mirror, a proof verifier, or a ranking change. The fixture contains one inspected paper and one synthetic LeanDojo tuple. Once the existing lineage owners settle, its two declaration nodes and one source-use edge can be reviewed for promotion into the existing graph. Preserve versioned paper identity, the actual dependency lock, publisher report versus independent replay, and author/formalizer distinctions.

## Reproduce

- Offline synthetic controls: `node --test scripts/recon/provider-lineage.test.mjs`
- Explicit bounded online source check: `node scripts/recon/provider-lineage-check.mjs` (six pinned files, at most 2 MB each, fail closed on network or blob mismatch; never execute downloaded code).
- The adapter's read callback must return a blob whose identity is independently verified. The online checker verifies Git blob SHA-1 over raw bytes. Synthetic unit fixtures intentionally use mock source, not a substitute for this check.
- Neither check invokes Lean or proves kernel acceptance. No automated crawl, score change, or submission.

## Real observation

The primary source is arXiv:2407.14091v1 (Hao Huang and Yi Zhang, CC BY 4.0). Google DeepMind's independently authored *formalization* is Apache-2.0, reports autonomous creation, no source-author contact, agent-reviewed, standard-only axioms and no development sorries. These are publisher-reported, not independently replayed here. The formal statement is mapped by the publisher to Theorem 1.1; its exact proof contains the explicitly named EKR premise. The dependency lock resolves PaperLib to the historical revision in the fixture, not current PaperLib. Both formal code endpoints are from the same reported organization, so this is structural reuse, not independently adopted credit.

Primary: https://github.com/google-deepmind/formal-papers/blob/1414e19d22a79753b4e03ff054e3df1bd83079c9/README.md

Paper package: https://github.com/google-deepmind/formal-papers-2024/tree/386f845dce130a8604f86e8df99303918c544a9f/arxiv/2407.14091

Paper-level axiom union can include megatheorems used only in appendices; per-declaration unconditional status requires a named audit. A tagged megatheorem backed by a private axiom is different from a definition of an open conjecture and from a proved theorem with explicit hypotheses. Never infer exact scope from title similarity or that a publisher's report is independent validation.

## LeanDojo-v2

MIT source at https://github.com/lean-dojo/LeanDojo-v2/tree/bb0f4cb486f47e15eb817373d9e38029c0683a47. Its TermInfo premise traces include resolved names and locations; get_annotated_tactic produces a tagged tactic and list of premise provenance. This is an elaborator-observed occurrence, not necessarily the entire closed proof-term dependency graph. Extraction can omit dependencies and tactics. The benchmark DOI https://doi.org/10.5281/zenodo.8040109 is historical Lean4 Mathlib 29dcec07; dataset access was unavailable and licensing not independently retrieved. Adapter tests are synthetic, zero actual rows observed. A later dataset pass must pin dataset version/license and extractor revision, resolve every path against its native source repository+lock, and classify proof success separately. Do not merge by name alone, infer adoption from a shared owner, or treat an unavailable dataset as a negative proof result.

No source code copied from either provider. The narrow fixture checker understands only this pinned versioned arXiv metadata layout; general YAML ingestion would require safe schema parsing, not these fixture-specific line checks.
