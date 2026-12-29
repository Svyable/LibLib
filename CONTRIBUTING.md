# Contribute to LibLib

LibLib is the **directory and public activity leaderboard** for independent Lean projects. It is not a theorem library, a scientific-value score, a proof-validity checker, or an ownership claim. The native Lean receipt model is evidence-integrity infrastructure; no research-molecule quota applies to LibLib.

[Choose a public contributor task](https://svyable.github.io/LibLib/contribute.html) · [Browse tasks in source](docs/contribute.html) · [Explore the directory](https://svyable.github.io/LibLib/) · [Lightcone field instruments](https://svyable.github.io/lightcone/libs/field/) · [Research-library cohort](https://svyable.github.io/lightcone/elements/cohort/)

## Start with a small real contribution

1. Read the [README](README.md), [merge audit](MERGE-AUDIT.md) and the target task. Check existing open issues/PRs and ask on an existing relevant thread or open **one** scoped issue only if coordination is actually needed. Claim-first is advisory, not an exclusive reservation or permission to publish. Do not duplicate the active 41-repository staging or Tau Ceti adapter.
2. Make one focused branch from current main. For metadata, give the canonical repository, observed date/revision, and exact source link. For an interface bug, provide a small reproducible control and clear expected behavior. No Lean install is needed for the directory, documentation, tests, or browser instruments.
3. Run the appropriate native checks below, inspect the diff and record what was actually checked. Submit one narrow PR with a human-readable statement of scope, source links, acceptance result and any limitations. Disclose AI assistance where used. "Passed tests" is not a claim of new theorem proofs.
4. Respond to reviewer requests. Avoid force-pushing branches other contributors depend on, mass metadata churn, speculative rank claims, or opening many issues for one task. We welcome negative findings and exact unknowns.

## Native checks (no network crawl required)

Node.js 22 (as used by the project site workflow) and Git are enough for most tasks:

```sh
node --test scripts/ingest.test.mjs scripts/bors.test.mjs scripts/reservoir-import.test.mjs docs/tests/evidence.cjs
node --check docs/galaxy.js
node --input-type=module -e 'import fs from "node:fs"; import {validateRegistry} from "./scripts/ingest.mjs"; validateRegistry(JSON.parse(fs.readFileSync("docs/registry.json","utf8")));'
```

For local browsing, run `python3 -m http.server 4173 --directory docs` and open http://127.0.0.1:4173/. The checked-in dataset is a fallback, not a live crawl. For browser changes use the exact PR workflow's pinned Playwright 1.56.1 on supported Ubuntu 24.04:
```sh
npm install --no-save --package-lock=false --ignore-scripts playwright@1.56.1
npx playwright install --with-deps chromium
# With the static server running:
node docs/tests/coverage-browser.mjs
```
Other operating systems may need a supported Playwright setup; report unrun browser checks rather than calling them passed. Do not commit node_modules, lockfile churn or local build artifacts. The hosted PR only tests; main/scheduled deployment owns public ingestion. Do not start a separate large crawl.

Only if a contribution actually changes Lean evidence-infrastructure code: use the pinned Lean 4.36.0 toolchain and run `bash checks/verify.sh` (warning-fatal build, named standard-only audits and separate module replay). This is not a requirement for metadata or documentation contributions, and it is not a research-molecule task.

## Evidence and scoring discipline

- A discovery record is not tracked history; tracked status is not completed traversal; partial counts are observed lower bounds.
- A fork's own PR is not upstream acceptance, and inherited commits are not local PRs. A native/Bors merge is deduplicated by exact repository and PR identity. Unknown authors or historical base branches stay unknown.
- A title marker alone does not establish a Bors landing; require canonical first-parent history matching the existing conservative adapter. No guessed merges, manual rank adjustments or weights designed to favor one repo.
- Record direct, inherited, source-observed and compiled direct dependency evidence separately. Compiler receipts are not statements of independent authorship or proof authenticity.
- Do not collect private files, personal profiles, secrets, or unpublished data. Public contribution metadata only. Respect source licensing, API budgets, repository permissions and third-party contribution rules. Original code/site/workflow source is 0BSD and original documentation/data/artwork CC0-1.0 as stated in [LibLicense](LIBLICENSE.md); third-party materials keep their own licenses.

### Current orientation (pinned snapshot, December 29, 2026)

At `2728e7690e0c482757ba11dd71c62fc4b21a569c`, 59 tracked repositories and 500 deduplicated discovery listings are present. The checked-in fallback has 50 unavailable and nine not-recorded coverage entries. A previous actual published [hosted ingest](https://github.com/Svyable/LibLib/actions/runs/52430893415/job/162189820176) observed 56 complete, two partial (Mathlib and Tau Ceti) and one unavailable; the current Pages snapshot can differ. This is not a complete scientific census. The [41 staged metadata candidates](https://github.com/Svyable/LibLib/tree/687c9f700004210b2a6112846c0e8f6d8ce4013a) are not tracked/crawled just because their metadata was checked. No new registry entry, crawl or ranking is implied by this contributor backlog.
