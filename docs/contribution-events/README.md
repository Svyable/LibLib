# Bounded activity observations

The 2026-12-30 MathEconLib sample is a **partial** real public GitHub API observation, not a full activity history. It inspected 3 of 10 observed changed works in 16 requests and retained 24 distinct event IDs. The complete watermark is null. The sample stores identity keys, sources, content hashes and status; no comment bodies. No scores or legacy merge counts change.

Run a new bounded snapshot locally with Node:

```sh
node scripts/contribution-events.mjs matheconlib/matheconlib 2026-12-30T00:00:00Z new-snapshot.json [previous.json]
```

The optional previous snapshot must be the exact same numeric repository; a complete observation advances the watermark only if all enumerated feeds and per-work pages have completed within caps. Incomplete runs keep the last existing watermark and all newly observed versions. Completion is scoped to these bounded API feeds, not a promise all historical activity has been indexed or all changes are atomic. Use a new output path on every run. The optional GH_TOKEN can be used for public GitHub read requests. Full audit/backfill and scheduled expansion are deliberately separate.

The profile activity timeline separates unclassified API events from the audited graph receipts. The same event may be present in both views and is never added together. Event actors are not automatically the work's author. Missing data is unknown, not zero. Native proof or academic merit does not follow from an activity receipt. Source hashes document observed bytes, not a signature or proof of content authorship.

## Scope planner

`planActivity(registry, checkpoints, options)` selects only the existing tracked registry libraries. Initial priority is MEL, Mathlib, Physlib, Formal Conjectures, FormalChem, CSLib. It rotates all remaining unvisited tracked libraries, then oldest attempted scope (including partial runs), respecting repository and request caps. A plan is not a completed ingestion run. No existing hourly workflow or social observation job is changed by this module.
