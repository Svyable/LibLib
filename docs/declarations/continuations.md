# PR continuation evidence (selected MEL pilot)

This registry is the PR-level seam of the existing [mathematical lineage](lineage.html) explorer.
It is not a second declaration graph, scientific-credit model, or score input. The original 11 MEL pairs are retained at their dated observation; the additional Physlib
same-head pair has its own `observedAt`. The estate sample has a separate observation window. All records are historical
snapshots, not live status. All selected actor IDs are the same observed GitHub author account;
this does not certify human authorship, independent reuse, or equivalence of modified proofs.

- **Same head:** both PRs use the exact same source commit. Their bases can differ; one PR can
  consequently show a much wider changed-file list (#174 versus #1070).
- **Identical selected files:** all listed substantive Lean blobs match. Umbrella, dependency,
  base and unlisted files are intentionally excluded.
- **Identical production, expanded tests:** selected production matches and the upstream side
  includes an additional regression, with no source blob on the prototype side.
- **Modified successor:** actual shared file blobs differ. The notes explain the observed
  adaptation; no formal equivalence or new theorem assertion.

Each endpoint separates the PR repository and number from the actual source/head repository,
commit and base. CI records are outcomes returned by exact-head PR workflow lookup, not a new
kernel replay. Review entries record submitted time and scope; approval does not mean merge.
The provider did not return workflow completion timestamps or structured review commit pins, so
this pilot uses the explicit dated observation snapshot and does not invent either field.

Both raw PR records must remain in the existing activity ledger. These twelve links are
non-scoring provenance, not twelve additional credited works or source-use edges. No action
on open PRs, no auto-close, no rank change.

## Consumer integration

The standalone [continuation panel](continuations.html) opens from the provider evidence gateway and reads this historical snapshot locally. No credit or activity aggregation imports it. Open lineage PR #76 edits the current lineage page, graph data/model, source checker and tests.
This isolated registry introduces no modifications to those paths. Once #76 settles, its
existing `lineage-app.mjs` can import `validateContinuations`, `selectContinuations`, and
the link builders from `continuations-model.mjs`, then fetch `continuations.json` as a
separately validated optional evidence panel. Do not put PR pairs into declaration-family
nodes or `source-use` edges.

Use the existing query filter (family selection applies only to declaration families),
with a separate heading and separate record count. Show both PR links, snapshot dispositions
and CI links, the relation badge, selected file links (only when that side has a blob), and
the scope note. For missing or invalid snapshot, show “PR continuation evidence unavailable”;
never infer a pair by title alone. No activity, credit or ranking consumer should import this module.
After #76 merges, include the source-pin byte comparisons in its existing lineage source
audit and add native browser coverage for exact PR query, unknown query, mobile, source links,
and unavailable data. The local shape/negative controls are
`node --test scripts/continuations.test.mjs`. They check consistency, not remote SHA
authenticity or proof validity.

## Bounded estate verification-quality sample

The appended `estate` observation is deliberately not a whole-repository census. GitHub
search for open PRs returned its selected 100-result cap for both Svyable/desk and
Svyable/physlib; the chosen sample is exactly the 12 oldest and 12 newest returned results
in each, with no overlap. The author-filtered upstream Physlib query returned one open PR.
The 49 sampled rows have exact source/head and base pins, observed numeric GitHub actors,
creation/update timestamps, changed-file lists as counted, and exact-head PR/push workflow
and combined status-context observations. Population totals stay unknown here. This sample
is not random and must not be extrapolated to the estate or compared as a global rate.

| Cohort | Selected open PRs | Draft | Nondefault base | Reported not mergeable | Lean path observed | CI success observed | Action required | No check returned |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Desk | 24 | 14 | 0 | 11 | 0 | 0 | 0 | 24 |
| Physlib fork | 24 | 24 | 16 | 0 | 24 | 12 | 0 | 12 |
| Physlib upstream, Svyable-authored search | 1 | 1 | 0 | 0 | 1 | 0 | 1 | 0 |

These are the model-derived counts for this pinned sample, not global counts. Twelve exact
base-branch/head matches identify sampled parent PRs within the Physlib fork. Other nondefault
bases are not automatically proven stacks. A reported nonmergeable flag is not a diagnosed merge
conflict. No observed failures, pending or unknown results appeared in this bounded sample;
the classifier still treats each separately. A successful workflow is not a proof receipt;
a returned empty check list means no checks returned from these lookups, not proof failure,
global absence of checks, or absence of a separately verified source artifact.

Five distinct Physlib source receipts have actual source-head, manifest, toolchain and file
pins, warning-fatal and named standard-only checks and target-module kernel replay logs.
They match six sampled PR observations because fork #3 and upstream #2514 use the exact
same source head; show the receipt once, with both PR links. The actual logs for #3 and #5
show target-module replay without `--fresh`, though PR descriptions use the word “fresh.”
This receipt records the checked command, not the description's stronger claim. The upstream
#2514 run is action_required and returned no jobs. This neither negates the fork source receipt
nor establishes upstream acceptance. Absence of a selected proof receipt for the other sampled
PRs is unknown, not a claim of no proof.

The independent-use reference is not a second reuse ledger. It points to the existing
LibLib source-observed pilot at an immutable revision and its #1920 client, whose three
invocations of #1359/#1370 and exact source/client blobs were rechecked. Actual client fresh
leanchecker replay passed. The two observed PR author accounts are distinct; no independent
human-authorship or scientific-priority claim. Do not count the references again.

The gateway panel displays continuation provenance and the bounded estate sample separately; after #76 settles the existing lineage and profile surfaces may link directly to this same panel. Use `summarizeEstate` to recompute
counts from the exact snapshot and explicitly display every cohort denominator. Show
workflow observations and proof-receipt details in different cells; show source-match
duplication only for receipt grouping, never change the raw PR activity ledger. An unknown
population should stay unknown. Include browser tests for 320px and 1280px, missing/invalid
sample, separate unknown CI and no-returned-check states, and the two PR links to one receipt.
Do not install another collector or scheduled workflow.
