# Erdős problem-status source desk

A pinned snapshot of the community Erdős-problems status dataset, kept so
that LibLib's Erdős lanes can cross-reference a problem's recorded status
against a fixed, reproducible source instead of a drifting live page.

## Pin

- Source: `data/problems.yaml` in the community repository
  [teorth/erdosproblems](https://github.com/teorth/erdosproblems)
  ("A community database for the problems on the erdosproblems.com
  site"), pinned at commit
  `b3337ebac10945fd38acbd00db8a40ec67a26244`.
- Retrieved 2026-12-31. URL, commit and SHA-256
  (`b51d8674…25fcd5`) are pinned in [sources.json](sources.json).
- Counts recomputed from the pinned file by [count.py](count.py) are in
  [counts.json](counts.json): **1,221 problems** (1,221 distinct problem
  numbers), 114 with a prize. Recompute and verify with
  `python3 count.py --check` (Python 3.11+, PyYAML); the check fails on
  any perturbed count and on any change to the pinned file.
- Licence: the source repository is Apache-2.0. This desk cites the
  source here and wherever its counts are quoted.
- A new retrieval is a new pin with a new date and hash. This pin is
  never edited in place.

## Coverage statement — read before using any count

- **This is not erdosproblems.com's own dataset.** The official site
  publishes no JSON, API or data export that we could verify, and since
  the maintainer's 6 October 2026 policy post the site **no longer
  displays problem statuses at all** — the solved count and percentage
  were deliberately removed to stop status changes being treated as a
  scoreboard. The dataset pinned here is the separate community
  database that tracks the same problem numbers. LibLib pins it as a
  *community source*, labelled as such, and does not present its counts
  as the site's.
- **The status triple is never collapsed.** Each record keeps three
  separate fields, and this desk preserves all three in the snapshot:
  `informal_status` (the mathematical status as the dataset records it:
  proved 340, disproved 145, solved 104, open 568, and smaller
  categories), `formal_status` (whether a formal proof is linked:
  `Lean` for 562 problems, `unformalized` for 659), and the dataset's
  own combined `status` (e.g. `proved (Lean)` 271, `open` 476,
  `open (Lean)` 92). A combined value like `open (Lean)` is meaningful
  — problem 3 links a Lean proof whose note states it has "not yet
  been digested by a human reader, so the informal status remains
  open" — and any LibLib display that flattened it to "solved" would
  be wrong. LibLib quotes the field it uses, by name.
- **A linked formal proof is a claim field, not a verification by
  LibLib.** `formal_status: Lean` records that the dataset links a
  proof (with URL and note). It does not record that anyone replayed
  that proof against the pinned Formal Conjectures statement, and the
  known failure mode is real: an independent audit published at
  isitsolved.com (audit iis:2612.02094, 2026-12-30) examined seven Lean
  proofs linked from Erdős entries and found the linked files proved
  the authors' own restatements, with the equivalence to the pinned FC
  declaration left trusted rather than machine-checked. LibLib
  therefore treats every status in this snapshot as *reported by the
  dataset*, and its own verification labels (in the contribution graph
  and reuse pilot) continue to come only from LibLib's own receipts.
- **No references or DOIs.** The dataset carries no bibliography field;
  references live on the website's problem pages. This desk cannot
  supply citation provenance, and LibLib does not pretend otherwise.
- **Completeness is the dataset's, not Erdős's.** The denominator is
  the 1,221 problems in the database. Whether that is every question
  Erdős asked is not claimed by the dataset and is not claimed here.
- **No rates, no rankings.** This desk publishes counts with their
  denominator only. It computes no "percent solved" headline — the
  official site removed exactly that number on purpose, and LibLib
  does not reintroduce it as a leaderboard.

## How LibLib uses this desk

- Erdős-lane records may cross-reference a problem number against this
  snapshot, quoting the named field (`informal_status`,
  `formal_status`, or the combined `status`) with this pin's date.
- A status here never changes a LibLib verification label, a reuse
  relation, or any board total. It is provenance for a claim, kept
  separate from verification, per the
  [leaderboard standard](../leaderboard-standard.md).
