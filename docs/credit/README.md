# LibLib contribution index

[Browse](https://svyable.github.io/LibLib/credit/) · [Nominate](https://svyable.github.io/LibLib/credit/#submit) · [Public queue and appeals](https://github.com/Svyable/LibLib/issues) · [PR leaderboard](https://svyable.github.io/LibLib/#leaderboards)

The credited sample favors FraudLib and a small group of public projects. The [world index](world.html) separately samples account activity across disciplines. Only documented or independently reviewed roles enter these standings. An absent record says nothing about a person's work. The existing merged-PR total is independent. Do not add the two scores.

## Trace a contribution

- In the [FraudLib graph](https://svyable.github.io/LibLib/credit/#work/steps), the observation branches to a tool and a statistical replay. The proof builds on that investigation. The correction is a sensitivity calculation by the same contributor. There is no journal correction or independent replication claim.
- For [histogram binning](https://svyable.github.io/LibLib/credit/#work/bins), the PR explicitly cites the post. Credit for the prompt stays with the cited handle. Credit for the documentation goes to the GitHub author. Follow-up counts are direct edges only.
- The four authors of the hat paper share a unit equally by convention. Paper IDs are local bylines. No claim about relative effort, chronological priority or formal verification follows.

## See who made a result possible

The [FraudLib proof](https://svyable.github.io/LibLib/credit/#work/sharp) links to two parts of the same audit. The tool and the replay both use the initial observation, so the full path lists it once. The replay also uses the [published R code](https://doi.org/10.1371/journal.pone.0224137.s001) on pages 9–11. [PLOS](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0224137) assigns the Software role to Eugene Demidenko. Credit here covers that specific role. The publisher lists his ORCID. We have no evidence of account control or endorsement of the audit. [Larkin et al.](https://doi.org/10.1056/NEJMoa1504030) provided the original trial tables. They appear as source context without allocating the group’s credit to one person. See the [audit notes](https://github.com/Svyable/FraudLib/blob/ffff179386a25087bc261a88702d77ebaf76f7c0/evidence/citation-review/README.md).

The [visitor page](https://svyable.github.io/LibLib/credit/#work/visitor-test) connects a report attributed to @domlet, brittag’s navigation change and cachar’s local test. The [second link](https://github.com/doubleunion/doubleunion-dot-org/issues/57) points into the same discussion and earns no second observation. The [SciPy review](https://svyable.github.io/LibLib/credit/#work/odds-review) called for more tests on a development revision. The [Astropy review](https://svyable.github.io/LibLib/credit/#work/redshift-review) discussed special handling for pandas. Each review describes specific work. An approval alone earns no credit here. A contribution labeled Review leaves the independent attribution check open.

For the six added cross-platform pairs, the link appears in a merged PR description and the changed files address the cited subject. This supports a documented connection. A surviving link cannot establish who controlled the account, first discovery, or exclusive influence. In particular, [EasyBuild](https://github.com/easybuilders/easybuild-easyconfigs/pull/8957) also cites Slack. GitHub issue authors receive separate credit for reports that explicitly informed the changes in SciPy and Astropy.

## Review and appeal

Paste a source to create a pending issue draft or download the JSON for a curator. No X credentials or GitHub account are needed to prepare a submission. Publishing through Issues requires a GitHub account. A curator can also run `node scripts/credit-candidates.mjs < pulls.json` on a public GitHub REST array of PRs with merged_at. This emits unranked post/PR leads. Never infer causality from a mention alone.

1. Check the primary work, its date, earlier reports, identity at publication, and actual role. For GitHub check the merged PR and numeric author ID. For X check the status ID and a separate citation. Old handles can change hands. References may survive unavailable posts. These are source attributions, not verified account ownership. Keep pseudonyms separate. Do not link accounts by name or publish personal contact information.
2. Reconcile reposts and alternate sources manually. Prefer one canonical work and role. Store a direct parent only for a supported relationship. The validator checks ordered edges, unique source plus role, positive integer shares totaling 1,000 and separate reviewer IDs. It cannot detect all aliases or semantically duplicated work.
3. A maintainer documents the attribution in a PR. For reviewed status require a distinct public review source, a registered reviewer, a note and an independence declaration. Check conflicts and shared control manually. A replication role alone confers no independent status. No pilot records have passed this extra gate.
4. To challenge attribution, request a correction, or withdraw, open an issue with the record ID and public evidence only. Set disputed or withdrawn during adjudication to exclude it from standings. Preserve a versioned trail, without exposing private evidence. A new release updates the snapshot, CSV and tests. Neither allegations nor engagement metrics earn credit.

## Static API v1

GET [v1.json](https://svyable.github.io/LibLib/credit/v1.json) for profiles keyed by local ID and events in dependency order. Each profile is [platform, published name]. Each event includes id, field, role, title, source, citation, shares, links (parent IDs), status and optionally review {by, source, note, independent}. The citation documents attribution and can be a secondary reference. GET [pilot-2.json](pilot-2.json) for integer scores, [pilot-2.csv](pilot-2.csv) for itemized shares and [pilot-2-sources.json](pilot-2-sources.json) for numeric GitHub author and object IDs, source times, review commits, merged PR revisions and cited status links. GitHub review sources retain the exact #pullrequestreview fragment. Optional context links add neither an event nor a share. The [original release](https://github.com/Svyable/LibLib/tree/d8726b2566643ccabd7f0e6de29ca9b066576898/docs/credit) remains reproducible. Pin the Git revision for immutable reproduction.

Run `node --test scripts/credit.test.mjs` at the repository root. The browser uses the same rank function. Filters never redistribute coauthor shares. Every documented or reviewed event contributes one unit globally. A role denotes a contribution type, not a verdict on its quality. Ties use competition ranking.

Lean proves additivity, conservation for every list of balanced events, and the partition identity for any Boolean selection of shares. CI reconstructs the pilot as Lean terms, checks individual totals and the aggregate, audits axioms and replays the module. The theorem assumes valid allocations. It does not certify authorship, the JavaScript implementation, the contents of cited work or misconduct.

## Replay and limits

Run `node scripts/trace-sources.mjs` to compare the GitHub evidence with public REST records. Optional GH_TOKEN increases the request allowance. A mismatch requires inspection. Automated checks establish identifiers, revisions, timestamps and the presence of citations. Read the linked diffs to assess what the contributors did.

The browser walks backwards from the requested work through accepted parents, stopping at a pending, withdrawn or disputed entry. It reports each reachable record once. Numbers refer to dependency order, which can differ from merge order. For example, the Fisher documentation cites the odds ratio PR while it was in development.

Lean traverses the same records in reverse dependency order. It proves invariance under repeated requests, that the result is a sublist, that unique IDs remain unique and that the selected budget is bounded by the ledger budget. CI compares all individual paths from the browser algorithm with Lean reductions for this release. This last check covers the published records. It does not prove equivalence of the two programs for arbitrary inputs.
