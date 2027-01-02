# Arithmetic tensor curve: exact external verification evidence

[Original MIT verification report](https://math.mit.edu/~drew/arithmetic-tensor-curve/) · [OpenAI pinned family 389](https://github.com/openai/math/blob/a2bbc6fd79ca59f967fa6599169d1e688ca75185/CONTENTS.md#family-389).

This is a source-qualified metadata adapter, not a port, proof claim, or a new contributor ranking. Andrew V. Sutherland is credited as the independent verifier of the OpenAI authors' published formal statements. MIT's January 1, 2027 report (edition observed 16:55 UTC) reports 88/88 selected checks over eleven challenge files. A separately indexed 16:02 UTC copy reports the same pass count. The original report remains the authoritative log and export source. Earlier memory-stopped checks had no verdict; the nine successful selected retries are counted once, not added to the total. Older kernel versions that declined an exported type kind are not accepted checks.

For each of the 11 challenges we fetched the exact Lean statement file, comparator JSON and solution module at immutable revision a2bbc6fd79ca59f967fa6599169d1e688ca75185. We recorded 33 Git blob identifiers and exact theorem header line locations, plus six small reference/build metadata files. The 4,598 challenge lines are the actual sum of source-file lines, not a proof count. The challenge files intentionally end their target theorem with a proof placeholder. The separately linked solution source has the named theorem header; header presence is only a source observation. The original MIT report supplies the independent check verdicts; LibLib did not download or locally replay the proof exports, compare their artifact hashes, or reproduce the check machine.

The report's eight selected checks comprise one challenge export operation, the three statement/comparison paths (Comparator, con-leche and con-ron compare), and four additional export kernel checks. This is not eight separate proofs or eight independent kernels per theorem. The check config specifies the standard three permitted axioms; the independent report says the selected verification passed at the exact challenge statements. No formal equivalence to classical conjectures, no equivalence to the separate GLₙ library or its 52 semantic bridges, no new named-declaration dependency proof, and no additional Svyable/LibLib credit is inferred.

Run the local metadata regression without contacting the provider:

```sh
node --test docs/bridges/atc/model.test.mjs
```

An edition change requires checking the original report and re-reading the exact challenge, JSON and solution source identities, then updating the model's expected pins and tests. No code from OpenAI or MIT is redistributed; only factual source metadata, check labels and links are included.
