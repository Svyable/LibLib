# Universal lookup: bounded source overlay

- Bare query: `/lookup/?Svyable`.
- Named query: `/lookup/?q=exists_bottomMass_cutoff`.
- Existing profile, finder and declaration routes remain authoritative for their own indexes. This page does not make a live external API call, alter scores, or claim exhaustive discovery.
- `pending.json` is a manually inspected snapshot of selected added declaration headers from public pull-request diffs and exact source blobs. It includes historical and later private-helper headers from fork PR #367; this is source evidence, not an exported declaration name, independent kernel replay, or proof that the current collision persists. Numeric repository and contributor IDs, exact head, blob and source range carry the provenance. Source-local same-file comparisons do not prove whole-corpus absence.
- No private or unindexed work is inferred. No network ingestion or cron is included. Future refresh must retain observed prior heads, use repository-qualified PR IDs, preserve capture timestamps, fail closed on conflicting receipts and keep current-state verification distinct from source history.

Run `node --test scripts/lookup.test.mjs` from the repository root. For browser QA with Playwright, serve `docs` on port 4178 and run `node docs/tests/lookup.mjs`; it tests 320/390/1280 widths.

The lookup application code is 0BSD. Declaration header excerpts retain MathEconLib’s Apache-2.0 license, source-file copyright and listed authors (see `LICENSE-APACHE.txt`, copied from upstream exact main commit `9c7e56b7468dcde6736b49f83b382cf6d8b6bf5e`, license blob `8dada3edaf50dbc082c9a125058f25def75e625a`). PR authors are separate observed GitHub identities, not inferred declaration authors.

## Identity lookup

The existing generated `profiles/index.json` v3 directory is projected only onto numeric account IDs, canonical GitHub handles and its already validated GigaLean links. Details are lazy; the lookup reads one static index on demand, with no provider API calls. Both `?Sven%20Hardy%20Benson` and `?q=Sven%20Hardy%20Benson`, `?Sven%20Benson`, `?@Svyable` and `?129682319` resolve through public identity records. Name aliases are separately explicit, user-confirmed and source-linked in `profiles/name-aliases.json`, and cross-checked against the current indexed ID and login. Exact ambiguous results show choices. Unavailable/inconsistent directories or alias registries resolve no identity; an unknown result is not global absence. A GigaLean-only handle remains unlinked. No fuzzy identity inference or new ranks.

Resolved numeric PR authors and source-file listed-author text matches are displayed separately. A name in a source file is not inferred declaration authorship or ownership of an account. The exact declaration-name collision/history path remains independent.
