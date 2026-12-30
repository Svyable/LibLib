# Universal contribution ledger — illustrative pilot (v1)

The [contribution explorer](https://svyable.github.io/LibLib/contributions/) is an additive prototype for recognizing contributions to human knowledge beyond code, formal mathematics or GitHub. The directory, version catalog, proof registrations, observed merge counts and existing leaderboards are **unchanged**. This first ledger contains only synthetic examples. It cannot accept live or private records, fetch from social platforms, authenticate an account or source, or calculate a quality rank.

## Data unit and schema

See [the structural JSON Schema](schema.json), [the immutable illustrative snapshot](illustrative-001.json), and [the relational validator / projection](model.mjs). A source record has an exact tuple (namespace, source-record ID, version), a digest, a locator, an observation UTC timestamp and a typed assertion. A digest and locator identify the fixture input; they do not authenticate an actual document. In this prototype all locators use reserved `example.invalid`; they are displayed as non-clickable text.

A **canonical contribution** has a stable ledger ID and one declared primary source-record identity. The source-record ID must denote the specific contribution unit (e.g. a documented discovery/claim, not necessarily an entire publication). A pinned version of the exact same record remains the same contribution. A distinct crosspost needs an explicit, source-bound equivalence assertion. The validator rejects multiple canonical contributions claiming the same exact source record, conflicting exact-version aliases, and an unsupported crosspost equivalence. It never guesses duplicate equivalence across distinct identifiers. Distinct contributions in a single paper may carry separate source-local assertion IDs. Unknown or missing primary provenance has no representation and cannot earn supported role credit.

### Independent axes, not points

| Lane | Values / meaning |
|---|---|
| Contribution kind | Discovery, reproduction, tool, formal proof, correction, exoneration, reuse, explanation, data curation |
| Provenance | Pinned representation, missing, unknown |
| Verification lanes | Source-documented, source review, reproduction, kernel replay, field validation; several may coexist. No method outranks another intrinsically. |
| Role credit | Originator, reproducer, tool builder, formalizer, corrector, exonerator, reuser, reviewer, explainer, curator. Only supported credit binds an exact evidence assertion to the work, account and role. |
| Independence | Supported independent check, self-check, unknown. Distinct accounts alone do not establish independence. |
| Resolution | Unknown, unresolved, supported, corrected, withdrawn, cleared; non-unknown resolved labels require their own source assertion. A resolution is not stronger proof provenance. |

The independent-check projection requires source-supported verification and an affirmed independence assertion against a target with at least one supported participant. If the checking account is in any verified identity group credited on that target, the check is classified as self rather than independent. A reviewer/reproducer can also earn role credit for their own distinct review or reproduction contribution, rather than treating a check on someone else's work as automatically independent. Unverified or missing evidence is never promoted. In future real ingestion, such evidence would require human/source validation.

### Account identity, deduplication and history

A contributor account is an exact namespace-specific key, not a name. An identity link requires separately recorded voluntary support from both accounts and source-bound verification. Pending links are not joined; a display name is only for presentation. The original credit assertions retain their exact account keys, source observation IDs, versions and digests. Each projected supported credit counts once for the canonical contribution × verified identity group × distinct role, while all underlying evidence references remain attached.

The projection is **snapshot-bound**, identified by the immutable snapshot ID and observation timestamp. A future verified or revoked identity link changes only a new reviewed snapshot's projection. It must never rewrite the earlier snapshot or erase source-local credit events. This MVP has one illustrative snapshot; a production append-only release and revocation mechanism remains a separate required step. Test controls inspect an alternate snapshot with a changed link and verify that the original is unchanged.

### Downstream reach

Supported reuse links must bind both pinned canonical contribution IDs. Duplicate paths, edges, crossposts and cycles cannot increase the unique downstream count. A contribution does not count itself as downstream. Unknown reuse links are not counted. Reachability is a graph unit, not a reward multiplier or impact score. No weighted or composite ranking is implemented.

## Reproduce and review

```sh
node --test scripts/universal-contributions.test.mjs
python3 -m http.server 4173 --directory docs
# In another terminal, with Playwright/Chromium available:
node docs/tests/contributions-browser.mjs
```

The structural schema describes record shape; the pure JS model also checks relationships, exact evidence bindings and synthetic-only scope. It does not authenticate source content and is not a Lean proof. Production ingestion, persistent verified consent/identity handling, source-specific evidence adapters, disputed assertions, correction/revocation history and external adoption are deliberately outstanding. No real contribution credit is asserted by this demonstration.
