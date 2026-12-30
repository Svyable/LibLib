# World contributor index

[Public index](https://svyable.github.io/LibLib/credit/world.html) · [Daily snapshot](https://svyable.github.io/LibLib/credit/world.json) · [Project fields](sources.json)

## Exactly what the totals count

Each project has one editorial field. The source map is a sampling frame, not a classification of personal expertise. GitHub's contributor endpoint supplies public numeric IDs, logins and positive commit counts. The original sample uses up to three 100-row pages per project. The extended sample adds one page per remaining tracked primary repository, up to 100 observations each. This field is called Lean projects. A repository already present keeps its original field and page budget. A contributor count includes all file types. The GitHub endpoint can omit authors and can lag. During a same-day expansion the old groups retain their time and added groups record their own observation time. User accounts only, with additional bot-name exclusions. Counts can lag. One ID across multiple projects counts once, even after a rename. One person can have multiple accounts and some automation uses User accounts. No real-name verification, cross-platform join, employment inference or assertion of field expertise is made.

Rank is the number of distinct sampled repositories per ID. Ties share a global position. This favors broad activity in the chosen sample. It does not contribute any PR points, independent-review credit or scientific score. The Lean leaderboard and the balanced credit ledger keep their existing rules.

## Daily evidence collection

The first successful hourly Pages run of each UTC day refreshes the index. Other runs reuse the public snapshot. The deployment checks both ledger and directory hashes on pushes. PRs test live source coverage before publication. A refresh falling below the coverage threshold keeps the previous usable snapshot with its original timestamp and a stale flag. Check the date, individual source errors, page caps and X status on every release. The directory is a rolling sample.

The collector reads recent closed FraudLib PRs and the pilot sources. Two public merged-PR searches sample recent references to X and Twitter status URLs. Up to twelve matching PRs per search are rechecked at their GitHub source. Each cited post is resolved by numeric post ID using public publisher metadata. If configured, the repository secret X_BEARER_TOKEN enables author-ID lookup for these posts. Without it, only public embeds and citations are available. The collector neither searches the entire X feed nor republishes post bodies. Status paths alone cannot verify a person. No automated cross-platform match is credited.

## Review boundary

For a qualifying approval, a different public user ID must have an APPROVED record for the exact PR head, submitted before or at merge. A later dismissal or change request by that reviewer invalidates it. Full first pages are held out. The reviewer and author may still be affiliated. These are external project review receipts, not blanket scientific reviews. Four pinned changes have additional LibLib source notes based on their diffs. The notes are automated-assistant analysis, not human endorsements.

The FraudLib #53 arithmetic check independently extracts the two hash-pinned PDFs, uses integer rounding and backwards risk-set accumulation and checks both pseudo-event results and the one-count sensitivity. It does not recover individual event times or establish clinical validity. Run with Python 3.11+ and pdftotext using `python3 scripts/independent-replay.py`. No downloaded code is executed.

To reproduce coverage run `node --test scripts/world.test.mjs` followed by `node scripts/world.mjs world.json verify` with Node 22 and GH_TOKEN in the environment. Live totals will change. Report incorrect mappings or request review through [LibLib issues](https://github.com/Svyable/LibLib/issues) using public record IDs.
