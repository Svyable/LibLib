# GLₙ semantic bridges

[Explore the index](https://svyable.github.io/LibLib/bridges/) · [Separate statement review from proof checks](https://svyable.github.io/LibLib/bridges/?review=unreviewed#explore) · [MIT report](https://math.mit.edu/~drew/gln/bridges/index.html)

Andrew V. Sutherland and collaborators authored the statements and bridge proofs. The [GLₙ authors](https://github.com/constantterm/gln/tree/2e2c0bfdd88ec0fd0bc137d3b503558aeb2d7474) supplied the underlying results. LibLib indexes the January 1, 2027 16:24 UTC edition. All source material and proof artifacts remain with their publishers. The index adds no merge, authorship or ranking credit.

## What a row means

A row pairs a Mathlib proposition with a named derivation. Its ID is the MIT section anchor and the suffix of the corresponding GlnBridges theorem. The title is a short LibLib search label. Follow the checked statement file for the exact hypotheses and definitions. Eight statement files later received comment edits. Those entries link to both copies and the published diff.

The results field gives the upstream theorem family from the report, including indirect uses. It does not attempt to reconstruct a minimal dependency graph. For example, the Maass newform family includes Selberg's bound even though one specialization takes a spectral parameter as input. Each Results link opens the corresponding theorem statement in GLₙ's pinned Challenge.lean. MIT used Results.All for the actual derivations and reports a five-line build patch. The separate catalog snapshot of GLₙ carries its own revision.

Review status follows the report's disclosure about the single later addition. The combined Hodge and Galois statement requires both conditions for the same witnesses. It has shared verification evidence and no reported statement review. Review status says nothing about acceptance of a conjecture by the mathematical community.

Each row points to one challenge set. Count the eight outcomes once per distinct set even when many statements match a search. They include export preparation, comparison and kernel runs. Comparator uses the allocator-adjusted log for Langlands and Further. Standalone con-leche and con-ron use the 4.37.0-rc2 logs. The earlier 4.36 runs and extra p-curvature Comparator retry are excluded. The four con-ron capacity stops in the matrix mean no verdict. The files named after challenge sets contain intentional proof placeholders. The separate bridge sources and axiom reports show the derivations.

## Reproduce

Run the offline checks from the repository root with Node 22.

```sh
node --test scripts/bridges.test.mjs
```

For a fresh comparison to the linked sources, use Python 3.11+ with Beautiful Soup 4 installed. Use an empty cache for a fresh read, or the same directory for an offline repeat.

```sh
python3 scripts/index-gln-bridges.py --cache /tmp/liblib-mit-bridges
```

The script checks the report digest, 43 check-machine input files, the three build source lists, challenge names, proposition and theorem headers, axiom reports, log outcomes, export hash lists and upstream declaration locations. The SHA-256 map is relative to the MIT bridges directory except for Challenge.lean, which refers to the pinned GitHub file. Export hashes are publisher metadata. The script never downloads the large exports or reruns kernels. Source comparisons are lexical and cannot establish mathematical equivalence.

The optional `--write` flag rebuilds the snapshot using the existing manually curated titles and result-family associations. A changed edition requires review of the page pin, attributions, scope, review exceptions, logs, links and tests before updating the digest. Keep prior evidence separate when sources diverge.
