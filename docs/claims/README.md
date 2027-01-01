# Claim explorer

[Follow the shared threshold proof](https://svyable.github.io/LibLib/claims/?problem=erdos-514&claim=threshold) · [Negative results and dead ends](https://svyable.github.io/LibLib/claims/?collection=negative) · [WaveLib uses MathEconLib](https://svyable.github.io/LibLib/claims/?problem=blackwell-compression&claim=deterministic)

The curated graph links questions, statements, arguments, checks and sources. It has no score or solution counter. The Erdős corpus is a source, outside the library registry, merge counts, discovery feeds and credit ledger. Queries run locally. The existing declaration explorer still submits to GigaLean only on request.

## Reading #514

One problem connects three exact Palomar versions. Five targets in the broad package, three in the threshold package and one in the length package make nine. The two equality targets concern a single claim. The broad wrapper invokes the same threshold theorem and both packages contain the same CardinalSolution.lean Git blob. There are eight statements, of which six have their own Plasma AI result cards across two Benson digests. The other two are small-family results from the threshold package. Six source digests are linked on the entire problem page, including other authors.

A path that beats every power of the radius differs from a path that beats a positive power of the maximum modulus. The fixed comparison comes before the function. The power example allows a choice of exponent after the function. The threshold is a further question. No badge claims priority or settles the full catalog question.

The upstream problem page records both its own assessment and a label from Bloom’s catalog. A separate article can have an editorial decision or a published version while a corresponding Lean package has neither recorded here. The review of Oriike’s argument stays attached to that argument. The paper by Lewis, Rossi and Weitsman stays attached to its own literature record. Palomar registration alone supplies no verification status. The two package checks reported through Plasma AI are attributed to the source. LibLib has not replayed these Lean libraries.

## Data contract for contributing libraries

Use [evidence.json](evidence.json) as the example for another library. Keep the stable problem ID and the local claim ID when adding a proof. A new version, wrapper, repository or proof checker alone never creates a new claim. Document how the statements match, including conventions and quantifier order. The comparison is curated. No automated equivalence inference runs.

- Each problem has a discipline, question and claims. Optional notes describe an obstruction, failed approach or repair with a source. A failed proof leaves the statement undecided unless there is a separate counterexample.
- Scope is relative to the named question. Choose full, partial, variant, counterexample or alternative. A negative result can also carry a negative flag. Provide a precise statement and point to the exact source for all definitions and hypotheses.
- A Lean proof names a source, declaration, file and line range. Each source has a repository, full commit and Git blob IDs. An optional registration must match the existing snapshot by ID, version, repository and commit. The challenge link is a specification, never the proof. A written argument has a label and URL.
- Checks have an axis, a specific account of what was checked and a source URL. Attach a source-level check only if it covers every linked target in that package. Other checks stay on the proof. Related literature has separate checks. Omitted axes are unknown. CI links attest to successful workflows at the given commits and do not populate the kernel row.
- An application names another claim in the same question and the actual call line. A call to a result outside the indexed claims records the callee name. Include why the proof uses it. Check the namespace, hypotheses, pins and invocation by hand. The source scan guards against drift. It does not resolve identifiers or extract elaborated proof terms.
- The optional commitAuthor is the numeric GitHub account returned as author.id for that commit. The profile association is limited to source activity. Do not infer an account from a repository owner, paper or registry author name.

Link from any library with `/LibLib/claims/?problem=<id>&claim=<local-id>`. The declaration explorer checks the repository, path, qualified name, revision and line. The profile tab groups records by problem. The optional query parameter `q` accepts a project, claim, author name, result ID or topic.

## Reproduce the snapshots

Run from the repository root with Node 22+, Git and Python 3.10+ with PyYAML 6.

```sh
node --test scripts/claims.test.mjs
python3 scripts/check-claim-sources.py
git clone --no-checkout https://github.com/plasma-ai/erdos.git ../erdos
python3 scripts/import-erdos.py ../erdos --check
```

The source checker fetches only the listed public Lean files at immutable revisions. For offline use pass `--offline DIR` containing the original bytes named by Git blob hash. To exercise the UI, serve docs on port 4173 and run `node docs/tests/claims-browser.mjs` with Playwright Chromium installed.

The importer reads Git objects without executing upstream code. To update, pass `--revision` with a reviewed full commit, recheck source links, update the curated pin and review the test counts together. Digest offsets are internal to a snapshot. The index includes 1,221 problem records, 2,712 distinct linked digests, 127 theory cards and 30 declared dependency edges. The corpus defines a dependency as substantive use, which can include a hypothesis or definition. Problem links and citations are navigation only. Stale flags survive import. Refutations and 16 explicitly blocked research notes are searchable separately from 199 keyword leads. These searches do not exhaust all failed work in prose.

## Attribution

Plasma AI, [Erdős problems, an open record](https://github.com/plasma-ai/erdos/tree/14395a4a7365b2a9884b34bd8436f879cf6b9974), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). LibLib selected, reorganized and indexed page metadata, summarized source observations and added independent source links. See the [corpus conventions](https://github.com/plasma-ai/erdos/blob/14395a4a7365b2a9884b34bd8436f879cf6b9974/docs/anatomy.md). Problem numbering follows [Thomas Bloom’s catalog](https://www.erdosproblems.com/). Third-party works, quotations and source files retain their own terms. The importer does not copy problem statements, held files or third-party evidence assets. No upstream program code is vendored.
