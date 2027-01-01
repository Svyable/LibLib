# Chemistry status desk

A pinned snapshot of the Svyable chemistry cohort and its landed
artifacts, kept so that LibLib's chemistry coverage records the estate's
own verified presence — not only the upstream FormalChem/chemlib
catalogs that the frontier importer (`scripts/llchem.py`) mirrors.
Upstream catalog rows remain upstream claims, labelled as such there;
this desk records only what the estate itself has pinned, certified or
landed, each with its source.

## Pin

- Cohort source: `docs/elements/chemistry/chemistry.json` in
  [Svyable/lightcone](https://github.com/Svyable/lightcone), pinned at
  commit `fd9f67b1404a5cd5ab908128d55fae17e09d72a7` (registry snapshot
  `2026-12-31T22:03:55Z`; the 50-row registry landed via lightcone
  PR #100). URL and commit are pinned in [sources.json](sources.json).
- Counts recomputed from the pinned registry are in
  [counts.json](counts.json): **50 targets — 7 verified, 1 written,
  42 proposed** (registry labels).
- The registry's own internal source pins: `FormalChem/FormalChem` @
  `0f47d9e3`, `FormalChem/chemlib` @ `2ffd3133`, `Svyable/WaveLib` @
  `13031d2e`.
- A new retrieval is a new pin with a new date. This pin is never
  edited in place.

## Coverage statement — read before using any count

- **The two count sets are never collapsed.** `counts.json` keeps the
  registry counts and the owner-updated counts in separate fields.
  They differ in exactly two rows: CHEM-026 is `proposed` in the pinned
  registry and **certified, landed as a held draft** in the owner's
  record (Svyable/FormalChem PR #2 @ `5a569a06`); CHEM-022 is
  `proposed` in the pinned registry and **certified, staged packet
  only** in the owner's record (leaf SHA-256 `f35f31c5…`, no PR, not
  landed — counted as `certifiedStaged`, not `certifiedLandedHeld`).
  Quoting either set without naming which one misstates the board.
- **CHEM-026 is a same-name, different-statement case.** The certified
  leaf proves the owner's statement, which is broader than the
  registry target text (it adds endpoint-spread error-bound optimality
  and the zero-drive clause). The desk records both statements' scopes;
  it does not silently adopt either figure, and it does not edit the
  lightcone registry — moving that row is a separate step.
- **Verified means the registry's proof receipt exists at its pin**
  (CHEM-001, 002, 006, 011, 012, 013, 014). Receipts live in
  `Svyable/WaveLib` (CHEM-001, 002), `Svyable/FormalChem` (CHEM-006,
  013, 014) and upstream `FormalChem/FormalChem` (CHEM-011, 012, via
  merged PR #194). A receipt is a pinned source plus a CI run link in
  the registry row, reproduced in `targets.json`.
- **Held and failing states are recorded, not smoothed.** The two-film
  upstream draft (FormalChem/FormalChem PR #198, Sven's lane) has its
  `verify` check **failing** at observation; the desk says so.
  CHEM-026's PR is a held draft, not a merge.
- **Staged is not landed.** The arbitrary-design packet
  (`ThicknessDesignMatrix.lean`) is kernel-verified locally at pin
  `412fc98b` under Lean v4.37.1 modulo 10 enumerated proof-script
  repairs, and remains unlanded: no branch, no PR, no upstream task
  claim. It is not a registry row and is counted nowhere in the 50.
- **All 42 proposed rows are ready-to-verify** by the manifest test
  (pinned native source + stated falsifier + named consumer); the
  rolling next three are CHEM-022, CHEM-025 and CHEM-041, each with a
  named missing obligation in the manifest. Proposed is not a result.
- **Reuse labels follow the LibLib standard** (contribution-graph
  records, December 30): a citation, module import or similar name is
  NOT reuse. The only chemistry relation recorded in the graph from
  this desk is a *proposed transfer* (the design-matrix packet toward
  the two-film lane) — proposed, not adopted, earning no reuse count.
  The packet's `sources/` copies are byte-identical to the pin's
  files; that is an identical-source fact about the packet's inputs,
  recorded in the manifest, not a reuse claim about its theorems.

## Owned lanes (recorded, not duplicated)

- **Sven:** CHEM-004 (Kubo, the registry's one written row); the
  two-film molecule and upstream PR #198; CHEM-026's statement.
- **Dot:** the axis-design experimental-identifiability spine.
- **Muse:** the complementary arbitrary-design extension (the staged
  design-matrix packet).
- **Other owners:** FormalChem PR #194 (merged; CHEM-011/012 source),
  issue #193 (tanks-in-series; CHEM-018 defers to it), issue #180 /
  TASK-43b maintainer scope (CHEM-015/016), issue #197 (CHEM-014's
  companion).

AI assistance disclosed; all pins were verified live against GitHub at
observation time (2026-12-31).
