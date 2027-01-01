# The LibLib reuse receipt standard

Adopted 2026-12-31. This is the binding standard for how LibLib records
**verified mathematical dependency**: when one contribution's declaration
is claimed to be reused by another's proof, what evidence the claim
carries, and what may be counted from it. It is the operational companion
to the exact-key evidence register formalized in
[`LibLib/Registry.lean`](../LibLib/Registry.lean) — `LibraryId`,
`ArtifactId`, `Evidence`, `ReuseEdge`, `ReuseReceipt` — and to the
source-observed reuse pilot in [`reuse/`](reuse/). It replaces neither:
the register defines the record shapes and their gates, the pilot holds
the current observations, and this standard defines the **evidence
ladder** those observations climb and the one experiment the program has
not yet run. A surface that displays reuse at a level governed by this
standard must meet it or say where it does not, under the
[leaderboard standard](leaderboard-standard.md); in particular, that
standard's label *independently reused* is earned at level **L5** of
this ladder and at no lower level.

## The five evidence levels

Levels are cumulative: a level is recorded for an exact reuse edge only
when the evidence for every lower level is also on record for that same
edge. An edge is an exact pair — a caller `ArtifactId` and a callee
`ArtifactId` in the sense of `Registry.lean` (library, revision, module,
declaration, toolchain, dependency digest, signature digest). Evidence
for one revision or dependency environment counts for no other.

- **L1 Referenced** — explicit source invocation. The caller's pinned
  source invokes the callee declaration by name, and the invoked
  theorem block matches the callee's pinned source text exactly (the
  pilot's match rule). A citation, an import line, a credit line or a
  similar name is not L1.
- **L2 Checked** — caller and donor compile. Both endpoint artifacts
  carry build evidence at their pins (register kinds `build` or
  `hostedCI`): in particular the caller's own build, at its pinned
  revision, succeeds with the callee in its environment.
- **L3 Replayed** — independent kernel replay and axiom audit. A runner
  independent of the claim's issuer replays the caller's proof at its
  pin (register kind `kernelReplay`) and audits its axioms (kind
  `standardAxiomAudit`; the accepted set is the standard three —
  `propext`, `Classical.choice`, `Quot.sound`).
- **L4 Dependency verified** — the controlled removal experiment of §2:
  the unchanged caller **fails** when the isolated donor declaration is
  removed, and **passes** when it is restored. An edge with a completed
  L4 experiment is a **reuse receipt** in the strong sense of this
  standard.
- **L5 Independently adopted** — an L4-verified dependency incorporated
  by an independent downstream contributor: the recipient work is
  authored by a different account from the donor's (the pilot's
  independence rule — distinct observed accounts; not a claim about
  human independence, funding or peer review), and the dependency is
  part of that contributor's own downstream work, not of the experiment
  that verified it.

## Where the program stands at adoption

The pilot ([`reuse/pilot.json`](reuse/pilot.json), observed 2026-12-30)
holds twelve distinct declaration invocations from seven provider PRs
into five MathEconLib draft clients authored by a different account,
each client carrying a successful pinned CI observation. Every one of
the twelve edges stands at **L1**, and each edge's client group carries
**L2** evidence. One client of the first observation batch carries an
independently reported fresh kernel replay (**L3**, recorded in the
pilot's README at client granularity, not yet per-edge). **L4 receipts
number zero**: the removal experiment has never been run on any edge.
**L5 numbers zero** in consequence — no verified dependency exists yet
to be adopted. That is the precise gap this standard exists to close.
The register can already *record* a complete cross-repository reuse
bundle (`HasCrossRepositoryReuseBundle`: distinct libraries, a claimed
edge, and the required evidence at both endpoints); what it cannot yet
record is that any edge was ever *tested*.

## §2 The L4 experiment (controlled donor removal)

Protocol, per exact edge:

1. **Pin.** Fix the caller and callee `ArtifactId`s, including
   toolchain and dependency digest. Record the L1 invocation site and
   the L2 build evidence the experiment starts from.
2. **With.** Check the caller at its pin with the callee available.
   The check must pass; record the build evidence (command or CI run,
   log reference).
3. **Remove.** Remove the *single* donor declaration, and only it, from
   the caller's environment — by deleting it from a scratch copy of the
   donor source and rebuilding the donor module, or by building the
   caller against a donor revision that lacks exactly that declaration.
   The caller's source bytes are never edited. Where single-declaration
   isolation is impossible (the declaration is entangled with others
   the caller also uses), the experiment stops and records **not
   isolable**, with the reason; it does not fall back to removing a set
   and calling the result equivalent.
4. **Without.** Recheck the unchanged caller. The check must fail, and
   the failure must be attributable to the missing declaration (an
   unknown-constant or failed-elaboration error naming it, or a proof
   step that cannot close without it). Record the failure evidence.
5. **Restore.** Restore the donor declaration and recheck the caller:
   it must pass again. A failure to restore invalidates the run.
6. **Record.** File the experiment record (runner, date, toolchains,
   isolation method, the three outcomes and their evidence references)
   as the `reference` of a `ReuseReceipt` for the exact edge, issued by
   the runner. Deduplication is by exact edge, as the register's
   `distinctReuseEdges` defines: repeated reports of one experiment, or
   one experiment reported by two issuers, count once.

**Inconclusive outcomes.** A run that times out, runs in a malformed
environment, or fails for reasons unrelated to the removed declaration
is **inconclusive**: it is recorded as inconclusive, and it is never a
receipt and never a refutation of the dependency. A *without* check
that unexpectedly *passes* is not inconclusive — it is a negative
result: the caller, as written, does not depend on the isolated
declaration (it may invoke it only in a comment, carry a duplicate, or
reach the result by a path the isolation did not cut), and the edge's
L1 record is annotated accordingly.

**What a receipt certifies — and what it does not.** A receipt certifies
that *this caller proof, as written, at these pins*, depends on the
donor declaration. It does not certify that the caller could not be
re-proved without it, that the donor is mathematically prior, or that
either endpoint is correct beyond its own checks. Dependency is a
property of proofs and pins, not of theorems in the abstract.

**Declaration-level, not set-level.** The motivating study (§6) removed
entire donor *sets*, and is explicit that removing a whole library does
not establish which individual lemma mattered. L4 is defined at
single-declaration granularity wherever isolation is possible; that is
this standard's one deliberate improvement on the study's protocol, and
it is why a set-removal result, however suggestive, is recorded as
inconclusive for L4 rather than as a receipt.

## §3 Lifecycle: pins, survival, retraction

- Receipts are pinned to exact revisions and dependency environments.
  An upstream revision of either endpoint does not carry a receipt
  over; the old receipt remains as history at its pins.
- **Survival is earned, not inherited.** When the donor declaration
  moves to a new revision, the edge survives that revision only when
  the L4 experiment is re-run at the new pins and a fresh receipt is
  issued, linked to its predecessor. Metric §4.6 counts consecutive
  generations of an edge with an unbroken chain of such re-issued
  receipts.
- **Retraction.** If a pinned endpoint artifact is found not to check
  at its own pin (its build, replay or axiom evidence was wrong), or a
  receipt in its dependency chain is retracted, every receipt whose
  chain passes through it is retracted in the same update, and the
  retraction is recorded with its reason. This mirrors, at LibLib's
  scale, the verified-block store's rule in the study below: blocks
  pinned to an obsolete revision are withdrawn, and their dependants
  withdrawn in the same transaction. A retracted receipt stays visible
  as retracted and is removed from every count in §4.

## §4 Profile metrics

Each metric is computed only from active (unretracted) L4 receipts, is
reported with its denominator and as-of date under the leaderboard
standard, and is never summed with any other unit into a composite
score. The underlying evidence is preserved: every number below must be
recomputable from the pinned receipt records and the pilot records they
extend.

1. **Verified downstream declarations.** For a donor declaration or
   work: the number of distinct caller *declarations* holding an L4
   receipt on it. Deduplication is by exact edge; a descendant reached
   by several paths is counted once per edge, never once per path.
2. **Distinct independent adopters.** The number of distinct recipient
   *accounts* holding L4 receipts on the donor, excluding the donor's
   own author. Same-author receipts are recorded with the label SELF
   and reported separately; they never enter this count.
3. **Distinct downstream libraries.** The number of distinct recipient
   `LibraryId`s among the donor's L4 receipts. A recipient in a fork of
   the donor's repository is labelled FORK: a fork satisfies the
   register's bare repository-difference test, but it is reported
   separately here and never counted as an independent library.
4. **Longest verified dependency chain.** The longest directed path,
   counted in edges, in the graph of active L4 receipts (callee →
   caller). Shared descendants are deduplicated by the graph itself: a
   diamond contributes its longest path, once.
5. **Cross-disciplinary transfers.** L4 receipts whose donor and
   recipient carry different primary domain classifications, with the
   classification source named wherever the count is displayed
   (LibLib's library-directory classification for cross-library
   receipts; module area for same-library receipts, reported as
   cross-area and kept distinct from cross-library transfers).
6. **Reuse surviving upstream revisions.** For each donor edge, the
   number of consecutive donor-revision generations across which the
   edge holds an unbroken L4 chain (§3); reported per edge, and as the
   count of edges surviving at least one revision.

## §5 Exclusions — what never earns a receipt

- **Hypothesis carriage.** If the donor's mathematical content enters
  the recipient as a *hypothesis* the recipient assumes (a named
  hypothesis whose statement matches the donor's), no donor declaration
  is invoked and none sits in the recipient's compiled dependency cone;
  removing donor code cannot break the recipient. This is below L1.
  The estate's chemistry pattern — CHEM-022 and CHEM-026 carry their
  physical relations as named hypotheses — is the standing example; see
  the [pilot inventory](reuse-receipt-pilot.md).
- **Internal reuse.** Donor and recipient in the same work (the same PR
  or branch candidate): structure within one contribution, not adoption
  of another's. Off the ladder.
- **Prose consumption.** A specification, paper or document that uses a
  result's *statement* does not compile and cannot be rechecked; below
  L1 until a compiled recipient exists and invokes it.
- **Platform dependence.** Routine dependence on the platform library
  (Mathlib, or the host library's core API) is not receipted per
  declaration in this program; receipts track contribution-level
  dependencies between distinct works, or the metric drowns.
- **Credit without invocation.** Documented credit for a generalization
  or an extension, without an observed invocation of the original
  declaration, is not L1. The pilot's excluded controls (upstream
  MathEconLib #2026 and #1748) are the standing examples.

## §6 Basis in the GigaLean study

Fulop & Gershenfeld, *GigaLean: Toward a Global Library of Formal
Knowledge* (MIT Center for Bits and Atoms preprint,
<https://gigalean.org/paper/gigalean_paper.pdf>). Their Methods define
the operational test this standard adapts: "A dependency was recorded
if an unchanged passing proof failed a second check after removal of
the supplied declarations, excluding timeouts." Their results, cited
exactly: with another model family's lemmas in scope, recipients solved
97 of 150 capstone attempts (64.7%), and all 97 proofs failed
rechecking without the donor lemmas; the transfer rate was 18.0
percentage points above raw-text search (95% CI [8.3, 25.8]; clustered
p = 0.013) and 4.7 points above reuse of the recipient's own verified
library (95% CI [−6.1, +14.7]; p = 0.6641 — not statistically
established); the transfer comparisons are exploratory and use one seed
per model. The self-reuse ladder at the final checkpoint: 14.7%
unaided, 46.7% with searchable proof text, 60.0% with the model's own
verified lemmas in scope. Two of their design choices are adopted: the
accepted axiom set is the standard three (their proving protocol
rejects proofs using axioms outside `propext`, `Classical.choice`,
`Quot.sound`), and their verified-block store pins each block to a
statement hash and the revisions of its upstream dependencies,
withdrawing a block and its dependants in one transaction when an
upstream revision obsoletes it (100% recall and 0% false retractions
across their 300 invalidation trials). One choice is deliberately not
adopted: their removals were of donor sets, and L4 here is
declaration-level (§2).

## §7 Worked example: the first L4 experiment

The pilot's cleanest single-declaration edge is the designated first
experiment (run by a separate lane; at the adoption of this standard
the experiment is *unperformed* and the edge stands at L1 + L2):

- **Callee:** `MathEconLib.Examples.Choice.SerialExpansion.rate_spec`
  — the budget-equality specification of the serial-expansion
  (debottleneck) model, supplied by Svyable's open MathEconLib PR
  #1487 at revision `3501c71786d686dc28538a5cde6a891188fec414`
  (`MathEconLibExamples/Choice/Debottleneck.lean`, line 51). PR #1487
  is built on the merged #1440 foundation; `rate_spec` is #1487's
  declaration, not #1440's — the pilot records this distinction
  explicitly.
- **Caller:** Bo Cowgill's MathEconLib PR #2003 at head
  `fc7e4a73a9dd62bdc288428a1b34b4f09dac63d3`, whose characterization
  theorem `rate_eq_bound_iff` (same file, line 109) explicitly invokes
  the budget equality; #2003's pinned CI observation is successful.
- **The chain it would open:** #1440 (merged foundation) → #1487
  (`rate_spec`) → #2003 (`rate_eq_bound_iff`) → the two concrete
  applications #2003 builds on the characterization — a depth-3
  candidate chain under metric §4.4, every link of which must earn its
  own L4 before the chain is reported as verified at any depth.

## Appendix A — Contribution-graph integration (proposal only)

*This appendix is a proposal. It changes no graph data, validator or
surface; adopting it is a separate change.*

The contribution graph's mathematics lane already carries
`definition-source`, `native-use`, `source-invocation` ("actual source
invocation · same-author"), `interface-mirror` and
`proposed-transfer`. None of these records a counterfactual test. The
proposal adds one edge kind:

- **Kind:** `verified-dependency` — "Verified dependency · reuse
  receipt". Lane: mathematics.
- **Endpoints and shape:** modelled on `native-use`, the graph's
  existing declaration relation: the donor's provider work, the
  recipient (client) work, the `decl` node bound to the donor work by
  `definition-source`, and the repo node(s) — plus the receipt's own
  evidence sources (the with, without and restore records of §2), at
  least three pinned sources, as `native-use` already requires.
- **Fields:** the exact edge (caller and callee pins), `level` (the
  kind is introduced for L4 edges; L5 is the same edge whose recipient
  author differs from the donor's and whose recipient is a downstream
  work rather than the experiment's own harness — recorded as fields,
  not as a second kind), the SELF / FORK labels of §4, the toolchains
  of both endpoints, runner, date, isolation method, and `status`
  (`active` / `retracted`, with the retraction reason carried in the
  edge detail).
- **How it differs from its neighbours:** `source-invocation` records
  that client source text invokes a declaration (L1 evidence; no
  recheck); the reuse pilot's cross-author invocations add distinct
  authors but still no counterfactual test; `native-use` records
  observed native proof use inside one repository;
  `interface-mirror` is a same-statement interface with explicitly
  *no* invocation; `proposed-transfer` is a transfer that has not
  happened. `verified-dependency` is the only kind whose existence
  requires the recipient to have *failed* without the donor and passed
  again on restore. A `verified-dependency` edge will normally be
  discovered through a `source-invocation` or `native-use`
  observation, but neither implies it, and the graph must not render
  one as the other.
- **Validator consequences (proposed):** deduplicate on the (provider
  work, declaration, client work) triple, as `native-use` already
  does; reject a `verified-dependency` edge whose evidence sources do
  not include a without-failure record; keep retracted edges in the
  data with their status and exclude them from counts; the graph's
  standing rule — an absent edge is not evidence of absence — applies
  unchanged.
