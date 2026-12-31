# Coverage benchmark: 31 December 2026

We compare provider-defined units and exact dated sets, not percentages of all mathematics. Discovery, tracked history, searchable parsed declarations, registered works and independent verification are deliberately separate.

| Source and unit | Measured coverage | Limitation |
|---|---|---|
| GigaLean Lean 4 repository names (pinned manifest) | 7,440/7,440 (100%) current searchable directory | Includes 19 explicitly GitLab-hosted records; only 251/7,440 (3.37%) tracked |
| Reservoir listed source repositories (pinned package metadata) | 1,030/1,030 (100%) current directory | 171/1,030 (16.60%) tracked; 600 historical aliases are not extra projects |
| Legacy Lean 3 community project list | 15/20 (75%) current; 19/20 (95%) after held #82 | One genuinely absent legacy project: gebner/super2; no claim of exhaustive Lean 3 |
| GigaLean profile handles | 3,257/3,257 (100%) displayed references | 1,052 linked records; handle presence is not identity verification, authorship or merit |
| Pinned GigaLean declaration manifest | 3/31 (9.68%) exact repo-head projections, 270,848/4,367,585 (6.20%) parsed locations | 28 missing project-heads; parsed definitions, lemmas, axioms and instances, not checked proofs |
| Palomar current registered result IDs | Existing published 34-ID pilot (0.73% of same-release 4,677 total); all 4,677 collected in merged main job | Deployment failed after collection due to GitHub installation rate limit; full catalog not yet public |

The live directory includes 7,502 Lean names: all 7,440 GigaLean Lean4 names plus 62 additional names. The **held** #82 projection includes 10,139 names (2,699 outside that dated GigaLean denominator). It is not independently browser-verified on its latest exact head and is not live. Raw discovery includes projects with historical-only evidence, inactive repositories, tools, forks and snapshots. It is neither a count of licensed independent libraries nor a proof count.

The latest official Reservoir metadata tree has the same 1,030 package paths as our pin, no added/removed entries, and 119 changed metadata blobs. A path identity is not a verified current repository identity. That revision still needs source-ID/rename reconciliation. Source-reported licensing is not a legal audit; six pinned packages have unknown license. The 281 additional historical direct-dependency references contain 223 not yet exposed by the live directory, all exposed by held #82.

The historical Lean 3 list is an independent counterexample to a global-completeness claim. Four previously hidden names exist in the raw census and held directory. The fifth, gebner/super2, is a genuine missing discovery record: public GitHub ID 225600688, master pin [9bc5256c](https://github.com/gebner/super2/tree/9bc5256c31750021ab97d6b59b7387773e54b384), [native Lean 3.34.0 package descriptor](https://github.com/gebner/super2/blob/9bc5256c31750021ab97d6b59b7387773e54b384/leanpkg.toml). Its license is unknown. Do not score it or claim a current successful build. The historical list is maintained by the Lean community: [pinned registry](https://github.com/leanprover-contrib/leanprover-contrib/blob/549f3b941f4652d005fc0145477199574902f62f/projects/projects.yml), [public page](https://leanprover-community.github.io/lean3/lean_projects.html).

## Reproduce (offline, fail closed)

The JSON ledger records exact source URLs, input hashes, revisions, date, scope, missing projects and observations. Preserve the actual downloaded inputs as `INPUT_DIR/<key>.data`; run:

```sh
node scripts/coverage-benchmark.mjs INPUT_DIR
node --test scripts/coverage-benchmark.test.mjs
```

The validator checks exact SHA256 or Git blob hashes, unique source units, direct set containment/equality, the missing legacy names, the pinned declaration manifests and Palomar first-page membership in the historical pilot. It rejects a changed snapshot rather than inventing an as-of result. Live URLs may change: if original bytes cannot be recovered, mark the old observation unreplayable from current public endpoints, and construct a new dated benchmark instead. Actual counts were independently computed from the public source bytes; synthetic tests exercise the set logic, not live network availability. The measurement dataset itself is not recopied.

The full Palomar traversal receipt is [exact main run 52991884096, job 164076245401](https://github.com/Svyable/LibLib/actions/runs/52991884096/job/164076245401). The full collection (188 pages, current revision 4680, zero omitted source summaries) succeeded, but configure-pages failed due to API quota. The public catalog returned 404. A same-release direct first-page observation confirms the provider totals and is distinct from deployment. Full exact current cross-repository overlap awaits the published catalog; no inferred matches are counted.

GigaLean MIT metadata and Palomar CC0 records remain attributed; the original repositories retain their own rights. Mathlib's native [API documentation](https://leanprover-community.github.io/documentation.html) is a compiled-library documentation source, not comparable to a parsed multi-repository manifest by a raw total. For a declaration-level comparison, export resolved named constants at the same exact repository/toolchain revision, distinguish theorem/definition/axiom and public/private/generated names, and check keyed set differences. Only then report completeness against that denominator.

## Next useful coverage, not volume

1. Land and deploy the held discovery expansion after its actual browser checks.
2. Add the one missing pinned Lean 3 record and legacy scope labels (separate from current Lean4), then reconcile Reservoir's changed metadata.
3. Complete the Palomar public deployment and compare exact source-repository IDs without equating result IDs with repositories or names with contributor accounts.
4. Expand only the 28 manifest-declaration gaps with legal, bounded, pinned metadata ingestion; one huge parsed project accounts for most missing rows, so prioritize by useful scope rather than headline volume.
5. Keep exact GitHub IDs, opaque provider node IDs and casefolded host-qualified names as separate evidence namespaces; merge aliases only with observed binding. Track private, removed, unavailable, stale, unknown-license and unsampled separately. 

The strongest defensible claim is coverage against explicitly enumerated public denominators. No finite set of current public registries establishes that every Lean library worldwide has been found.
