# Adoption star charts: verified Lean reuse, by evidence level

Star charts count attention. This board counts load-bearing reuse: a
contribution is decorated only as far as its evidence reaches, and the
top decoration — the reuse receipt — is issued by a compile experiment,
not by being noticed.

## The five levels

- **L1 Referenced** — explicit source invocation of the donor declaration
  by the caller, observed at exact pins.
- **L2 Checked** — caller and donor compile: the client carrying the
  invocation has successful CI at its pinned head (hostedCI evidence).
- **L3 Replayed** — independent kernel replay with axiom audit of the
  client, reported separately from the client's own CI.
- **L4 Dependency verified** — the removal experiment: the unchanged
  caller fails when the isolated donor declaration is removed, and
  passes when it is restored. This is the reuse receipt.
- **L5 Independently adopted** — an L4-verified dependency is
  incorporated by an independent downstream contributor.

Launch state, computed from the files below: **L1 = 12 distinct
declaration edges, L2 = 12, L3 = 3, L4 = 0, L5 = 0.** The L4 tier is
empty because the controlled donor-removal experiment has never been
run; L5 is empty because there is no L4-verified dependency to adopt.
The empty tiers are the story of the board, not a gap in the data.

## Foundation — nothing here is a parallel schema

`LibLib/Registry.lean` already formalizes the vocabulary this page
uses: `ReuseEdge` (exact caller and callee `ArtifactId`s; a different
revision of either endpoint is a different edge), `ReuseReceipt` (an
edge plus issuer and reference), `Ledger.distinctReuseEdges`
(deduplication of edges, never repeated citations), `EvidenceKind`
(build, standardAxiomAudit, kernelReplay, hostedCI) and
`HasRequiredEvidence`. Levels L1–L3 are rendered **live** from the
source-observed reuse pilot at [`docs/reuse/pilot.json`](../reuse/pilot.json)
— 12 distinct (provider PR, declaration, client PR) triples from 7
Svyable provider PRs into 5 MathEconLib draft clients authored by
another account, all 5 clients with successful pinned CI, and 1 client
(#1920, 3 edges) with an independently reported fresh kernel replay.
Nothing from the pilot is copied into this directory.

## How `receipts.json` extends the pilot format

`receipts.json` is the extension layer for what the pilot does not
carry: the level definitions, the L4/L5 records, the survival log, the
candidate queue and the exclusions. Exactly how it differs:

- An L4 record **wraps a Registry-shaped `ReuseReceipt`**: an `edge`
  whose `caller`/`callee` are full `ArtifactId` records (library
  coordinates, revision, module, declaration, toolchain, dependency
  digest, signature digest), plus `issuer` and `reference`. The wrapper
  adds an `id`, a `status` (active/retracted, retraction reason
  required) and the `removal` evidence block — `withDonor` pass,
  `withoutDonor` fail, `restored` pass, each with its build evidence —
  which Registry.lean deliberately leaves to the workflow. A timeout in
  the without-donor recheck is inconclusive and cannot be recorded as a
  receipt.
- An L5 record names the L4 receipt it adopts, the independent adopter
  (explicit GitHub numeric account ID) and the pinned downstream
  artifact.
- A survival check records an edge's declaration re-verified after an
  upstream revision change (`survives`/`breaks` with evidence). None has
  been run.
- Candidates are pairs or chains with a recorded basis and a named
  missing step. A candidate's current level is at most L3; the model
  rejects any candidate claiming L4. Candidate pins are full revisions
  or explicit `null` — never short hashes.
- Conflicting duplicates are rejected; exact duplicates are
  deduplicated, mirroring `distinctReuseEdges`.

## Profile metrics

The page's profile panel is computed for the pilot's observed provider
(Svyable, GitHub 129682319) from the same two files, deduplicated, with
self-reuse and fork activity excluded by the pilot's own gate:
verified downstream declarations (3 at L3; 12 at L2; 12 at L1);
distinct independent adopters (1: bocowgill); distinct downstream
libraries (1); longest verified dependency chain (0 at L4; pilot edges
chain to depth 1; the longest candidate chain — the rate_spec chain
#1440 → #1487 → #2003 → two applications — has depth 3 and is
untested); cross-disciplinary transfers (0 at L4; every observed edge
is intra-library and cross-author); reuse surviving upstream revisions
(0 recorded, 0 survival checks run).

## Boundaries

- This page does not touch the live profile pages, the leaderboard, or
  the source-observed pilot; it reads the pilot and renders its own
  extension file.
- The full reuse-receipt standard is being published separately as
  `docs/reuse-receipt-standard.md` (pending). Until it lands, the level
  definitions above are the operative summary.
- A citation, module import, similar name, documented credit or green
  CI badge is not a receipt. The pilot's own excluded controls (#2026,
  #1748) and the CHEM named-hypothesis pattern are recorded in
  `receipts.json` as worked refusals.

Run the checks with:

```sh
node docs/adoption/model.test.mjs
node docs/adoption/view.test.mjs
```

AI assistance disclosed; all pins were verified against the repository
at observation time (2026-12-31).
