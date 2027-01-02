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

State at the 2027-01-01 update, computed from the files below:
**L1 = 12 distinct declaration edges, L2 = 12, L3 = 3 edges inside
the one independently replayed client, L4 = 32 receipts, L5 = 0
recorded.** L3 is recorded at client granularity in the pilot, not
per-edge. The L4 tier was empty at launch because the controlled
donor-removal experiment had never been run; sixteen experiments have
now run. Experiment #1 (2027-01-01) issued three
receipts on the #1487 `rate_spec` × #2003 chain — `rate_spec` →
`rate_eq_bound_iff`, `rate_spec` → `plan_iff`, and
`rate_eq_bound_iff` → the budget-eight applications — so every link
of that chain is dependency-verified. Experiment #2 (2026-12-31)
issued three on the #1704 → #1929 pair, one per donor declaration
(`shortfallSlack_le_iff`, `shortfallSlack_eq_zero_iff`,
`shortfallSlack_nonneg` — the merged #1704 of Jingyuan Li and Sven
Benson) into Bo Cowgill's two Lorenz-order characterization
theorems, each donor isolated separately so the attribution is
per-declaration. Experiment #3 (2027-01-01) issued the first two
cross-library receipts, from MathFinLib into WaveLib:
`exists_weights_isMinOn_iff` → `exists_levelTaps_iff` and
`isMinOn_quadForm_iff_eq_smul` → `three_taps_iff`. A theorem about
the cost of trades under decaying price impact gives the best average
of sensor readings with correlated noise. Both are SELF receipts: one
account owns both repositories. The experiment runs in public CI, in
WaveLib's `correlated-noise.yml`, on every change to the adapter.
Experiment #4 (2027-01-01) issued three more, from WaveLib into
EnergyLib: `abs_unwrap_sub_le` → `tracksFlowWithin_unwrap`,
`min_le_error` → `min_le_flowError` and `exists_bounded_error_iff` →
`exists_bounded_flowError_iff`. The exact noise limit for recovering a
wrapped phase decides when line flow can be followed from the voltage
angles reported at its two ends. These are SELF receipts too. They run
in EnergyLib's `phasor-angle.yml`, which also withdraws an unrelated
donor theorem and requires the unchanged bridge to pass.
Experiment #5 (2027-01-01) issued two, from EnergyLib into AgriLib:
`share_le_priceBound` → `margin_le_shadowBound` and
`exists_certificate` → `exists_whole_plan`. Prices that bound what is
lost by funding whole projects under several budgets bound what a farm
loses by planting only whole fields. These are SELF receipts, run in
AgriLib's `whole-fields.yml` with the same unrelated-withdrawal control.
Experiment #6 (2027-01-01) issued two, from MathFinLib into WaveLib:
`exists_neg_weight_isMinOn_iff` → `exists_times_best_average_neg` and
`posDefKernel_gaussian` → `exists_times_gaussian_neg`. When price impact
starts to decay flat, no transaction cost stops a best schedule from
trading back and forth; likewise, no amount of independent error stops
the best average of smooth noise from subtracting a reading. These are
SELF receipts, run in WaveLib's `smooth-noise.yml`.
Experiments #7 to #16 (2027-01-01 and 02) issued seventeen. Three run from WaveLib into
EnergyLib. `bestError_mem_Icc` → `energyError_mem_Icc`: the exact rate at
which wrapped readings lose turns gives the energy lost when a meter
register rolls over too often (`meter-rollover.yml`).
`exists_recover_readAt_iff` → `exists_angles_iff` and `stepDist_const` →
`hops_iff`: unwrapping across a network decides how far apart phasor
units may be, and `isLeast_networkError` → `isLeast_pairError` gives the
exact error when they are too far apart (`phasor-placement.yml`). The next runs from MathFinLib
into AgriLib: `isNashEquilibrium_iff` → `isStablePlan_iff`,
`equilibriumFractions_pos_of_slow` → `pos_of_friction` and
`hasNegativeEntry_of_lt` → `exists_neg_of_friction_lt`. The trading cost
that keeps rival sellers from buying is the pumping friction that keeps
farms on a shared well from putting water back (`shared-well.yml`).
The next runs from CancerLib into EnergyLib: `meanScore_le_equal` →
`lossOfLoad_le_equal` and `measureReal_successes` →
`measureReal_shortage`. The check that equal response chances are the
worst case for a two-stage trial also decides whether class averages
bound the blackout risk of a fleet (`fleet-outage.yml`). The next runs
from MathFinLib into EnergyLib: `lossMean_le_gradeMean` →
`meanUnserved_le_classAverage`. Giving every loan of a rating grade its
average default rate is giving every unit of a class its average outage
rate (`outage-classes.yml`). The next runs from WaveLib into AgriLib:
`exists_recoversBlind_of_routes` → `exists_lift_of_three_routes` and
`exists_recoversBlind_top_iff` → `isLeast_energyError`. A network read
through some bad links, unknown which, is a levelling survey with some
blunders (`surveyed-lift.yml`). The last three run from WaveLib into
CancerLib and EnergyLib. `exists_recovers_iff_pairs` →
`isLeast_of_extreme` and `exists_few_readings_card` →
`exists_two_scans`: the best possible error of a measurement gives the
best growth rate that a series of scans can guarantee
(`growth-scans.yml`). `exists_few_readings_card` → `exists_few_meters`:
fewer meters than buses carry the guarantee for a line flow
(`flow-meters.yml`). `exists_recoversDespite_iff_pairs` →
`isLeast_growthError` and `abs_const_sub_le` → `no_weighted_sum`: readings
that may be badly wrong are scans that may be worthless
(`bad-scan.yml`).
All seventeen are SELF receipts with an unrelated-withdrawal control.
L5 is recorded as zero under an open reading of the
standard: several receipts are cross-author (Bo Cowgill's #2003
incorporating Sven's `rate_spec`; his #1929 incorporating the #1704
declarations), and whether that incorporation itself satisfies L5,
or L5 requires a further downstream work beyond the verified caller,
is noted in PR #94 rather than counted here; the #1929 experiment
record is explicit that L5 is not implied by its receipts.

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
- The digests in the recorded `ArtifactId`s follow the repository's
  exemplar convention (`checks/exemplar/`): the dependency digest is
  the SHA-256 of the concatenation of `lean-toolchain` and
  `lake-manifest.json` at the artifact's revision, and the signature
  digest is the SHA-256 of the declaration's source text from the word
  `theorem` up to but excluding the ` := by` proof delimiter. The
  experiment record left both digests as adapter obligations; they
  were computed for the receipts at landing time and the
  `rate_spec` signature digest is identical at the provider pin and
  the client head, as the pilot's exact-block match requires. WaveLib
  and EnergyLib commit no `lake-manifest.json`; for their artifacts the
  dependency digest uses `lakefile.toml`, which pins Mathlib to a full commit, and
  the receipts say so.
- One receipt's caller is an anonymous `example` block, which has no
  declaration name for an `ArtifactId` to key on. Following the
  experiment record's (module, source-span) convention, its
  `declaration` field carries the mechanical span key
  `example.L166` — not a declaration name — and its signature digest
  is the SHA-256 of the whole block's source bytes. The receipt's
  `note` states this in full.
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
its basis stated, and never summed into a composite score. Since the
first experiments, the six slots read: verified downstream
declarations **31** (the distinct caller keys on the thirty-two receipts —
for the donor `rate_spec` itself, its two verified downstream
declarations are `rate_eq_bound_iff` and `plan_iff`; the #1704
shortfall-slack declarations of Jingyuan Li and Sven Benson add the
two Lorenz-order characterization theorems of #1929, and
`rate_eq_bound_iff` adds the budget-eight applications, and the
convex-decay and flat-decay donors add two WaveLib theorems each, and
the phase-unwrapping donors add three EnergyLib theorems, and the
price-certificate donors add two AgriLib theorems, and the slip-rate and
network donors add four EnergyLib theorems, and the trading-game donors
add three AgriLib theorems, and the trial donors add two EnergyLib
theorems, the loan-grade donor adds one EnergyLib theorem,
the bad-link donors add two AgriLib theorems, and the measurement donors
add four CancerLib theorems and one EnergyLib theorem); distinct
independent adopters **1** (bocowgill; twenty-seven receipts are SELF
receipts — Bo's own applications consuming Bo's characterization, and
the four MathFinLib → WaveLib, eight WaveLib → EnergyLib, two
EnergyLib → AgriLib, three MathFinLib → AgriLib, two
CancerLib → EnergyLib, one MathFinLib → EnergyLib, two
WaveLib → AgriLib and four WaveLib → CancerLib edges
inside Sven's account — reported separately and never counted as an adoption); distinct
downstream libraries **5** (fork recipients excluded; six receipts
are intra-library, in matheconlib, four reach WaveLib, eleven reach
EnergyLib, seven reach AgriLib and four reach CancerLib); longest verified
dependency chain **2** (§4.4 counts edges: `rate_spec` →
`rate_eq_bound_iff` → the applications; the chain spans three
declarations, and the standard §7 candidate chain's third edge — the
#1440 → #1487 foundation link — has not been removal-tested);
cross-disciplinary transfers **26** (the twenty-six cross-library L4 receipts,
but only eight transfers between fields: mathematical finance → signal
processing, signal processing → energy systems, energy systems →
agriculture, mathematical finance → agriculture, cancer research → energy
systems, mathematical finance → energy systems, signal processing →
agriculture and signal processing → cancer research);
reuse surviving upstream revisions **0** (0 survival checks run).
The pilot's L1–L3 observations — 12 declarations referenced, 12
checked, 3 inside the replayed client; 1 independent adopter
(bocowgill); 1 downstream library; pilot edges chaining to depth 1;
the longest remaining candidate chain at depth 1 — are rendered as
labelled context in the slots' sublabels and in the level chart, and
are never counted as §4 values.

## Boundaries

- This page does not touch the live profile pages, the leaderboard, or
  the source-observed pilot; it reads the pilot and renders its own
  extension file.
- The full reuse-receipt standard is published separately as
  `docs/reuse-receipt-standard.md` (PR #93, merged 2026-12-31). This
  page's level definitions and §4 metric semantics follow it.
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
at observation time (2026-12-31). The first six L4 receipts were
landed 2027-01-01 from the two removal experiments' records; their
pins and digests were re-verified against the pinned sources at
landing time. The twenty-six cross-library receipts were added 2027-01-01
from public CI runs, with Claude's assistance.
