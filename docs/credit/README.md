# LibLib contribution index

[Browse](https://svyable.github.io/LibLib/credit/) · [Nominate](https://svyable.github.io/LibLib/credit/#submit) · [Public queue and appeals](https://github.com/Svyable/LibLib/issues) · [PR leaderboard](https://svyable.github.io/LibLib/#leaderboards)

This is a curated pilot, with selection bias toward FraudLib and a handful of public repositories. An absent record says nothing about a person's work. The existing merged-PR total is independent. Do not add the two scores.

## Trace a contribution

- In the [FraudLib graph](https://svyable.github.io/LibLib/credit/#work/steps), the observation branches to a tool and a statistical replay. The proof builds on that investigation. The correction is a sensitivity calculation by the same contributor. There is no journal correction or independent replication claim.
- For [histogram binning](https://svyable.github.io/LibLib/credit/#work/bins), the PR explicitly cites the post. Credit for the prompt stays with the cited handle. Credit for the documentation goes to the GitHub author. Follow-up counts are direct edges only.
- The four authors of the hat paper share a unit equally by convention. Paper IDs are local bylines. No claim about relative effort, chronological priority or formal verification follows.

## Review and appeal

Paste a source to create a pending issue draft or download the JSON for a curator. No X credentials or GitHub account are needed to prepare a submission. Publishing through Issues requires a GitHub account. A curator can also run `node scripts/credit-candidates.mjs < pulls.json` on a public GitHub REST array of PRs with merged_at. This emits unranked post/PR leads. Never infer causality from a mention alone.

1. Check the primary work, its date, earlier reports, identity at publication, and actual role. For GitHub check the merged PR and numeric author ID. For X check the status ID and a separate citation. Old handles can change hands. References may survive unavailable posts. These are source attributions, not verified account ownership. Keep pseudonyms separate. Do not link accounts by name or publish personal contact information.
2. Reconcile reposts and alternate sources manually. Prefer one canonical work and role. Store a direct parent only for a supported relationship. The validator checks ordered edges, unique source plus role, positive integer shares totaling 1,000 and separate reviewer IDs. It cannot detect all aliases or semantically duplicated work.
3. A maintainer documents the attribution in a PR. For reviewed status require a distinct public review source, a registered reviewer, a note and an independence declaration. Check conflicts and shared control manually. A replication role alone confers no independent status. No pilot records have passed this extra gate.
4. To challenge attribution, request a correction, or withdraw, open an issue with the record ID and public evidence only. Set disputed or withdrawn during adjudication to exclude it from standings. Preserve a versioned trail, without exposing private evidence. A new release updates the snapshot, CSV and tests. Neither allegations nor engagement metrics earn credit.

## Static API v1

GET [v1.json](https://svyable.github.io/LibLib/credit/v1.json) for profiles keyed by local ID and events in dependency order. Each profile is [platform, published name]. Each event includes id, field, role, title, source, citation, shares, links (parent IDs), status and optionally review {by, source, note, independent}. The citation documents attribution and can be a secondary reference. GET [pilot-1.json](https://svyable.github.io/LibLib/credit/pilot-1.json) for integer scores and [pilot-1.csv](https://svyable.github.io/LibLib/credit/pilot-1.csv) for itemized shares. Pin the Git revision for immutable reproduction.

Run `node --test scripts/credit.test.mjs` at the repository root. The browser uses the same rank function. Filters never redistribute coauthor shares. Every documented or reviewed event contributes one unit globally. A role denotes a contribution type, not a verdict on its quality. Ties use competition ranking.

Lean proves additivity, conservation for every list of balanced events, and the partition identity for any Boolean selection of shares. CI reconstructs the pilot as Lean terms, checks individual totals and the aggregate, audits axioms and replays the module. The theorem assumes valid allocations. It does not certify authorship, the JavaScript implementation, the contents of cited work or misconduct.
