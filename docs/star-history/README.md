# Bounded aggregate star-creation history

Official GitHub REST documentation: [Get repository star history](https://docs.github.com/en/rest/activity/starring?apiVersion=2026-03-10#get-repository-star-history). API version 2026-03-10, standard public access without credentials. The endpoint returns newest-first weekly records with seven Sunday-first daily creation buckets and a weekly total. Week/day boundaries are not guaranteed UTC, so chart labels derive from the raw provider week token and are not precise UTC timestamps. A star-creation distribution does **not** reconstruct previous net stargazer stock: removal and retention semantics are not established by this endpoint. It supplies no fork or follower history.

## Exact pilot

`history.json` stores 15 successful exact compact JSON payloads, 294 returned weekly records, and source metadata from a single bounded observation 2026-12-29 04:52:28–04:53:10 UTC. Each source page records its request URL, returned API version, HTTP Date/Link headers, retrieval time, canonical numeric repository identity verified in the earlier exact public REST seed, and response SHA-256. Every raw response byte digest matches the preserved weekly object serialization. This is a mutable API observation, not an immutable Git source lock or proof of global completeness.

The newest returned week is intentionally withheld from all plots; its zeros may describe future days. The remaining 284 weekly records expose 1,988 daily buckets. The adapter sums each returned closed bucket chronologically, starting at the first observed bucket without an invented earlier baseline. If no closed week exists it returns no series and a null total.

| Repository | Pages | Closed weeks | Reported creations within closed observed window | Coverage |
|---|---:|---:|---:|---|
| Lean | 2 | 59 | 4658 | bounded |
| Mathlib | 2 | 59 | 2465 | bounded |
| Physlib | 2 | 59 | 631 | bounded |
| Formal Conjectures | 2 | 59 | 943 | bounded |
| MathEconLib | 2 | 45 | 75 | API pagination exhausted |
| FormalChem | 1 | 3 | 3 | API pagination exhausted |
| AgriLib | 1 | 0 | unknown (no closed week) | API pagination exhausted |
| EnergyLib | 1 | 0 | unknown (no closed week) | API pagination exhausted |
| WaveLib | 1 | 0 | unknown (no closed week) | API pagination exhausted |
| LibLib | 1 | 0 | unknown (no closed week) | API pagination exhausted |

Four bounded large repositories cover provider week labels November 9, 2025 to December 26, 2026 (last daily bucket); MathEconLib returned closed weeks from February 15 to December 26, 2026, and FormalChem from December 6 to December 26, 2026. Exhausted pagination means the API supplied no next link at that moment; it **does not** certify every past creation/deletion event or lifetime history. The older creation-week boundary may be partial; these remain provider-reported buckets.

## Verification

`node --test scripts/star-history.test.mjs` verifies the exact identity-seed digest, 15 response hashes, 294 weekly sums/ordering/pagination links, closed-week exclusion, bounded coverage, and negative tests for malformed or conflicting evidence. The collector is replayed offline against the preserved pages, with no network requests.

To repeat an explicit bounded read to a new file (not an automatic job):
```sh
node scripts/collect-star-history.mjs docs/social/observations/2026-12-29.json star-history-new.json
```
Maximum 10 independently checked public tracked identities, two pages of 30 weeks each, three workers, no retries, stop when rate reserve reaches 10. The collector refuses to overwrite an existing output, and never fetches individual stargazer identities.

The current attention observatory continues to store actual daily point-in-time stars/forks and account follower/following counts. This historical **creation** feed is an independent layer, with no score/ranking changes. It is prepared as a standalone pilot, not wired into an automatically refreshed workflow or production chart. Future charts can use `historyFor(project)` to retrieve chronological raw bucket counts plus cumulative reported creations within the bounded window; the visual must label the unit and coverage, preserve missing/no closed history, and not pad unknown dates.
