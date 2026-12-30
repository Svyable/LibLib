# Contributor hypergraph: three-account audit

An additive, bounded evidence explorer at `docs/contribution-graph/`. It does not replace LibLib's existing repository/PR rankings, GigaLean directory, credit index, or proof-reuse detail page.

The three requested subjects are the public GitHub accounts with numeric IDs 129682319 (Svyable), 1121490 (bocowgill), and 98733450 (zianyan233). A cited collaborator appears only as an endpoint of relevant documented relationships. The public profile snapshot's GigaLean associations and inventory units are reproduced with the source date, revision and SHA-256. A missing LibLib numeric match for zianyan233 is **unknown** activity, not zero. GigaLean figures are indexed repository-owner footprint, not personal proof authorship or contribution counts. Earlier or newly added records may be absent from this bounded snapshot.

## Relationship types

- **Ownership and fork lineage (no credit):** compare the five exact source and fork head revisions. GitHub compare reports commits ahead/behind and changed paths relative to the merge base, not a user's authored theorem delta. For the three Mathlib default forks all have zero ahead and zero changed Lean paths in those comparisons. The Svyable MEL fork has positive changes but no inferred personal credit. Nondefault branches are separate candidates; their named commit actor is not proof of sole authorship, originality or kernel acceptance. Two source/refactor commits for Bartle–Graves are one candidate work. The strong Jensen source has a source-identical focused kernel receipt, not upstream acceptance. The projection refactor is not a new theorem simply because it has a meaningful branch name.
- **PR author and event actor:** one authored PR is a source-bound observed account role, distinct from opening, closure or merge. For MEL #1214, Tetsuya authored, Bo merged and closed; the closure is not another merge. For design #1562, Sven opened and Bo closed. No conclusion about why an issue was closed, research value or acceptance follows. Unknown historical event actors/times are not invented.
- **Substantive review and comment:** exact review/comment receipts document what was actually discussed. Review does not imply proof import or independent validation. A documented review-adoption edge connects MEL #2017 to #2018 via the latter's explicit attribution. A discussion edge links #1958 to #2019, not an imported theorem or authorship transfer.
- **Mathematical declaration and native use:** use the existing pinned `docs/reuse/pilot.json` six distinct (provider PR, declaration, client PR) invocation triples, with exact declaration, resolved client definition and invocation source pins; the client status remains what the source pilot recorded. Definitions in the three current draft examples have exact source and CI receipts. Do not double-count duplicate invocation triples or infer global theorem priority.
- **Upstream merge receipt:** old providers from the reuse pilot may have observed merge commits with unknown merge actor. New event-specific merger data are explicitly attributed only when independently found in GitHub's event record. No owner inventory becomes a work edge.

## Offline construction and validation

`observations.json` contains the bounded, individually checked public records and profile observation pins. `scripts/contribution-graph.mjs` deterministically joins the exact existing reuse-pilot Git blob into graph nodes/edges, validates relationships and checks the checked-in `pilot.json`. It refuses changed reuse bytes or mismatched work pins. This is a reproducible **assembly**, not a live global ingest or source authentication system. The reviewed seed records can be extended in versioned snapshots; automated comprehensive collection of all PR/issue events, authorship, commit-lineage and declaration deltas, identity correction, and source verification remain separate tasks.

```sh
node scripts/contribution-graph.mjs --check
node --test scripts/contribution-graph.test.mjs
python3 -m http.server 4173 --directory docs
# With Playwright and Chromium available:
node docs/tests/contribution-graph-browser.mjs
```

The browser uses explicit hyperedge endpoints and typed source links. Every graph filter changes only the view, not the recorded attribution. Distinct evidence units remain distinct; no composite math or merit score is formed. An absent edge is not evidence of absence. The graph does not claim Lean equivalence of the JS validator.
