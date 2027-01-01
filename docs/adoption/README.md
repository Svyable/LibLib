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
declaration edges, L2 = 12, L3 = 3 edges inside the one independently
replayed client, L4 = 0, L5 = 0.** L3 is recorded at client
granularity in the pilot, not per-edge. The L4 tier is empty because
the controlled donor-removal experiment has never been run; L5 is
empty because there is no L4-verified dependency to adopt. The empty
tiers are the story of the board, not a gap in the data.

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
  which Registry.lean deliberately leaves to the workflow. It also adds
  the fields the standard's §4 metrics need and the register does not
  carry: `donorAccount` and `recipientAccount` (explicit GitHub numeric
  account IDs, for the §4.2 adopter count and its SELF separation),
  `recipientForkOfDonor` (§4.3: a fork recipient is reported
  separately, never as an independent library), and the optional paired
  `donorDomain`/`recipientDomain` with a named `domainSource` (§4.5).
  A timeout in the without-donor recheck is inconclusive and cannot be
  recorded as a receipt.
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

The page's profile panel implements the standard's §4 exactly: **each
metric is computed only from active (unretracted) L4 receipts**, with
its basis stated, and never summed into a composite score. At launch
there are no L4 receipts, so all six slots read **zero**: verified
downstream declarations 0; distinct independent adopters 0 (SELF
receipts reported separately); distinct downstream libraries 0 (fork
recipients excluded); longest verified dependency chain 0;
cross-disciplinary transfers 0; reuse surviving upstream revisions 0
(0 survival checks run). The pilot's L1–L3 observations — 12
declarations referenced, 12 checked, 3 inside the replayed client; 1
independent adopter (bocowgill); 1 downstream library; pilot edges
chaining to depth 1; the longest candidate chain (the rate_spec chain
#1440 → #1487 → #2003 → two applications) at depth 3, untested — are
rendered as labelled context in the slots' sublabels and in the level
chart, and are never counted as §4 values.

## Boundaries

- This page does not touch the live profile pages, the leaderboard, or
  the source-observed pilot; it reads the pilot and renders its own
  extension file.
- The full reuse-receipt standard is published separately as
  `docs/reuse-receipt-standard.md` — open as PR #93 at this board's
  observation time, not yet landed. This page's level definitions and
  §4 metric semantics follow it.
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
