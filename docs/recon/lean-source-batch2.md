<!-- SPDX-License-Identifier: CC0-1.0 -->
# Lean source directory continuation (500 staged candidates)

The first [73-candidate pilot](lean-source-cohort.md) and bounded Palomar
registration snapshot are live. This **separate metadata continuation** is read by the directory through a
source-specific adapter. It does not change any
tracked registry, rank, activity or proof count. The 500 additional distinct source slugs increase the directory from
1,222 to 1,722 source identities in the tested snapshot, subject to later
observed identity collisions. 59 tracked repositories remain unchanged.

## Exact source provenance

499 entries derive from the [MIT CBA GigaLean metadata manifest](https://github.com/ricfulop/mit-cba-gigalean/blob/f18de1706d65275d3675f01e8927ff660f5f1791/index/manifest.json),
revision `f18de1706d65275d3675f01e8927ff660f5f1791`, Git blob
`95069a1d5517efb9299dcbe71719848baba189ea`, checked at
2026-12-29T01:04:15Z. The original [MIT notice](gigalean-cohort-LICENSE.md)
applies to metadata derived from GigaLean. Underlying repository content
retains its own licensing. No indexed proof body, declaration shard, or
source tree content from the 499 projects was downloaded.

Against the exact merged LibLib baseline
`307f22ee2ccb28526522be76e2e6ee41c1814d3a`, eight pinned data blobs
establish 1,222 casefolded repository slugs, 1,249 after explicit
rename aliases, 118 known numeric repository IDs and 1,029 opaque node
strings. Of 7,105 distinct Lean4 manifest rows, 1,112 already match a
known directory slug or alias. The remaining 5,993 are source-index gaps,
not independent verified libraries. Exclude 3,328 Palomar-sourced rows,
19 non-GitHub-source labels, three explicit divergent forks, eleven
unpinned rows and six zero-Lean-file rows; 2,626 eligible metadata rows
remain. These mutually exclusive exclusions are replayed in the
validator, not inferred from the live GigaLean web counters.

The preferred source pool has 598 rows from transitive Lake,
Lake projects, Reservoir metadata provenance, curated sources, Lean
Zulip, organization discovery, active Lean, arXiv and polyglot Lean.
Selection is ordered by provenance category then casefolded slug, **not**
stars, theorem counts or file counts. Thirty conservative review holds
retain related-looking names, same basename or same exact revision as
already-known/earlier source candidates, or explicitly named
related-copy/diagnostic sources. They are review holds, **not inferred
fork/rename identities**. No global node ID is decoded. The resulting
568-row preferred pool supplies the first 499 exact-pinned candidates;
69 preferred candidates remain for a later cohort.

The 50 and 100-row prefix checks verified positive source-reported Lean
file counts, exact revision formats, unique source slugs, no known
alias collision and no Palomar discovery source. The full 499-source
cohort applies the same checks. All 499 have unknown independent live
identity, visibility, archive/fork status and license grant. These
metadata counts do not establish source availability or source builds.

## Candidate categories (not audited project kinds)

| Source-derived category | Rows |
|---|---:|
| Unknown Lean source | 204 |
| Research result or corpus | 143 |
| Polyglot source candidate | 52 |
| Verification or scientific project | 32 |
| Domain or conjecture project | 30 |
| Package or dependency candidate | 26 |
| Tool or benchmark | 9 |
| Foundation or tool project | 2 |
| Research formalization | 2 |
| **Total** | **500** |

These labels derive from source tier/provenance, not inferred project
quality. In particular, even a package or dependency candidate is not
yet independently established as a reusable formal library. Mirror
relationships and repositories sharing some content are unresolved.

## Direct source observation: sets of uniqueness

The additional direct candidate is
[peterburton1728/sets-of-uniqueness](https://github.com/peterburton1728/sets-of-uniqueness/tree/762cddb5aaeb65099762cb79339ad09fcd1a2565),
which is absent from the GigaLean manifest and held directory. Explicit
public repository ID `1515850928` and opaque node
`R_kgDOWloMsA` do not collide with the pinned known identity sets.
The exact non-truncated Git metadata tree lists 72 Lean source files,
including 32 in the ported BorelDet folder. Lean 4.37.1, Mathlib pin
`58f6e1abecd1dd1ec62c854c5c1d0aa266502bcf`, Apache-2.0 LICENSE and
the BorelDet NOTICE are pinned by source blob. The NOTICE credits
Sven Manthe's
[A formalization of Borel determinacy in Lean](https://github.com/sven-manthe/A-formalization-of-Borel-determinacy-in-Lean/tree/42bc874b2357ca7e7573b31854a0d09761e11e41)
and reports changes for the current toolchain. The source files
`InteriorSolution.lean` and `UnionSolution.lean` and the author's proof
report are linked by immutable source metadata. Author-reported
verification is **not** our independent kernel replay or hosted CI.
File counts include dependencies/ported content and are not original
proof or theorem counts.

## Reproduce

From the repository root:

```sh
python3 scripts/validate-lean-source-batch2.py --pinned-baseline
```

Optional full source metadata replay:

```sh
python3 scripts/validate-lean-source-batch2.py --pinned-baseline --giga-manifest /path/to/index/manifest.json
```

The second command validates the manifest Git blob, recomputes every
source exclusion, review hold, priority pool and selected source
record. The CI uses one bounded exact public metadata file download,
not a repository API crawl or proof-shard fetch. No tracked merge jobs
or independently audited proofs are added by this batch.
