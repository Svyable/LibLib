# Lean Search

[Open Lean Search](https://svyable.github.io/LibLib/search/) or press `/` on the [LibLib homepage](https://svyable.github.io/LibLib/). Start typing a project and use the arrow keys and Enter to open a suggestion. Escape dismisses suggestions or clears the Lean Search query. The URL carries the search, selected project, filters and page. Stars are stored in this browser only. A link to the Saved filter uses the recipient's own selection.

For a project's full file inventory or the people behind its merged PRs, choose **Files & contributors**. The [Library finder](../finder/) has its own inventory, with additional GitHub observations and a default order by PR authors. The two views may use different dates. Search by repository name to follow a project between them.

## Try a real search

| Question | Where to start |
| --- | --- |
| Where does Mathlib handle Hahn–Banach? | [Two module paths](https://svyable.github.io/LibLib/search/?tab=modules&repo=leanprover-community%2Fmathlib4&q=HahnBanach) |
| What is the Physlib Euler–Lagrange theorem called? | [Jump to the declaration](https://svyable.github.io/LibLib/search/?tab=declarations&repo=leanprover-community%2Fphyslib&q=euler_lagrange_varGradient) |
| Where is MEL's affiliation identity? | [MathEconLib, line 86](https://svyable.github.io/LibLib/search/?tab=declarations&repo=matheconlib%2Fmatheconlib&q=mul_sup_inf_eq) |
| Which Tau Ceti paths match LatticeTopology? | [Browse the four matches](https://svyable.github.io/LibLib/search/?tab=modules&repo=TauCetiProject%2FTauCeti&q=LatticeTopology) |
| Which pin differs between Mathlib and Tau Ceti? | [Compare the two sampled Lake manifests](https://svyable.github.io/LibLib/locks/?a=leanprover-community%2Fmathlib4&b=TauCetiProject%2FTauCeti#compare) |
| Which version of a result was registered? | [Search the Palomar catalog](https://svyable.github.io/LibLib/search/?tab=palomar&q=Erdos+460) |

## Why this order?

Balanced search prioritizes exact project names, aliases and owner/repository names, then prefixes, then other matches. Within each group, the editorial shortcuts are Mathlib, Physlib, MathEconLib (MEL), Tau Ceti, Formal Conjectures, FormalChem and Lean 4. The same [list and scoring function](order.mjs) drive the Lock Atlas pickers. Palomar has its own result search.

Within each group we sort by the sum of three bounded signals, breaking ties by owner and repository.

| Signal | Calculation | Maximum |
| --- | --- | ---: |
| Lean files | `log₂(1 + min(files, 4095))` | 12 |
| Topic breadth | Sum `min(files in topic, 16) / 16` across automatic labels, capped at 12 | 12 |
| Observed use | `2 log₂(1 + min(roots, 31))` | 10 |

Each of the 102 sampled root manifests counts at most once per GitHub repository, including inherited dependencies. Zero means no use observed in that sample. Missing file inventories sort last within a group. File counts can include generated code and vendored copies. Topic labels are noisy. Multiple repositories can contain the same work.

A single file contributes the same regardless of line count. Even 131,665 files under one label in the Langlands-lib snapshot yield 12 points for volume and one for breadth. Mathlib reaches 34 across all three signals. These choices are navigation heuristics. They leave the PR rankings unchanged and carry no judgment of mathematical significance. Choose **Most Lean files**, **Most manifest users** or **Owner / name** to bypass featured placement and the blended order.

## What is indexed?

- **Projects** joins the 7,440 Lean 4 entries in the December 30 GigaLean manifest with the latest [tracked registry](../registry.json). Matching repository names count once, ignoring case. See [columns and source pins](catalog.json). Records with nonstandard revisions link to the repository without inferring a commit. Truncation and cached-source warnings appear on the project panel.
- **Modules** searches 265,649 distinct repository/path pairs from 18 selected projects on December 30. The displayed module name comes from the path. Examples and tests can occur, and a path alone does not guarantee importability.
- **Declarations** searches 4,367,585 distinct project, source revision, name, kind, file and line tuples from all 31 repository pins in the December 8 [historical declaration snapshot](declarations.json), matching the provider's 4,367,585 reported parsed source rows. The previous 30 non-law compressed projections and receipts remain byte-identical; the additional law project contributes 3,677,434 locations in 148 verified ordered partitions. Its [complete independent external-sort receipt](../recon/lean-law-disk-45-independent.json) reconciles every input and output tuple. These locations include definitions, abbreviations and axioms, not independently verified proofs. Declaration links use the declaration source commit, which can differ from the module source commit. This is complete coverage of the pinned historical manifest, not the provider's current live index or all Lean declarations. Name and path search does not perform type unification.
- **Palomar** searches the latest active version of every ID in the last complete public registry traversal. The published catalog is generated from the official CC0 [public API](https://data.palomar-registry.org/api/v1/results) and cursor chain, not scraped web pages. A single consistent revision and release, unique stable IDs, the terminal null cursor, and the exact provider-reported result count are required before publication. The UI reports fetched and attempted times, and preserves the prior complete snapshot as stale if the latest check fails. If none is available, the historical 34-ID sample is labeled explicitly. Exact version links remain distinct from authorship and independent proof verification. Search uses bounded listing summaries (title, listed author names, source repository, theorem names and subjects); provider-abbreviated fields may be incomplete. Use the [full registry](https://palomar-registry.org/) for wider searches and historical versions. [Discovered via Palomar](https://svyable.github.io/LibLib/search/?only=palomar) remains the separate GigaLean discovery label; no ranking changes.

The [tracked filter](https://svyable.github.io/LibLib/search/?only=tracked) shows projects selected for PR history collection. The project panel links both the GigaLean inventory revision and the LibLib registry revision, combining them when they match.

[Registry source samples](https://svyable.github.io/LibLib/search/?only=sampled) searches one recorded Lean path per sampled project, including [Metatheory’s confluence file](https://svyable.github.io/LibLib/search/?only=sampled&repo=Arthur742Ramos%2FMetatheory). GitHub and raw file links both use the recorded registry commit. Inventory and registry toolchains are labeled separately when present. Where LibLib also counted the tree, it excludes `lakefile.lean` and common dependency, cache and build directories. Other samples provide a path without implying a count. A source sample alone cannot establish build success or proof validity.

Project search works without downloading any module or declaration shards. A browser worker loads the selected shards on demand, decompresses each gzip payload and checks its uncompressed SHA-256 digest and record count. A failed shard fails that search. Use HTTPS or localhost for the Web Crypto API.

## Reproduce

Run from the LibLib root with Node 22 or later. For the first block no network access is required.

```sh
node scripts/lean-search-breadth.mjs --check
node scripts/lean-search-quick.mjs
node scripts/lean-search-build.mjs --check
node scripts/lean-search-declarations.mjs --check
node --test scripts/lean-search.test.mjs
```

For a source replay set `GIGA` to a clean Git checkout of [GigaLean at f93da79](https://github.com/ricfulop/mit-cba-gigalean/tree/f93da79ad0e0a372f30e41940da80744e41315c9). The project inventory, path shards and declaration shards must be present. The small picker reconciles the union of tracked repositories and the [lock discovery sample](../locks/discovery.json) against the larger inventory. A promoted repository keeps one card. The [picker data](breadth.json) distinguishes missing observations from known counts.

```sh
node scripts/lean-search-breadth.mjs "$GIGA" > /tmp/liblib-breadth.json
diff -u docs/search/breadth.json /tmp/liblib-breadth.json
node scripts/lean-search-build.mjs --replay "$GIGA"
node scripts/lean-search-declarations.mjs "$GIGA"
```

The declaration replay can instead fetch only the selected public metadata
shards, with bounded responses and exact Git blob checks (no donor checkout
or execution). Append-only extension preserves existing compressed blobs
and their receipts when their uncompressed projections still match.

```sh
node scripts/lean-search-declarations.mjs --fetch "$GIGA"
node scripts/lean-search-declarations.mjs "$GIGA"
node scripts/lean-search-declarations.mjs --extend "$GIGA"
node scripts/lean-search-declarations.mjs --check
```

A refresh is deliberate. Update the reviewed upstream pins and sample, regenerate breadth and both projections with the matching scripts, run `node scripts/lean-search-quick.mjs --write`, and review changed coverage and examples. For browser tests serve `docs` at `http://127.0.0.1:4173/` and run `node docs/tests/lean-search.mjs` and `node docs/tests/locks.mjs` with Playwright Chromium installed.

Index data © 2026 MIT CBA / Ric Fulop, [MIT license](../recon/gigalean-cohort-LICENSE.md). The projections contain metadata and locations. Linked source files keep their upstream licenses.

### Palomar refresh

The existing Pages refresh writes `registrations/catalog.json` into the deployment artifact; the historical `registrations.json` provenance pilot is unchanged. The public protocol is [llms.txt](https://palomar-registry.org/llms.txt) and data is [CC0](https://data.palomar-registry.org/LICENSE). No credentials, submissions, author-account mapping or private records are used. Each refresh checks the release head, reuses a digest-validated complete snapshot only when the release and first page match, otherwise follows at most 400 cursor pages (10,000 current IDs), with a seven-minute budget and 12 MiB compact output cap. No partial traversal replaces the last complete snapshot. Provider counts larger than the configured budget are an explicit incomplete refresh; raising the cap requires review. The current ID count is not all historical versions, and the reported source-project count is not an inferred unique GitHub user count.

Reproduce a fresh source retrieval with `node scripts/palomar-catalog.mjs /tmp/palomar-catalog.json --require` (delete any prior output first), then inspect its exact release, digest, counts and omitted source summaries. Run `node --test scripts/palomar-catalog.test.mjs` for offline controls.

## Bounded declaration search

The browser now caches at most 250,000 parsed rows and 32 MiB of decoded payloads. A single shard must meet both budgets. Queries scan one project at a time and show progress; a later query cancels outstanding work. Ordinary early pages retain at most 512 hits per match tier, while deep pages first count each tier and then materialize only selected page windows from intersecting projects. Matching and ordering are unchanged. This bounds retained result objects by the page size for deep pages; JavaScript object overhead is not measured by gzip bytes.

The additional legal project is `lexifina/lean-us-law` at `9f8e368526c7a6db4af7a6f9f699249053ca071f`, 45 source shards (40,552,161 compressed bytes) and 3,677,434 exact distinct provider locations. Its 148 public gzip partitions are bound to the [offline producer receipt](../recon/lean-law-disk-45.json) and the independent external-sort replay. One project is counted once, not once per partition. The [historical offline prototype record](../recon/lean-law-disk-45.md) documents source reproduction and previous unoptimized worker measurements.

Empty and kind-only legal queries use exact verified per-partition counts and materialize only the requested page. Nonempty queries lazily fetch an integrity-checked deterministic normalized trigram Bloom synopsis, bound to the exact raw partition hashes. A partition may be skipped only when a required term has an absent trigram; hash collisions produce extra candidate scans, not false negatives. Short terms and missing, malformed or unindexable synopsis data fall back to exact verified scans. The original substring/date/source order and ranking tiers are unchanged. A missing selected data part is an explicit index error, not zero results. Metadata counts bind the pinned projection; a query need not fetch every unrelated data part at runtime.

Reproduce the existing 30 non-law source projections with the prior generator commands above; `node scripts/lean-search-declarations.mjs --check` additionally verifies all legal partition byte/raw/count receipts and regenerates the synopsis exactly. `node scripts/lean-search-law-production.mjs --check` is the standalone legal asset verification. To reproduce the complete underlying legal source projection from scratch, follow the offline receipt's bounded fetch and disk-backed independent sort instructions. Do not silently refresh the historical denominator to a newer live provider release.

Local optimized worker controls compared exact independent full-corpus query results, including global first and last pages, short/Unicode/path/combined/absent queries, source and partition seams, missing data, bad synopsis fallback and cancellation. Actual network/mobile latency requires the separate browser gate. Broader provider/current-source freshness needs separate dated denominators; native elaborated Lean names and source header locations remain distinct evidence classes.

Measured local Node worker controls (file-backed response bytes, not browser
network timings): cold legal first page 159,605 bytes / 248 ms; cold exact
first-name query 984,285 bytes including synopsis / 268 ms; legal last page
15,484 bytes / 184 ms; warm kind-only query no new reads / 307 ms. A short
one-character fallback scanned 146 legal theorem-bearing parts, 21,778,187
bytes / 3,992 ms. Global first page preserved all 4,367,585 hits with 30
original payloads (6,846,471 bytes / 1,145 ms), and the last page read one
additional legal partition. These are one observed replay, not guarantees.
An independent streaming comparator checked all 178 data parts, 1,036
term-partition candidates and 1,028 safe rejections with zero false negatives.

## Native source-header supplement

Separate from the historical 31-project GigaLean manifest, the local search
also includes a bounded native-source cohort. The [immutable source pins](../recon/lean-native-source-pins.json)
record each exact commit, full recursive Git tree and selected source-file
blob. The library root and root umbrella only are selected; tests, evidence,
documentation, bridge directories and other revisions are excluded. Every
selected file and the five repository licenses was fetched and validated
against its Git blob; no donor program was executed.

| Repository | Pinned revision | Selected Lean files | Lexical header locations |
| --- | --- | ---: | ---: |
| EnergyLib | 89833cd3 | 65 | 775 |
| WaveLib | 1fe2a5ae | 51 | 709 |
| AgriLib | 6d48bbd3 | 50 | 521 |
| CancerLib | 870df142 | 10 | 206 |
| FraudLib | 0c807c3f | 16 | 290 |
| **Native supplement** | | **192** | **2,501** |

The surface names are conservative lexical header observations, not elaborated
Lean names or kernel proof receipts. They may include private names, repeated
names and definitions; generated declarations, unnamed instances and headers
outside the selected syntax can be absent. A new main revision is not covered
until independently pinned and replayed (for example AgriLib's later
cbd96013 is outside this snapshot). Native supplement licenses are linked by
exact blob in the receipt. No author contribution or leaderboard is inferred.

The first native cohort yielded 4,370,086 indexed locations across 36 disjoint
repository pins, of which 4,367,585 locations across 31 belong to the unchanged
historical provider denominator. The five new gzip payloads total 24,945 bytes.
Native source-header rows have their own badge and source links; they cannot
replace or double-count a historical provider project. Missing or malformed
native metadata does not remove the historical result set or silently claim
complete native coverage.

Reproduce from exact source blobs (public pinned source files only):

```sh
node scripts/lean-search-native.mjs --fetch /tmp/native-sources
node scripts/lean-search-native.mjs /tmp/native-sources
node scripts/lean-search-native.mjs --check
python3 -B scripts/verify-native-source-lines.py /tmp/native-sources
node --test scripts/lean-search-native.test.mjs
```

The native source parser is separate from the provider generator; do not
change the historical provider counts or revision when adding native sources.
A future elaborated declaration catalog, e.g. FormalChem's versioned type
index, requires a separate evidence class and native export validation.

### Second native cohort: independent research sources

The [second immutable source-pin set](../recon/lean-native-source-pins-2.json)
is additive; the first five source pins and generated payloads remain
byte-identical.

| Repository | Exact source revision | Selected Lean paths | Distinct source blobs | Lexical header locations | Distinct blob/line/name/kind keys |
| --- | --- | ---: | ---: | ---: | ---: |
| [Graph-Pebbling](https://github.com/Appozai/Graph-Pebbling/tree/834ba555884a4e38f516cab622b033887e21a4c6) | 834ba555 | 2,098 | 1,188 | 33,489 | 19,899 |
| [FormalChem](https://github.com/FormalChem/FormalChem/tree/0f47d9e3f78fde66016814cc2162f1d185449d44) | 0f47d9e3 | 309 | 309 | 12,119 | 12,119 |

Graph-Pebbling selects all Lean paths under its core and results roots.
Its 910 repeated source-path locations account for 13,590 repeated
blob/line/name/kind header locations. The search retains exact source
path links to these occurrences; neither the file nor header counts are
independent proofs. The code is Apache-2.0, and the linked manuscript
material is CC BY 4.0; no source or manuscripts are copied into LibLib.
FormalChem selects its production library root and umbrella only,
excluding examples, test and tooling paths. Its lexical headers are
distinct from the upstream elaborated native type catalog and from proof
verification receipts. The Apache-2.0 source license is pinned in the
intake record.

The native supplement now has 48,109 lexical locations across seven
repositories and 2,599 selected Lean files. Combined search contains
4,415,694 indexed locations across 38 distinct repository pins,
including the unchanged historical GigaLean 31-project, 4,367,585-location
provider denominator. Two added gzip assets total 409,107 bytes.
These are location counts, not theorem or contribution counts.

For source replay of large cohorts, obtain detached sparse Git checkouts
of only the exact selected public Lean roots and LICENSE at each pinned
revision, in the source directory under the matching root names.
No Lean build or donor program is needed. The generator's
`--extend SOURCE` mode preserves existing payload bytes and receipt
entries; it validates the old source projection before adding new ones.
The independent streaming Python verifier reads and hashes every
selected source, checks each source-line/name/kind location, and when
a Git checkout is available checks the complete selected tree against
the commit and tree pins with lazy network fetching disabled.

```sh
node scripts/lean-search-native.mjs --extend /path/to/pinned-sources
node scripts/lean-search-native.mjs /path/to/pinned-sources
python3 -B scripts/verify-native-source-lines.py /path/to/pinned-sources
node scripts/lean-search-native.mjs --check
```
