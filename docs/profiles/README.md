# LibLib contributor profiles

[Explore Svyable](https://svyable.github.io/LibLib/profiles/?id=129682319) · [Find a contributor](https://svyable.github.io/LibLib/profiles/?directory=1) · [Search GigaLean](https://svyable.github.io/LibLib/profiles/?directory=1&view=giga)

## Find contributors by work

Search [formalization bylines](https://svyable.github.io/LibLib/profiles/bylines.html) for a name, module, title, topic or identifier. Select **Works** to list matching records once per source. Open any name for a shareable list of its records and use **Listed with** to filter by another byline. **Export all records** includes the whole selected byline, source identity, revision, roles and evidence links, independent of the visible filters.

| Source | Records with bylines | What the source establishes |
|---|---:|---|
| [Lean file headers](lean-credits.md) | 10,977 of 11,382 files | A named author in a pinned file across four Lean projects. FormalChem has no qualifying headers among the 306 files inspected. |
| [Isabelle AFP](afp-credits.md) | 1,080 of 1,080 entries | An author or contributor role attached to one of 622 AFP IDs. Five IDs appear only as contributors. |
| [Mizar](mizar-credits.md) | 1,468 of 1,525 file pairs | A publication byline with an exact bibliography key. The other pairs stay unassigned. |
| [Palomar](../registrations/catalog.mjs) | Changes with the site snapshot | Authors listed on the current registered version of a result. Contact-bearing labels are withheld. Stale releases and the [34-record historical sample](../registrations/registrations.json) are labeled. |

The catalog is read from the existing Pages build. This feature makes no new provider requests. Selecting a byline directly loads only its own source and supporting metadata. An unavailable source or mismatched pin is excluded with a warning. Source data, denominators and dates are visible in [coverage](https://svyable.github.io/LibLib/profiles/bylines.html#coverage).

**Keys and interpretation.** Each AFP ID has its own page. Other keys use an exact displayed label within a single source, with each Lean repository separate. A name may refer to multiple people, a group or a tool. Unicode folding helps search only. Multiple terms must match a single byline and its associated record. Identical spellings across sources stay separate. These counts measure neither distinct people nor unique proofs. File-level authorship does not establish who proved a particular theorem.

For example, [Manuel Eberl](https://svyable.github.io/LibLib/profiles/bylines.html?source=afp&by=eberl) has both roles. The [Algebraic Numbers entry](https://svyable.github.io/LibLib/profiles/bylines.html?source=afp&work=Algebraic_Numbers) distinguishes the three authors from the contributor. Compare [two distinct name spellings](https://svyable.github.io/LibLib/profiles/bylines.html?source=mizar&q=Magdalena+Jastrzebska) found by the same accent-insensitive query.

## Find PR authors by primary repository

Select a tracked primary project in the [account directory](https://svyable.github.io/LibLib/profiles/?directory=1&project=FormalChem%2FFormalChem) to see eligible GitHub accounts with confirmed merges. The Project PRs column opens each account’s all-date receipts for that project. All other measures and ranks still use the original cohort. Select Linked to restrict to profiles with an existing GigaLean association. The GigaLean view has its own scope. An incomplete history can underestimate activity. Missing, conflicting and unknown projects cannot contribute inferred counts.

The directory also accepts the [public aliases](name-aliases.json) validated by the existing identity lookup. Search links on GitHub profiles use those aliases or the account login as queries. A search result does not connect a byline to that account, grant credit or change rank.

Run `node --test scripts/profile-bylines.test.mjs` for the offline checks. The source notes above include replay instructions. The existing profile browser suite exercises deep links, role filters, export, project receipts and missing data at 320, 390 and 1280 px.

## Contribution evidence

Svyable's profile has five searchable views. Each card opens the source links and states its own observation date. These views overlap. They do not modify ranks, curated credits, GigaLean attribution or the tracked sample.

| View | Evidence | Refresh |
|---|---|---|
| [Upstream](upstream.md) | PR landing, first-parent source change, placeholder status and bounded later references | Pinned Git history |
| [Reviews](reviews.md) | Review event, author of the reviewed PR and reviewed revision. Indexed recipients also get links in Credits. Earlier sampled events overlap. | Dated sample |
| [References](web-index.md) | Repository citations and separate Palomar registrations. Several records may concern the same result. | Dated sample |
| [Source](source-scan.md) | Headers and byte-identical Lean files in public projects under the account namespace | Pinned Git trees |
| [Submissions](submissions.md) | Public PRs and issues outside the namespace in all languages, including drafts | Daily search with bounded fallback |

Project roles link to the [published roster](https://mathecon.dev/#people) when supported by the [recognition records](../badges/README.md). A paper citing a repository does not imply a paper authored by the account. GigaLean paper links remain separate.

## What each number covers

- **Primary and fork PRs** use the same confirmed public receipts and repository roles as the Lean leaderboard. An author is a GitHub account with a positive numeric ID. Excluded rows include deleted, login-only and marked bot accounts. Each repository and PR number counts once. Fork merges remain separate. Outside namespace filters the primary track by repository owner login. This does not establish independence. Chart dates are in UTC, inclusive through the snapshot date.
- **Credits** use accepted shares from the [curated ledger](../credit/README.md). These keep their original allocations. **World projects** count appearances in the [multidisciplinary sample](../credit/WORLD.md). A commit can be represented in several data sources. The profile never adds those totals together.
- **Formal files, declarations, repositories and papers** use the public [GigaLean profile snapshot](https://github.com/ricfulop/mit-cba-gigalean/blob/main/api/profiles.json). Each build records its source revision and observation date. The transformation follows profileStatsFromSeed in the [portal source](https://github.com/ricfulop/mit-cba-gigalean/blob/f93da79ad0e0a372f30e41940da80744e41315c9/docs/assets/app.js#L4483-L4505). Use the first attribution for each distinct repository and count distinct nonempty paper IDs. Whole-repository figures can include forks and work by other people. A missing paper link says nothing about a publication record. The snapshot does not supply live follower counts. GigaLean data carries the [upstream MIT license](../recon/gigalean-cohort-LICENSE.md).
- **Ranks** use one plus the number of strictly larger counts. Primary PRs compare eligible accounts with at least one primary merge. GigaLean figures compare profiles of the same entity type in a point-in-time snapshot, so the rank may differ from the live portal. Svyable uses the same formulas as every other profile. The featured link and additional project audit confer no rank advantage.

## Contributions to projects listed by GigaLean

[Inspect external projects](https://svyable.github.io/LibLib/profiles/?id=129682319#external-projects) on any account with primary merges outside its current namespace. Select a count for the actual merged PRs. Select a catalog record for the repository and revision that GigaLean indexed. The table works for contributors without a linked GigaLean account. When there is a link, the final column checks whether the repository appears in the separate profile snapshot under any role.

The denominator includes all observed primary merges outside the account namespace. The numerator restricts that same set to destinations with an observed or truncated card in the [pinned search inventory](../search/breadth.json). The join uses the whole case-insensitive repository name. Moved projects and name reuse can affect it. Missing cards stay visible. The dates can differ, so a match establishes neither inclusion of a particular PR in that revision nor authorship of its files. These counts do not change rankings or add profile attributions.

## How much does one repository affect a rank?

Open [Rank sensitivity](https://svyable.github.io/LibLib/profiles/?id=129682319#sensitivity) on any profile with primary PRs. The default removes the account’s largest primary project from every account, recalculates the positive-count population and uses the same rules for ties. Select any other primary project with eligible records. The independent native-only comparison excludes canonical [Tau Ceti queue](../census/queue.md) and Mathlib Bors receipts from everyone. The main comparison still includes all confirmed primary PRs. Each Activity receipt links the PR and, for these queue records, the exact canonical commit.

[Budget sensitivity](../../checks/rank.md) is a separate Lean calculation for every account. With the subject and cohort fixed, it gives the fewest additional competitor receipts that can cause a given drop in rank. It leaves the published ranking unchanged.

## Repository owner matches

The existing pinned observations are supplemented by the [GitHub survey](../census/github.json). An additional association requires agreement between an individual owner ID in the survey, a matching repository-owner attribution, the public GitHub account URL and handle, the GigaLean ID or login and the numeric GitHub avatar ID. Ambiguous identities and conflicts with observed accounts are held out. A survey match supplies a discovery link only. It cannot add PRs or credit. Source dates can differ and a public handle does not authenticate a person.

## Read the comparisons

Select any LibLib rank to open the matching leaderboard with the contributor highlighted. Search and linked-only filters retain the full rank. The thirteen measures have separate denominators. Each uses accounts with a positive observation for that measure. Equal counts share a place and the next place skips tied accounts. A dash means no observation. Check the denominator before interpreting a high rank in a small pilot.

- Primary PRs, distinct primary repositories and active UTC days use the whole observed primary history. The 30 and 90 day options cover UTC calendar dates, including the partially observed snapshot date. The main galaxy chart instead uses elapsed time for its rolling filters. The branch split compares the recorded PR base with the registered branch. It cannot reconstruct earlier changes of default branch.
- [Outside namespace](https://svyable.github.io/LibLib/profiles/?directory=1&sort=outside) uses the current sampled login. A renamed account or repository can change this comparison. [Fork PRs](https://svyable.github.io/LibLib/profiles/?directory=1&sort=fork) remain a separate measure.
- Credited works count distinct records. Credits sum the recorded shares. World projects count distinct case-insensitive repository names per GitHub ID. Sampled commits sum the corresponding contributor counts and can include the same underlying change more than once.
- The Credits tab links to sampled event actors, documented follow-ups, declaration checks and proof invocations. The build deduplicates discussion records by GitHub event type and ID. It keeps review submissions distinct from approvals, published roles distinct from proposals, and draft uses distinct from merged uses. These samples never add merge points. See [events](../contribution-events/README.md), [relationships](../contribution-graph/README.md) and [reuse](../reuse/).
- The Repositories tab joins PR destinations with GigaLean and any additional inventory by repository name. Select a PR count for its all-dates receipts. Tracking status describes the repository history. Pending, unavailable and incomplete histories can change the rankings.

[Inspect coverage](../census/) to compare four views of one account. All primary PRs include personal projects. Outside removes each author's own namespace. Multi-author counts every primary merge in a repository with at least two observed eligible authors. This scope can change retrospectively when a second contributor appears. No view establishes independent review. The sample excludes repositories without tracked histories and omits unresolved external merge markers.

## Matching and corrections

The stable link uses a numeric GitHub account ID. The GigaLean destination uses its published profile handle. Require one GitHub connection, the public account URL, a matching current sampled login and an attributed owner repository in that namespace. Hold shared links, name collisions, inconsistent account references and conflicting GitHub avatar IDs out of automatic matches. Avatar data can veto an association and never creates one. Display names, similar X handles and bylines do not connect profiles. A match is a public association. It does not authenticate the account holder or claim the profile. Submit a [correction](https://github.com/Svyable/LibLib/issues) with public record IDs only.

## The Svyable coverage audit

The first dedicated project inventory covers public, non-fork, non-archived repositories returned for GitHub ID 129682319. It counts regular Lean files at the recorded revision, excluding lakefile.lean, common dependency and build paths, symlinks and submodules. An explicit empty-repository response counts as inspected. Partial trees, unavailable responses and budget omissions stay unknown. The inventory is bounded at 180 public API requests and 90 seconds. Complete inventories are cached for the UTC day. Check the timestamp, omitted count, stale marker and errors. The difference view compares case-insensitive repository names against the profile attributions only. Absence there does not establish absence from every GigaLean index.

## Reproduce

Run `node --test scripts/profiles.test.mjs scripts/profile-inventory.test.mjs`. The Pages job generates the world sample, then runs `node scripts/refresh-profiles.mjs docs verify` with a read-only GitHub token for public lookups. Verification uses public LibLib receipts. Production reads the newly generated site receipts instead. The browser tests exercise both viewport sizes. A push verifies the exported Svyable file against its built SHA-256 and the live match against the expected GigaLean handle.

- [Index](https://svyable.github.io/LibLib/profiles/index.json) contains source dates and revision, the number of eligible matches and two arrays. Version 3 keeps the first six account columns (ID, login, primary, fork, sampled projects, millicredits) and appends primary repository count, active days, 30-day primary, 90-day primary, outside namespace, sampled commits, credited works, default-branch primary PRs and primary PRs in projects with at least two eligible numeric PR authors. The histories array gives repository name, observed merge count, eligible author count and unresolved marker count. The latter is a count of records awaiting evidence. The tracking array stores repository name, track and history status. Account shards add branch counts in `bases` and optional unranked samples in `evidence`. GigaLean rows hold handle, type, files, declarations, repos, papers, matched ID or null and file rank.
- [Links](https://svyable.github.io/LibLib/profiles/links.json) maps GitHub IDs to GigaLean handles. The compact lookup only loads on expanded views.
- Account records are grouped by numeric ID modulo 64 in data/0.json through data/63.json. Each merge is a UTC day, repository, PR number and fork flag. [Svyable JSON](https://svyable.github.io/LibLib/profiles/svyable.json) duplicates that account’s shard entry for easy independent inspection.

## Before submitting a GigaLean revision

[Compare the public submission window with a source scan](giga-queue.md) to find existing receipts for a repository and commit. This offline check is separate from attribution and rankings.
