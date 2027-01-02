# Scientific frontier

[Open the dashboard](https://svyable.github.io/LibLib/frontier/) · [Seven-day changes](https://svyable.github.io/LibLib/frontier/?delta=edits#browse) · [Target rechecks](https://svyable.github.io/LibLib/frontier/?tab=targets&now=gap#browse) · [Chemistry caveats](https://svyable.github.io/LibLib/frontier/?tab=catalogs&audit=yes#browse)

## Pinned statement index

[OpenAI math, families 388–391](openai-math.md) links the December 31 release's comparator statements, configurations and source declarations. It is a separate source snapshot outside the seven-day counts and contributor rankings. Run `node --test scripts/openai-math.test.mjs` to check the link and mismatch controls.

## What moved?

The scanner selects 22 public science and mathematics repositories. Each default-branch head is compared with a commit from that head's history at or before the seven-day cutoff. The build records both revisions, commit timestamps and the observation time. If there is no earlier commit, the project is a baseline and contributes no additions. A missing archive or catalog is reported as unavailable. The Pages cache key includes the UTC date, GigaLean revision and collector code.

The unit is an observed theorem, lemma or axiom declaration in a regular Lean file. Projects are independent. Forks, mirrors and vendored results can overlap. Never sum these counts to estimate unique scientific discoveries. No contributor ranking uses this feed.

| Observation | Meaning |
| --- | --- |
| Explicit gap | A recognized block contains a standalone sorry or admit token after masking comments and strings. |
| Proof body | A recognized theorem or lemma has a detected assignment with a body and no detected placeholder. Assumptions, unsafe dependencies and indirect placeholders may remain. |
| Axiom | A named axiom command was observed. |
| Unclassified | No conventional proof assignment was recognized. Equation syntax or macros can be missed. |
| Gap → body | The same path and lexical name retained the same normalized header through the first top-level assignment. A local marker disappeared and a body was detected. |
| Body → gap | The reverse transition with the same header check. |
| Other edit | The normalized block changed without meeting either transition test. |

The parser is a source heuristic. It recognizes common line-leading commands and keeps a lexical namespace stack. It excludes ambiguous duplicated keys in either revision from both sides, and records the omitted key count. It skips dependency, build, symlink and lakefile paths. Macros, scoped notation, unusual indentation, attributes, multiline binders and commands inside proofs can affect boundaries. Whitespace normalization is approximate. Identical local headers do not fix surrounding definitions, section assumptions, dependencies, or the mathematical meaning of the statement. A moved file can appear as a removal and addition. A gap exit can be a removal, a rewrite or a changed statement. Inspect both linked lines before drawing conclusions.

## Accounting and reproducibility

[LibLib.Frontier.balance](../../LibLib/Frontier.lean) proves the weighted transition identity. For any Boolean classification, opening count plus entries equals closing count plus exits. The build reassembles the four transition weights from each exported project with a baseline for both declaration presence and explicit gaps. Lean checks those weights against reported counts and the balance theorem. CI replays the module with leanchecker and audits the theorem's axioms. This certifies accounting under the supplied classification. It does not compile or certify the indexed third-party proofs.

After the [profile build](../profiles/README.md), use Python 3.11+, PyYAML 6.0.3, Node 22, the pinned Lean toolchain and a read-only public GitHub token in GH_TOKEN. Run from the checkout root.

```sh
python3 scripts/test_frontier.py
python3 scripts/frontier.py docs
bash scripts/frontier-verify.sh docs
```

A live rerun selects new heads and a new cutoff. To audit one comparison use the recorded SHA pair with the snapshot and changes functions in [the scanner](../../scripts/frontier.py). The audit reads bounded tar streams and never executes repository contents. [index.json](https://svyable.github.io/LibLib/frontier/index.json) records project coverage, pins and relative data paths. Each declaration row is name, path, line, kind, source status, change, prior line and prior status. A removed row uses the old source. A filtered JSON export adds the repository as column one and includes the snapshot metadata.

## Work still in review

Open proposals are sampled separately from default branches. For each project GitHub GraphQL returns up to 20 recently updated open PRs with at most 100 changed files per PR. A REST fallback checks up to two proposals and records a null available total. The snapshot exposes partial file pages and missing feeds. Inclusion requires a Lean path outside common dependency directories. The PR author and title are upstream metadata, not verification of the claim. Titles, heads and states can change after collection. The dashboard never counts proposed changes as landed results.

## Three complementary sources

- **Targets.** [GigaLean](https://github.com/ricfulop/mit-cba-gigalean) provides an older ranked snapshot. Downstream counts reflect its own estimates. The collector looks for each exact lexical name at the original path on a fresh default-branch revision. A unique name match does not ensure an unchanged statement. Missing names and unavailable files stay distinct. A megatheorem label records the source command. A mathematical problem can be solved even though a Lean file has an explicit gap.
- **Papers.** Each GigaLean paper ID and repository pair appears once. The same ID can have many project links. IDs include AFP and other non-arXiv entries. Associations and example paths do not measure paper completion. The GigaLean pin comes from the profile snapshot. The paper importer reports source row totals, accepted associations, malformed rows, conflicting association rows and exact projected duplicate rows. Unsafe or malformed links are not rewritten; if rows disagree on any of the five published fields for a paper/repository key, all rows of that key are quarantined. Identical projected rows may collapse to one association. The paper tab labels any quarantine as partial coverage and does not imply that omitted papers are absent or invalid. Targets retain their independent strict validation. [GigaLean MIT license](../recon/gigalean-cohort-LICENSE.md).
- **Chemistry.** [chemlib](https://github.com/FormalChem/chemlib) and [FormalChem](https://github.com/FormalChem/FormalChem) publish Apache-2.0 formalization manifests and semantic metadata. The importer joins active IDs, checks registration of the primary theorem, validates declaration uniqueness within a catalog, and shows a shortened first caveat where present. No listed caveat does not imply expert validation. The catalog's proof and axiom statements are upstream claims. See the pinned source for full context.
