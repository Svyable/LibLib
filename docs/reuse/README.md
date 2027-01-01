# Testing reuse in MathEconLib

[View the results](https://svyable.github.io/LibLib/reuse/#removals) · [Per-declaration records](removal.json) · [Source observations](pilot.json) · [Evidence standard](../reuse-receipt-standard.md)

## What the test establishes

A receipt concerns a particular proof at a particular revision. For example,
Bo Cowgill's [characterization of tight capacity groups](https://github.com/matheconlib/matheconlib/blob/fc7e4a73a9dd62bdc288428a1b34b4f09dac63d3/MathEconLibExamples/Choice/Debottleneck.lean#L103-L110)
uses the budget equality from [Sven Benson's rate specification](https://github.com/matheconlib/matheconlib/blob/3501c71786d686dc28538a5cde6a891188fec414/MathEconLibExamples/Choice/Debottleneck.lean#L51).
A different proof in the same file also invokes that specification. A
whole-file compile error could come from either site.

The [probe](../../checks/removal/Probe.lean) checks the original compiled
`TheoremVal` for `rate_eq_bound_iff` itself. It first confirms that the
proof body directly references `rate_spec` and the type does not.
All four checks hold out the caller's own name to permit resubmission and
use the same immutable proof object.

| Kernel environment | Required observation |
|---|---|
| Donor present | Lean accepts the proof |
| Only the donor removed from the baseline | The type still checks and the kernel returns `unknownConstant` naming exactly the donor |
| Donor present, unrelated `List.reverse_reverse` removed | Lean accepts the proof |
| Original baseline restored | Lean accepts the proof |

This is a local test of the compiled proof. Other stored declarations
remain fixed, even when their bodies mention the donor. The modified
environment is thrown away. No check claims a complete project could be
rebuilt after deletion or that no alternative proof exists.

The test requires successful separate `leanchecker` replays of the caller and
resolved donor modules, with their imports loaded. The probe walks both
declarations' transitive axiom dependencies and permits only `propext`,
`Classical.choice` and `Quot.sound`. The replay boundary excludes
rebuilding all of Mathlib from scratch. The decimal fingerprints come
from Lean's expression hash and serve as diagnostics. The immutable
commits, source blobs, source SHA-256, toolchain and manifest SHA-256
pin the inputs. No identity claim rests on the expression hashes.

## Observations on the pilot

The [first hosted replay](https://github.com/Svyable/LibLib/actions/runs/53090013362)
ran the [pinned probe](https://github.com/Svyable/LibLib/blob/e9255e899b2e84c23f38a70611acbae0a8b59a09/checks/removal/Probe.lean)
against each of the five source groups. The table counts once per donor
and caller, regardless of how many times the proof mentions the donor.

| Provider PRs | Client and run log | Proofs | Donors tested | Scope |
|---|---|---:|---:|---|
| #1487 | [#2003](https://github.com/Svyable/LibLib/actions/runs/53090013362/job/164399150705) | 1 | 1 | Original module |
| #1359, #1370 | [#1920](https://github.com/Svyable/LibLib/actions/runs/53090013362/job/164399150649) | 1 | 3 | Original private theorem |
| #1704 | [#1929](https://github.com/Svyable/LibLib/actions/runs/53090013362/job/164399150784) | 2 | 3 | Original module |
| #1439 | [#2025](https://github.com/Svyable/LibLib/actions/runs/53090013362/job/164399150543) | 2 | 2 | Original module |
| #1130, #1315 | [#1451](https://github.com/Svyable/LibLib/actions/runs/53090013362/job/164399150668) | 1 | 3 | Private reproduction of an anonymous example |

For #1451, Lean discards the anonymous
[example on line 131](https://github.com/matheconlib/matheconlib/blob/0c06db0e955d1095efeab3f459b0b6f8dda11403/MathEconLibTest/Probability/FinDistStationaryEnergy.lean#L131-L143).
The [adapter](../../checks/removal/replay.py) keeps the statement and proof
byte-for-byte, names it `site131` and replaces the umbrella import with five
narrower imports. Its three checks concern only that reproduction. They earn
no original-module credit. All other tests use the unedited client modules.
The two proof sites in #1929 use work by **Jingyuan Li and Sven Benson**.
Some client headers also list Benson and Cowgill together. GitHub accounts
identify the PRs and do not assign sole mathematical authorship.

Each resolved donor is checked within the **client** lock. The provider
revision identifies the original source block. Its checkout is not substituted
for the actual compiled dependency. For example, #1920 consumes #1359 at
`a51b5634`. Newer PR heads never inherit these observations.

## Reproduction

Use Linux, Python 3.10 or newer, Git, and Lean 4.36.0 on PATH. The script
fetches the public source pins and Mathlib cache into separate worktrees.
Run from the root of LibLib.

```sh
python3 checks/removal/replay.py --client 2003
python3 checks/removal/replay.py
bash checks/verify.sh
node docs/reuse/model.test.mjs
node docs/reuse/view.test.mjs
```

The first command checks the original budget equality case. The second
compares every experiment field except the observation time. Use
`--out /tmp/recheck.json` to save a separate run for inspection.
GitHub Actions also retains a report per pinned client.
The [Lean register](../../LibLib/Removal.lean) checks the four outcomes,
the exact edge, lock agreement, and both evidence bundles. Its
[report reader](../../checks/removal/CheckReport.lean) runs independently
of the web view. Neither the reader nor the browser performs a kernel replay.

A timeout, missing module, wrong error, mismatched type or failed control
stops publication. A surviving proof fails the positive test as well.
Existing records apply only to their old pins. A changed source inventory
or report digest removes the verification display until a new validated
snapshot is available. No merge, registry score or leaderboard rank is
awarded for these records.

## Original source observations on December 30, 2026

Five open MathEconLib clients authored by GitHub account 1121490 (`bocowgill`) explicitly invoke twelve declarations from seven provider PRs authored by account 129682319 (`Svyable`). The second batch includes the jointly authored Jingyuan Li–Sven Benson #1704. All five clients have successful CI at the pinned heads; none had merged at observation. One earlier client has an additional independently reported fresh kernel replay.

* [#1920](https://github.com/matheconlib/matheconlib/pull/1920): three comparative-statics declarations, in one private theorem of a worked example. The client uses #1359 at a51b5634, not the later doc-only head da4f67c2, and #1370 at 86c96a60. The exact provider theorem blocks and resolved declaration blocks in its combined stack are equal as source text. The three invocation lines are separately pinned.
* [#1451](https://github.com/matheconlib/matheconlib/pull/1451): three stationary-energy/reward-variance declarations from #1130 and #1315 in an anonymous regression example; both providers had merged at observation. The actual invoked theorem blocks equal the pinned provider source text. The regression's green CI is recorded; no independent replay is claimed for this client here.

`pilot.json` records observed PR roles and states, explicit GitHub numeric account IDs, pinned source revisions, blob SHAs, source line links and separate CI/review receipts. `model.mjs` validates the shape and counts distinct (provider PR, fully qualified declaration, client PR) triples. It intentionally deduplicates repeated invocations of one declaration in one client PR and identical repeated observations. Conflicting duplicates are rejected rather than silently counted or overwritten.

Do not infer mathematical priority from PR authorship. Independent here means distinct observed PR author accounts, not independent funding, human authorship, or peer-review endorsement. This is not a general declaration-graph extraction or proof-authenticity checker. Status is an observation, not a continuously refreshed current state. No claim of complete coverage.

New exact-head observations, December 30:

* [#1929](https://github.com/matheconlib/matheconlib/pull/1929) invokes three declarations from the jointly authored merged #1704. The provider and resolved source blobs are identical.
* [#2003](https://github.com/matheconlib/matheconlib/pull/2003) invokes `rate_spec` from open #1487, whose exact theorem block matches the client; #1440 is the merged foundation, not the declaration provider.
* [#2025](https://github.com/matheconlib/matheconlib/pull/2025) invokes two declarations from merged #1439; the provider and resolved source blobs are identical.

Excluded controls: #2026 credits the generalization of #1352 but does not invoke its original declaration as verified by this pilot. #1748 is a credited coauthored extension, not a counted invocation in this pilot. LibLib #4 proves a distinct cross-repository same-author reuse invariant; that is not independent-author adoption.
