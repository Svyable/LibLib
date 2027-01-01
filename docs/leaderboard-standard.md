# The LibLib leaderboard standard

Adopted 2026-12-31. This is the binding standard for every leaderboard,
ranking, index total or comparative count that LibLib publishes, on this
site or in a LibLib-maintained surface elsewhere. A board that cannot meet
a clause is **fixed, or explicitly marked as not meeting it** — never
quietly polished. The audit below is re-run whenever a board changes; the
[comparator study](comparators.md) records how the rest of the field
handles the same questions and what LibLib adopted or rejected from them.

## The seven clauses

1. **Pinned reproducibility.** Every number on a board is reproducible
   from a pinned snapshot: the snapshot carries a content hash, and a
   checker recomputes the board's numbers from the snapshot and fails on
   a perturbed number. A live-refreshed board must say so and name its
   refresh rule; it may not borrow the authority of a pinned one.
2. **Denominators, coverage, as-of.** Every rate or rank carries its
   denominator (the population it was computed over), a coverage
   statement (what the sample includes, excludes, and may have missed),
   and an as-of date. A rank without its population is not published.
3. **Exact labels.** Verification states use only the governed labels —
   *written*, *computational*, *kernel-verified*, *independently
   reused*, *upstream accepted* — and reuse is recorded only in the
   governed relation kinds: *identical source*, *same-name-different-
   statement*, *proved equivalence*, *source invocation*, *independent
   adoption*, *proposed transfer*. A citation, an import line, or a
   similar name is **not** reuse and is never counted as one.
4. **No inflation.** Counts are never inflated by forks, aliases,
   renames, mirrors or duplicate proofs. One underlying work counts
   once, under its canonical identity, however many names or copies of
   it the sources contain.
5. **Claim and verification are separate fields.** A claim (a result was
   submitted, registered, or reported) and its verification (a checker
   replayed it) are stored and displayed as separate fields, so a board
   can show claimed-vs-verified side by side. Neither field may silently
   borrow the other's value.
6. **No composite merit score.** Heterogeneous units (merges, reviews,
   invocations, registrations, stars) are never summed into one score.
   Boards rank one stated unit at a time, with ties and their rule
   stated.
7. **Absence is not zero.** A missing observation is displayed as
   unknown/unavailable, never as zero activity, and a board says what an
   absent record does and does not establish.

## Audit of current boards — 2026-12-31

Verdicts: **meets** (all applicable clauses), **meets with stated
caveats** (clauses met; limits are printed on the board itself), or
**not yet** (a named clause is unmet; the gap and its fix are recorded
here and in the backlog in [comparators.md](comparators.md)).

| Board / surface | Where | Verdict | Basis and specific gap |
|---|---|---|---|
| Merged-PR leaderboard (library + contributor boards, receipt ledger) | homepage `#leaderboards`, `leaderboard.json`, `receipts.json` | **Not yet** — clause 1 | Scope, attribution and fork/upstream separation are stated on the page ("rank observed merges… fork landings stay separate from upstream acceptance… missing histories can change ranks"), denominators and coverage are documented in the census record (e.g. the 2026-12-30 cycle: 96,917 distinct record IDs, 61 of 64 histories complete, unresolved-marker counts named). But the published board is regenerated hourly by the ingest workflow and is **not pinned in this repository with a content hash and a perturbation checker**; the copy checked into the repository is a dated seed whose coverage entries all read "unavailable / awaiting first hosted crawl" (2026-12-28). A one-off audit pinned a leaderboard SHA-256 on 2026-12-30 (Tau Ceti audit), proving the practice exists ad hoc, not as a standing gate. Fix: backlog L1. |
| Curated credit ledger | `credit/` (`v1.json`, pilots, `credit/world` excluded — see next row) | **Meets with stated caveats** | Shares are conserved (integer shares totalling 1,000 per event, Lean-proved conservation replayed in CI), statuses (pending / disputed / withdrawn) are excluded from standings, review is a separate field with a distinct-reviewer gate that the doc states no pilot record has yet passed, and attribution limits are printed. Caveat: the ledger is a curated sample favouring a small group of projects; it says so. |
| World contributor index | `credit/world.html`, `WORLD.md` | **Not yet** — clause 1 | Denominators and sampling caps are stated per group (up to three 100-row pages, one page per added project), observation times are per-group, one ID counts once across renames, and the rank unit (distinct sampled repositories) is defined with its bias named. But the index is a rolling daily sample verified only against live sources (`world.mjs verify` needs a token and the live API); no pinned snapshot with an offline checker is published. Fix: backlog L2. |
| Contribution graph | `contribution-graph/` | **Meets** | Bounded three-account evidence pilot; typed relations keep authored / reviewed / invoked / merged / proposed-transfer distinct; the assembly joins the reuse pilot by exact Git blob and refuses changed bytes; no composite score is formed; an absent edge is stated to not be evidence of absence. Scope (three accounts) is printed on the board. |
| Source-observed reuse pilot | `reuse/` | **Meets** | Twelve exact source invocations in five MathEconLib draft clients. SHA-256 pins protect the source and [removal report](reuse/removal.json). The [checker](reuse/model.test.mjs) rejects stale, duplicate and incomplete records and tests changed outcomes. The original-module count excludes the named reproduction of an anonymous example. The [Lean gate](../LibLib/Removal.lean) requires an unchanged proof, donor-specific failure, successful control, restoration, audits and replays. No rank points. |
| Contributor profiles (13 measures) | `profiles/` | **Meets with stated caveats** | Each of the thirteen measures has its own denominator ("check the denominator before interpreting a high rank in a small pilot" is printed in the methodology), ranks use one stated unit at a time, fork and primary measures are separate, and a rank-sensitivity view recomputes ranks with the largest project removed. Caveat: GigaLean-derived figures are a point-in-time upstream snapshot and are labelled as such; whole-repository figures can include forks and others' work, also labelled. |
| Registered results (Palomar cross-reference) | `registrations/` | **Meets with stated caveats** | A bounded partial observation with the coverage statement, source revision and release hash pinned in `registrations.json`; the page states a registry record "identifies a formalization at a specific source commit, not worldwide novelty, external peer review, or upstream acceptance", and registrations are never added to contribution totals (clause 5: registration is the claim field; no verification field is implied). Caveat: coverage is three bounded queries, not the full registry — stated in the JSON itself. |
| Scientific frontier board | `frontier/` | **Meets with stated caveats** | Declaration-transition counts carry the heuristic-parser caveats on the board, the accounting identity is Lean-proved and replayed (`LibLib/Frontier.lean`), counts are never summed across projects ("forks, mirrors and vendored results can overlap"), and no contributor ranking uses the feed. Caveat: "proof body" is a source heuristic, not a kernel check — stated on the board. |
| Libraries directory counts | `libraries/` | **Meets with stated caveats** | Counts are listings, grouped case-insensitively per system, with the overlap warning printed ("a total across these units cannot measure distinct libraries or mathematical results"); the 68 tree pins are full commit SHAs and reproduce offline by byte comparison. Not a ranking. |
| Declaration comparison & lineage | `declarations/` | **Meets** | Same-name-different-statement is the organising distinction; the schema *refuses* a formal-equivalence edge type without a verified witness theorem and replay receipt; no ranking or count changes are derived from it. |
| Star-creation history | `star-history/` | **Meets (as a non-leaderboard)** | Explicitly not a ranking and wired to no score; bounded window, per-response SHA-256, the newest incomplete week withheld, negative tests for malformed evidence, and the README states creations do not reconstruct net stock. It stays within the standard only while it is never presented as a board; any future chart must label unit and coverage and preserve unknowns. |
| Badges / recognition evidence | `badges/` | **Meets with stated caveats** | Bounded observation scope is printed in the evidence file; observed association, observed activity and project-issued recognition are kept as separate kinds; no current permission or role is inferred. |
| Contribution impact pilot | `impact/` (added on main while this PR was open) | **Meets with stated caveats** | A sourced observation, explicitly "not a score or exhaustive historical count": three manually source-inspected review-adoption receipts with source pin, author, acknowledgment, review ID and CI as separate fields; deduplication by immutable review ID with conflicting observations rejected; no conversion rate or composite score is computed, and it writes nothing to the rankings. Caveat: a positive-evidence sample of three — stated in its scope field. |
| Erdős problem-status desk | `erdos-status/` (new in this PR) | **Meets** | A pinned snapshot of the erdosproblems.com status corpus with SHA-256, a recomputation script, and a coverage statement that keeps the site's status (an editorial claim field) separate from any verification field. See its README. |
| Lightcone evidence index (separate repository) | `svyable.github.io/lightcone`, `elements/molecules/` | **Not yet** — clause 1 (audit only; the fix belongs to that repository) | Evidence levels are well separated (hosted verified / local verified / public pinned evidence / proposed / planned) and the page states "verification and adoption are separate". But the headline counts render at runtime from a live registry with no content hash visible on the page, so a reader cannot recompute the displayed totals from a pinned snapshot. Recorded here so the gap is explicit, not polished; fix tracked in that repository. |

## Rules for new boards

A new board ships only with: its unit and denominator named, its coverage
statement and as-of date on the board, its snapshot pin and checker (or
an explicit live-refresh label under clause 1), claim and verification
as separate fields, and an entry in this audit table with its verdict.
