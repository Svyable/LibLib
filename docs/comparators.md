# Coverage comparators: how the field counts, and what LibLib takes from it

Compiled 2026-12-31 as the evidence base for the
[leaderboard standard](leaderboard-standard.md). Every comparator fact
below was verified on 2026-12-31 from that source's own site, docs or
API documentation; facts that could not be verified from a primary
source are labelled **unverified** rather than filled in. Vendor and
operator figures are their claims, cited as such.

## The scored matrix

Grades: **strong** / **partial** / **weak** / **none**, judged against
the ten dimensions of the standard (coverage bounds, identifier
discipline, provenance, claim-vs-verification separation, reuse
measurement, denominators, reproducibility, openness, latency, gaming
resistance). "n/a" = the dimension does not apply to what the source
is. Per-source evidence follows the matrix.

| Source | Coverage bounds | Identifiers | Provenance | Claim vs verification | Reuse vs citation | Denominators | Reproducibility | Openness | Latency | Gaming resistance |
|---|---|---|---|---|---|---|---|---|---|---|
| OpenAlex | strong (core ≈300M works vs opt-in ≈118M expansion, stated in the API docs) | strong (own IDs; DOI/ORCID/ROR accepted; merged IDs disclosed) | partial (records fetchable by ID; per-field provenance not exposed) | none (aggregation, no asserted/checked split — not stated in docs) | weak (citation counts only) | strong (the corpus choice *is* the denominator) | strong (free quarterly snapshot, two formats, manifests) | strong (data CC0; paid capacity only) | strong (API nightly) | weak (no anti-gaming policy found in docs — **unverified**) |
| Semantic Scholar / S2AG | partial (>200M papers claimed; FAQ declines to pin a live count; bounds stated qualitatively) | strong (paperId/CorpusId; DOI/arXiv/PubMed keys) | partial (citation contexts where full text exists) | partial (explicit non-endorsement; ML labels flagged as model outputs) | partial (Method-intent + "influential" citations approach use, still citation-derived) | partial (h-index carries a printed do-not-compare warning) | partial (monthly dated dataset releases; live API drifts) | weak (custom licence: non-commercial, attribution + logo, no transfer) | partial (datasets monthly) | weak (no policy found — **unverified**) |
| OpenCitations / COCI | strong (Index 2.56B citations, Meta 147M+ entities, dated dumps; COCI bounded by definition to open DOI-to-DOI) | strong (DOI; OMID per entity; **OCI per individual citation link**) | strong (provenance is its own downloadable PROV-O dataset) | partial (records the assertion and its source; no check of the claim) | weak (citation links; CiTO typing only) | partial (Crossref Participation Reports: % of a member's own records — the exemplar) | strong (dated versioned dumps on Zenodo/Figshare) | strong (CC0) | weak (dump cadence, months) | partial (structural: a citation exists only if deposited) |
| Crossref | partial (coverage = whatever members deposit) | strong (DOI) | strong (the depositing member is named by the model) | partial (explicitly records member assertions; hosts Retraction Watch updates) | weak (`is-referenced-by-count`) | strong (Participation Reports) | weak (live API; no dated public snapshot verified) | strong (metadata effectively unrestricted, no sign-up) | strong (minutes to resolve, ≤24h to REST) | partial (structural, as COCI) |
| Google Scholar | none (no total published on its own help pages) | weak (profile `user=` parameter; identity anchored to institutional email) | weak (counts clickable in the live index; no exportable record, no per-citation ID) | none (author-asserted incl. manual additions; the ∗ estimate flag is the only marker) | none (undifferentiated citations) | weak (All vs Recent only; ∗ = "might not match… a computer estimate") | none (no API, bulk data or licence documented) | weak (free to read; reuse terms **unverified**) | weak (weeks for new papers; 6–9+ months for publisher fixes, per its own help) | none documented (**unverified**; manual additions + fallible author model are the attack surface) |
| zbMATH Open | strong (~5M entries; discipline + peer-review bound stated; complete from 1868) | strong (Zbl number; MSC 2020; DOI/ISSN/ORCID keys) | partial (editorial provenance: named reviewing process) | strong (bibliographic record vs named reviewer's evaluation; errata/retractions retained, never overwritten) | partial (swMATH separates *contributing to* software from *using/citing* it) | n/a (no ranking product verified) | partial (OAI-PMH harvest of a licensed subset; no dated dump verified) | partial (open since 2021; API data CC-BY-SA, subset only) | strong (daily) | strong (editorial gate; no unmoderated write path) |
| Software Heritage | strong (universal ambition bounded by crawler reach; dated dataset figures) | strong (SWHID pins the content itself; ISO/IEC 18670) | strong (origin → visit → snapshot → revision → directory → content, all hash-linked) | strong (makes no correctness claim; presence is an observation anyone can recompute) | partial (no adoption board, but the deduplicated graph makes true reuse *measurable*) | strong (exact deduplicated node counts as of a stated snapshot) | strong (dated graph datasets, CSV/Parquet/Athena) | partial (free API + bulk; archived code keeps its own licences) | strong (continuous; per-origin visit history exposes latency per item) | strong (structural: duplicates deduplicate to one node; inflation adds zero) |
| erdosproblems.com + teorth/erdosproblems dataset | partial (1,221 problems "in the database"; completeness vs all Erdős questions **unverified**) | partial (bare problem numbers; formal links pin commits inside notes) | partial (per-field `last_update` + source notes in the dataset; none on the site) | strong in the dataset (`informal_status` / `formal_status` / combined `status` kept separate) | none (OEIS/FC links are links, not reuse counts) | strong in the dataset (full denominator 1,221 with category counts); the site now shows the denominator only | strong via the dataset repo (Apache-2.0, pinnable at a commit); none via the site | partial (repo Apache-2.0; site data licence **unverified**, scraping explicitly discouraged by the maintainer) | weak (manual, deliberately slow since Oct 2026) | strong (by design: statuses, solved tallies and credit language removed in Oct 2026 to kill scoreboard gaming) |
| isitsolved.com | partial (44 curated problems; ~3,000-problem open index; 5,094 Lean-stated conjectures — three separate lists) | strong (never-renumbered IIS-P/IIS-E IDs; FC pinned at one commit + pinned Lean/Mathlib) | strong (dated, sourced entries; change feed; receipts pin repo + commit) | strong (Yes / Claimed / Disputed; kernel verdict taxonomy ACCEPTED / WRONG_STATEMENT / SORRY / BAD_AXIOMS / …; prints "the Lean statement is proved — whether it is what the mathematicians meant is a separate question") | none (links only) | partial (per-list counts; no uncertainty) | strong (API v1 + change feed + receipts) | strong (text and data CC BY 4.0; keyless reads) | partial (dated entries; hourly polling recommended) | partial (two-node checker agreement for its own pipeline; its own audit found the gap is *externally linked* proofs bypassing that checker — see below) |
| Palomar registry | partial (self-selected submissions; a research-interest floor, no completeness claim) | strong (date-serial ID + version + 40-char commit + SHA-256 digests of statement/proof/report) | strong (workflow provenance preserved in the record) | strong (Comparator kernel-replays the exported proof against the held-apart statement, standard-axiom allowlist; informal fidelity is an LLM judgement and is *labelled* as not guaranteed) | none (badges are display artefacts) | partial (registry-wide totals in API responses; verification binary per version) | strong (versioned JSON per record; published reproduce-entry tool) | strong (data CC0; paginated API, published schema) | n/a (an entry is frozen at registration; new version = re-verification) | strong (separate sandbox, independent kernels, resubmission waiting periods; residual hole: the LLM fidelity judgement) |
| Mathlib stats page | partial (whole library; no methodology stated on the page) | partial (declaration names) | weak (numbers trace only to the page itself) | none (activity ≠ correctness; nothing claimed) | partial (a dependency-graph visualisation is the closest structure) | weak (headline counts, no denominators) | weak (live, **undated** page; no pinned snapshot) | partial (Apache-2.0 repo) | partial (continuous, undated) | **unverified** from its own page |
| OSS Insight | — service shut down 2026-12-04; data survives as a Parquet dump (ODC-BY 1.0) with a disclosed gap (events after 2025-05-24 incomplete) — itself the lesson: an unpinned live service's numbers die with it | partial (GitHub IDs) | partial (published SQL behind charts, per its docs) | none | weak (stars/forks/PRs as attention) | partial | partial (the dump is now the durable artefact) | partial (ODC-BY data, Apache-2.0 code) | frozen at 2026-11-30 | **unverified** from its own docs |
| CHAOSS metrics | n/a (a definitions framework, no data) | strong for definitions (each metric has a stable reference URL) | n/a | n/a | weak (activity proxies) | strong (formulas carry explicit denominators: per week, per PR) | n/a | strong (open definitions) | n/a | **unverified** from its own docs (its only self-caveat: commits are "a proxy… not the only metric") |
| LeanSearch | partial (v2 corpus pinned to Mathlib v4.28.0-rc1; the live site's current pin is **unverified**) | partial (declaration names; LLM-generated descriptions uncertified) | partial | none (discovery layer; verifies nothing) | weak | none published | partial (JSONL corpus downloadable) | partial (documented API) | **unverified** | n/a |
| Loogle | strong for its scope (footer prints its own revision and the exact Mathlib revision served) | strong (fully-qualified declaration names + serving commit) | strong (a hit traces to name + module in a named revision) | none (discovery layer) | partial (search-by-constant is effectively a reuse query — statement mentions, not proof-term dependencies) | none published | strong (fully reproducible locally at a pin) | strong (Apache-2.0; JSON endpoint, format stability not guaranteed) | strong (≤6h behind Mathlib master) | n/a |
| GitHub baseline (contributors graph etc.) | partial (default branch only; top-100 cap; some graphs capped at <10,000 commits) | partial (commit SHA + email-linked account) | partial (counts trace to commits; no per-commit audit in the graph) | none (a commit count is an activity claim) | weak (fork/dependent graphs show copying; **a fork inherits upstream history wholesale**, inflating apparent contribution) | none | weak (CSV/PNG per graph; no stable bulk snapshot) | partial | partial (~24h after history rewrites) | weak (merge/empty-commit exclusion is the only documented filter; bot exclusion is **not documented** — **unverified**) |

## Where LibLib stands against this field

**LibLib leads** on the combination nobody else assembles: per-record
reproducible evidence (hash-pinned receipts, rerunnable checkers, a
snapshot gate that fails on a perturbed number — see the
[FraudLib snapshot layer](https://github.com/Svyable/FraudLib) pattern
LibLib's desks now follow), the exact reuse taxonomy (source invocation
counted from pinned source text, with credited-but-not-invoking cases
explicitly excluded — no comparator above distinguishes citation from
invocation at all; S2's Method-intent and zbMATH's swMATH split are the
nearest approaches and both stop at classification), and claim-vs-
verification as separate fields (Palomar and isitsolved do this for
proof registration; LibLib does it for contribution and reuse records).

**LibLib trails** on: scale and latency (OpenAlex's ~300M-work core
updates nightly; LibLib's tracked sample is 265 repositories, refreshed
hourly, with two histories carrying large unresolved-marker counts);
machine access (Palomar and isitsolved publish versioned APIs with
stable per-record URLs and change feeds; LibLib publishes static JSON
files without a versioned record API); snapshot discipline for its own
headline board (OpenAlex and OpenCitations ship dated dumps with
manifests as a matter of routine; LibLib's merged-PR leaderboard is
regenerated live and unpinned — audit clause 1, backlog L1); and
statement-equivalence recording (isitsolved's own audit, below, shows
the field's shared hole — LibLib's declaration schema already *refuses*
unwitnessed equivalence edges, which is the right instinct, but does
not yet record the positive equivalence states).

**The equivalence gap, verified.** isitsolved's journal published an
audit (iis:2612.02094, 2026-12-30, desk task `erdos-lean-review`) of
seven Lean proofs linked from Erdős entries: the entries are marked
solved with a `formal_proof` annotation, but the linked files prove the
authors' own restatements — in three cases the pinned Formal
Conjectures declaration body is itself `:= by sorry` — and the
equivalence "FC statement ↔ repo statement" is left trusted rather
than machine-checked. The audit is static (the reviewer could not
compile the closures), and it is not a claim that any proof is wrong.
It is, however, the cleanest documented demonstration that
*linking* a proof is not *verifying the pinned statement* — the exact
conflation LibLib's labels exist to prevent, and the reason the Erdős
desk in this PR keeps `formal_status` as a reported claim field.

## Adopt / reject decisions

**Adopted in this PR**
- *Pin a comparator's open data as a source desk* (OpenAlex /
  OpenCitations dated-snapshot discipline, applied at LibLib scale):
  the [Erdős status desk](erdos-status/) pins the teorth/erdosproblems
  dataset at a commit with SHA-256, a recomputation checker, and a
  coverage statement that preserves the informal/formal/combined
  status triple and labels every status a reported claim.
- *CHAOSS-style published definitions:* the
  [leaderboard standard](leaderboard-standard.md) states each board's
  unit, denominator and tie rule in one durable place with a stable
  URL, instead of leaving them scattered across per-board READMEs.
- *Palomar's "what we do not certify" list, generalised:* every audit
  verdict in the standard names the specific unmet clause rather than
  a vibe; boards that cannot meet a clause are marked, not polished.

**Adopted as backlog (below)**
- Statement-equivalence as a first-class recorded field (isitsolved
  audit's own recommendation: bridge lemma / byte-identical
  redeclaration / human-asserted / none, plus a sorry-bodied-declaration
  flag).
- Versioned per-record URLs and a change feed for LibLib's JSON
  (Palomar / isitsolved pattern), and a CC0 statement for LibLib-
  generated data (OpenAlex / Crossref-POSI pattern).
- Crossref Participation-Report denominators for LibLib's own
  contributors: completeness published as "% of this account's
  observed records carrying element X", before any ranking.
- Bloom's anti-scoreboard option as a designed mode: if a LibLib
  metric becomes a target, hide the tally and keep the data.

**Rejected, with reasons**
- *Google Scholar-style headline metrics* (a single citation/h-index
  number per person): no denominator, no provenance, no recompute
  path — fails clauses 1, 2 and 5 by construction.
- *S2's licence terms as a model:* non-commercial + attribution + logo
  requirements on the data itself; LibLib's generated data should be
  CC0 with only capacity/freshness ever gated (the OpenAlex split).
- *OSS Insight-style live-only analytics:* the service shut down on
  2026-12-04 and its numbers survive only as a dump; LibLib boards
  must be reproducible from pins in this repository, not from a
  running service.
- *GitHub contributor-graph numbers as contribution evidence:* default-
  branch-only, top-100-capped, fork-history-inheriting counts are
  discovery leads at most; LibLib's own receipts remain the record.

## Backlog — costed, with gates

| # | Item | Why | Cost | Gate |
|---|---|---|---|---|
| L1 | Pin the merged-PR leaderboard: the ingest workflow emits a dated snapshot + SHA-256 + a `count`-style checker, and the homepage board renders only from the latest pin | Closes audit clause 1 for the headline board; today the board is live-regenerated and the in-repo copy is a stale seed | One workflow change + one checker script; the Tau audit's one-off SHA pin is the prototype | Owner approval for a `pages.yml` / ingest change (touches the production collector) |
| L2 | World contributor index: publish each daily snapshot as a dated, hashed file with an offline verify mode | Clause 1 for the world board; current verify needs a live token | Small: `world.mjs` already assembles the snapshot; add hash + offline check | None beyond review; do after L1 proves the pattern |
| L3 | Record statement-equivalence states in the declarations schema (bridge-lemma / byte-identical / human-asserted / none + sorry-body flag) | The verified equivalence gap is the field's largest fidelity hole; LibLib's schema already refuses unwitnessed equivalence — this adds the positive states | Schema v2 for `declarations/` + backfill for the four lineage families only | Schema change needs a migration note; no external gate |
| L4 | Erdős desk re-pin cadence + diff (new pin per retrieval, statuses quoted by field name) | The dataset updates; LibLib's Erdős lanes consume it | One scripted re-pin per month, human-reviewed diff | Do not automate past the review step; a status change is a claim change, not a verification |
| L5 | Versioned record URLs + change feed for LibLib JSON exports; CC0 statement for generated data | Machine consumers currently scrape static files; Palomar/isitsolved show the durable pattern | Medium: URL scheme + feed generator + licence note | Owner decision on the URL scheme (it becomes a public commitment) |
| L6 | OpenAlex/OpenCitations cross-reference desk for LibLib nodes that carry DOIs | Adds citation context *labelled as citation context* for the minority of graph nodes with DOIs | One desk in the FraudLib #96 / Erdős-desk pattern | Only where a DOI exists in the record; never infer one |
| L7 | Lightcone evidence index: render counts from a pinned registry snapshot with the hash on the page | Audit clause 1 for the lightcone board | That repository's change; recorded here so the gap is explicit | Lightcone owner's lane; not this repo's PR |
| L8 | Participation-Report-style completeness panel for the tracked sample (per-library % of records carrying each evidence element) | Denominators before rankings, Crossref's exemplar | One generated panel from existing receipts | After L1, so the panel itself is pinned |
