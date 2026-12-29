<!-- SPDX-License-Identifier: CC0-1.0 -->
# Lean source coverage pilot (73 candidates)

This is a standalone data-only discovery cohort, not a new leaderboard,
not proof-level ingestion, and not a claim of 73 independently audited
Lean libraries. The generic directory reads the related JSON through a source-specific
adapter; its rows remain discovery-only. Existing tracked, Reservoir, Agda
and Rocq cohort files and rankings remain unchanged.

## Exact sources and overlap

| Source | Exact source revision | Evidence | Rows in this pilot |
|---|---|---|---:|
| GigaLean (MIT CBA / Ric Fulop) | [f18de170](https://github.com/ricfulop/mit-cba-gigalean/tree/f18de1706d65275d3675f01e8927ff660f5f1791) | [Manifest](https://github.com/ricfulop/mit-cba-gigalean/blob/f18de1706d65275d3675f01e8927ff660f5f1791/index/manifest.json), [registry config](https://github.com/ricfulop/mit-cba-gigalean/blob/f18de1706d65275d3675f01e8927ff660f5f1791/config/registry.json), [summary](https://github.com/ricfulop/mit-cba-gigalean/blob/f18de1706d65275d3675f01e8927ff660f5f1791/api/summary.json) | 72 |
| Mathlib downstream list | [21daec30](https://github.com/leanprover-community/mathlib4/blob/21daec3045c2cc9e9a92164cc95a9defd72ebcaa/scripts/downstream_repos.yml) | [Community project page](https://leanprover-community.github.io/lean_projects.html) | 2 |
| Reservoir delta | [19a57dd3](https://github.com/leanprover/reservoir-index/tree/19a57dd3209450e64444a1666c54d2cd9b7ed0c4) | Two new metadata paths since 393f50de, actual source slugs and opaque IDs | 2 |

The GigaLean public manifest contains 7,109 rows at 2026-12-29T01:04:15Z:
7,105 distinct case-folded Lean4 source slugs, plus 4 other-assistant
rows. The pinned LibLib baseline 9ef85c98 has 1,126 distinct source slugs,
or 1,153 with the recorded rename aliases. The exact slug overlap is
1,019, leaving 6,086 unmatched Lean4 manifest rows. This is a source
index gap, not an estimate of independent mathematical libraries.
3,349 unmatched rows labelled `palomar_registry` are expressly excluded
from this pilot to avoid overlapping the separate Palomar review.

The source list of 35 significant Mathlib downstream entries has 25
exact existing slugs and eight old slugs whose current canonical links
are already listed on the community project page. Two projects are
genuinely novel by the observed slug/alias comparison:
`mcdoll/DynamicalSystems` and `mcdoll/DispersiveEquations`.
Their repository identities and current branch heads were observed on
GitHub separately. The first is also in the GigaLean manifest; the second
is not, so its Lean file count is unknown rather than zero.

The Reservoir tree now has 1,030 metadata paths, up by two from 1,028;
137 old paths changed and none were deleted. The two new metadata paths
are not the repository source names:
`amlalabs/fictionet` → `amlalabs/fictionet-sdk`,
`lescommitters/quantityspec` → `LesCommitters/quantity-spec`.
Both actual source slugs, opaque source IDs and public API numeric IDs
were observed, and both also occur in GigaLean. The metadata pins retain
their distinct source heads where timing differs. No opaque ID decoded.

## Selection and confidence

70 hand-selected GigaLean candidates from mathematical formalization,
reusable proof components, scientific computing and verification
infrastructure; no attempt to maximize counts or ingest proofs. Add one
new downstream-only source and two distinct Reservoir delta sources
also present in GigaLean. Result: 73 distinct candidate slugs, not 76
source references. Of these, 14 are provisionally reusable proof-library
candidates, 13 domain formalizations (possibly standalone projects),
25 verification-software projects, 10 tools, 7 scientific-computing
projects and 4 proof corpora. Category labels are our review judgments,
not build status or the donor's trust level.

Four explicit numeric identity IDs and four opaque node strings were
observed, checked against 65 numeric and 1,025 opaque strings actually
present across the pinned directory, identity-observation and version
files. None collided. The other 69 candidates retain nulls for live
identity, archive, fork, license and visibility. Exact GigaLean source
head and positive file count are metadata observations, not our proof
verification. GitHub license labels are not a license audit.

Metadata derived from the MIT-licensed GigaLean index; preserve the
[original MIT notice](gigalean-cohort-LICENSE.md). Individual repositories
retain their own licensing. No declaration/proof-body shards, code,
underlying proof contents or large dataset were downloaded. The cohort
stores only source metadata, original candidate classifications and
provenance.

## Reproduce the validation

From the repository root:

```sh
python3 scripts/validate-lean-cohort.py
```

To independently check the exact pinned GigaLean source manifest (only
a 2.77 MB metadata JSON; no proof shards), obtain the file at the linked
revision above and pass `--giga-manifest /path/to/manifest.json`.
The optional check validates the Git blob hash and per-row metadata.
The normal offline check verifies slug and alias uniqueness against the
existing cohorts, explicit identity collision safety, exact head shapes,
source counts, type/status boundaries, and exclusion of the Palomar
discovery label. It refuses fabricated named proof audits. Candidate
proofs audited by this pilot: zero.

This separation allows future batches to scale without touching the
live activity-score denominator, contributor rankings or provenance
gates, and gives the directory team a bounded feed to integrate only
after review.
