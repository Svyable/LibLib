# Reuse receipt pilot inventory

Companion to the [reuse receipt standard](reuse-receipt-standard.md).

[Open the replay results](reuse/README.md) · [Inspect the kernel records](reuse/removal.json)

## Results from the pinned client revisions

The [run](https://github.com/Svyable/LibLib/actions/runs/53090013362) tested
one donor at a time. All nine original-module checks span **six caller
declarations**, four draft PRs by one receiving PR account, and one
library. Svyable supplied the provider PRs and bocowgill opened the
client PRs. Some source files carry joint authorship.

| Selection | Verified original uses | Separate reproduction |
|---|---:|---:|
| Row 1, #1487 into #2003 | 1 of 1 | 0 |
| Row 2, #1704 into #1929 | 3 of 3 | 0 |
| Row 3, #1920 and #2025 | 5 of 5 | 0 |
| Row 3, anonymous example in #1451 | 0 of 3 | 3 of 3 |

The original proof in #1451 has no persistent declaration to resubmit.
Its named reproduction under narrower imports cannot qualify that
original. The confirmed chains in this sample have depth one. No
cross-library transfer or survival across revisions is inferred.

The hosted report is a distinct pinned experiment set. The table and
notes below preserve earlier owner-directed adoption-board observations.
Their six historically issued receipts are not automatically added to the
hosted nine original checks or three separate reproductions, and this
refresh does not establish that the earlier experiments meet the newer
unrelated-declaration control. Treat the linked hosted report as the source
of these hosted outcomes. The two experiments use different receipt
granularities; do not add their counts.

## Earlier inventory and owner-directed experiments

Graded 2026-12-31 from the records cited in each row: the
source-observed reuse pilot ([`reuse/pilot.json`](reuse/pilot.json),
observed 2026-12-30), the register formalization
([`LibLib/Registry.lean`](../LibLib/Registry.lean)), and the fork and
upstream records named below. Updated 2027-01-01: the first two
removal experiments have run (rows 1 and 2), and their receipts are
recorded in the adoption board's extension file
([`adoption/receipts.json`](adoption/receipts.json), PR #94).
Verdict vocabulary:

- **RECEIPT-READY** — the pair is pinned at exact revisions, L1 and L2
  evidence is on record, and the pair is designated (or next in line)
  for the L4 removal experiment.
- **TEST-RUNNABLE** — a concrete donor → recipient pair exists and the
  L4 experiment can be run on it once the named pinning or isolation
  step is done.
- **NOT-A-RECEIPT** — off the ladder, with the reason stated. Nothing
  in this column is a near-miss; the standard's exclusions are the
  point.

"Receipt" is reserved for a completed L4 experiment. **Receipts
issued: six** — three on row 1's chain and three on row 2, each from
a completed experiment cited in its row. Levels below are per the
standard's ladder; L4 is "not run" unless a completed experiment
record is cited.

| # | Donor (callee) | Recipient (caller) | Levels held | L4 experiment | Verdict |
|---|---|---|---|---|---|
| 1 | `MathEconLib.Examples.Choice.SerialExpansion.rate_spec` — Svyable, MathEconLib #1487 @ `3501c717`, `MathEconLibExamples/Choice/Debottleneck.lean` L51 | `rate_eq_bound_iff` — Bo Cowgill, MathEconLib #2003 @ `fc7e4a73`, same file L109 | L1 (exact block match), L2 (client CI success; also the experiment's local baseline build), **L4** | **Run 2027-01-01** (removal experiment #1, owner-directed): with-pass, attributable without-fail under rename and deletion isolations, restore-pass; three receipts on the chain (see row note) | **RECEIPT ISSUED** (×3 edges) |
| 2 | Three `FinDist` shortfall-slack declarations (`shortfallSlack_le_iff`, `shortfallSlack_eq_zero_iff`, `shortfallSlack_nonneg`) — Jingyuan Li & Sven Benson, MathEconLib #1704 (merged; provider head `0881ef9c`, `ShortfallSlack.lean` blob `1b61eff2`) | Two characterization theorems (`shortfallSlack_le_iff_bottomMass_le_add`, `increasingConcaveLE_iff_bottomMass_le`) — Bo Cowgill, MathEconLib #1929 @ `3032f586`, `LorenzOrder.lean` L43/64/65 | L1 ×3, L2 (client CI success; also the experiment's local baseline build), **L4 ×3** | **Run 2026-12-31** (removal experiment #2, owner-directed): each donor isolated separately; each caller fails at its exact invocation site (43:6, 64:8, 65:18); baseline and restore exit 0 at `3032f586` | **RECEIPT ISSUED** (×3 edges, per-declaration attribution) |
| 3 | The remaining pilot edges: comparative-statics extensions (#1359, #1370 → client #1920), `FinDist` variance declarations (#1130, #1315 → client #1451), production-lot declarations (#1439 → client #2025) — all Svyable provider PRs | Bo Cowgill's draft clients #1920, #1451, #2025 at their pilot pins | L1 (8 edges), L2 per client; one first-batch client also carries the pilot's single independently reported kernel replay (L3, client granularity) | Not run | **TEST-RUNNABLE** (as a class; with rows 1–2, the twelve-edge queue) |
| 4 | `StrategicGame.iSup_iInf_finiteExpectedPayoff_eq_iInf_iSup` and its saddle-point corollary — Arthur Freitas Ramos's minimax formalization (`minimax-theorem-lean` @ `0d5e3fd`), ported upstream in MathEconLib #390 (merge `53be389e`); `GameTheory/Strategic/Mixed/Minimax.lean`, `MinimaxCompact.lean` | Sven-side fork consumers: `MathEconLibExamples/GameTheory/MatchingPenniesMinimax.lean` L82 and `RockPaperScissorsMinimax.lean` L85 invoke `iSup_iInf_finiteExpectedPayoff_eq_of_saddlePoint` (observed on fork branches incl. `research/exemplar-welfare`, `research/weakiv-strength-minimax-gate`) | Invocations observed but **unpinned** in LibLib's records — below pilot grade | Not run | **TEST-RUNNABLE** once a (donor, recipient) triple is pinned at exact heads on a named branch |
| 5 | The compact-image Schauder leaf `MathEconLib/ForMathlib/SchauderCompactImage.lean`, including the Mazur step derived inside it — Sven Benson, part of fork PR #383 itself | `ProbabilityMeasure.exists_invariant_of_feller_drift` — Sven Benson, fork MathEconLib #383, branch `research/compact-image-schauder-client1` @ `58582f60` | Internal to one work; the client's Mathlib consumption is platform dependence | Not applicable | **NOT-A-RECEIPT** (internal reuse + platform dependence) |
| 6 | The Bloch linewidth relation (CHEM-026) and the equilibrium / deviation-decay relations (CHEM-022), as statements in their donor sources (FormalChem / chemlib) | CHEM-026 leaf `PowerBroadeningIdentification.lean` (Svyable/FormalChem #2 @ `5a569a06`); CHEM-022 leaf `ReversibleFirstOrderInverse.lean` (staged packet; FormalChem fork branch @ `faf50fb6`) | Below L1: the relations enter as named hypotheses (`hrel₁`/`hrel₂`; `heq`/`hdev`), not as invoked declarations | Not applicable | **NOT-A-RECEIPT** (hypothesis carriage) |
| 7 | Sharp partial-identification interval results — Sven Benson, MathEconLib fork #379 @ `d874297b`, on the #2035 LinearCompletion carrier | The weak-instrument identification-radius **specification** (prose, 2026-12-31) | Below L1: prose consumption; no compiled recipient exists | Not applicable | **NOT-A-RECEIPT** today (prose consumption) |

## Row notes

**Row 1 — the worked example, now receipted.** The standard's §7
works this edge in full. Two precisions the pilot record itself
insists on: `rate_spec` is #1487's declaration, not a declaration of
the merged #1440 foundation #1487 is built on; and the candidate
chain — #1440 foundation → #1487 `rate_spec` → #2003
`rate_eq_bound_iff` → the two concrete applications #2003 builds on
the characterization — was a *depth-3 candidate* under metric §4.4
of the standard. Removal experiment #1 (2027-01-01) has now verified
every link the experiment could isolate, and three receipts are on
record: `rate_spec` → `rate_eq_bound_iff` (this row's edge),
`rate_spec` → `plan_iff` (a parallel direct edge in the same module,
found by the experiment lane; not a chain link), and
`rate_eq_bound_iff` → the budget-eight applications (keyed by
module and source-span — the applications are anonymous examples
with no declaration name; that receipt is Bo consuming Bo, a SELF
receipt under §4.2). Each of the three edges stands at L1, L2 and
L4. Under §4.4's edge counting the verified chain is two edges long
(`rate_spec` → `rate_eq_bound_iff` → the applications); the chain's
third candidate edge, the #1440 → #1487 foundation link, has not
been removal-tested, so the depth-3 chain is not reported as
verified at any depth. L5 is **not recorded** for the cross-author
edges: the standard's L5 text admits two readings of whether Bo's
incorporation in his own #2003 already satisfies it, and the
receipts are held at L4 until the standard settles the reading (the
open reading is noted in PR #94).

**Row 2 — the marquee MathEconLib pair, now receipted.** Bo's #1929
is the pilot's library-extension client: the three donor declarations
are consumed by two characterization theorems, the provider and
resolved source blobs are identical (`1b61eff2…`), and the client's
pinned CI observation is successful. Removal experiment #2
(2026-12-31) isolated each donor declaration separately at the
recipient pin `3032f586`: each caller fails at its exact invocation
site (`LorenzOrder.lean` 43:6, 64:8, 65:18) with the donor removed,
and baseline and restore both exit 0 — three receipts, with
per-declaration attribution rather than a set removal. The donor
work is jointly authored (Jingyuan Li & Sven Benson) and that joint
credit is carried on the receipts themselves. Each edge stands at
L1, L2 and L4. On L5 the experiment record is explicit: **L5 is not
implied by these receipts** — they are same-repository edges, the
register's cross-repository bundle does not apply, and no L5 is
recorded here either. (This supersedes this note's earlier framing
of the pair as the estate's first L5 candidate.)

**Row 3 — the rest of the queue.** Together with rows 1–2 these are
the pilot's twelve edges: twelve L1 records, L2 evidence for every
client, one L3 replay report among them, and — at grading — not one
removal experiment. Rows 1–2 have since been run (six receipts);
row 3's eight edges remain unrun and are now the head of the queue.
The pilot's excluded controls (#2026, credited but not
invoking; #1748, a coauthored extension) stay excluded under §5 of the
standard.

**Row 4 — pinning is the owed step.** The minimax invocations are real
but live on moving fork branches, and LibLib holds no pinned triple
for them, so they do not yet reach the pilot's own L1 grade (which
requires exact pins). One nearby record must not be miscounted:
`MathEconLibTest/GameTheory/Minimax.lean` invokes the headline minimax
theorem but is Arthur's own test file — same-author, SELF class if it
is ever tested, and not evidence of Sven-side adoption.

**Row 5 — the boundary, stated deliberately.** Client 1's invariant
distribution theorem is a genuine client of the Schauder leaf — but
both are the same work (fork PR #383 and its own `ForMathlib`
companion file), and the Mazur step was derived *inside* that work
(the client's final route in fact avoids Mazur, using a genuinely
compact carrier). Internal reuse is how libraries are built; it is
not adoption, and receipting it would inflate exactly the metric this
program exists to keep honest. If the Schauder leaf is later landed
as a separate work and a *different* work consumes it, that pair
enters the ladder at L1.

**Row 6 — the exclusion the standard was written to state cleanly.**
In both chemistry leaves the donor's mathematics crosses as an
assumption the recipient *takes as a hypothesis*, with the hypothesis
statement matching the donor's. No donor declaration is invoked, none
is in the recipient's compiled dependency cone, and deleting the donor
source cannot break the recipient's build. That is honest, useful
formalization — and it is not compiled dependency, so it earns no
receipt and no L1. (A future leaf that *imports* the donor theorem
instead of assuming it would enter at L1.)

**Row 7 — prose is not a caller.** The radius specification uses
#379's interval results as mathematical input, but a specification
does not compile and cannot fail a recheck. An implementation was in
progress at grading time (unbuilt and unpinned); once it is built,
pinned, and actually invokes #379's declarations, the pair enters at
L1 and becomes TEST-RUNNABLE.

## Queue order in the earlier owner-directed inventory

1. ~~Row 1~~ — done: removal experiment #1, 2027-01-01; three
   receipts issued.
2. ~~Row 2~~ — done: removal experiment #2, 2026-12-31; three
   receipts issued, per-declaration attribution. (No L5 follows from
   them; see the row 2 note.)
3. Row 3 (the remaining eight pilot edges).
4. Row 4 (after a triple is pinned).

Every completed experiment is filed as a `ReuseReceipt` against the
exact edge under the standard's §2.6, and this inventory is updated in
the same change that first reports a level change for any row. The
six receipts above are recorded in the adoption board's extension
file ([`adoption/receipts.json`](adoption/receipts.json), PR #94);
this inventory's machine-readable source remains the pilot
([`reuse/pilot.json`](reuse/pilot.json)), which records L1–L3
observations only — L4 receipt records live in the adoption file,
not in the pilot format.
