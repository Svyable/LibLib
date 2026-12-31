# Software Heritage source-provenance pilot

Software Heritage preserves software artifacts; it is not a proof checker, author
registry, license clearance service, or downstream adoption ledger. This optional
adapter does not change LibLib's scores, profile identities, existing lineage
facts, UI, workflows, or source catalog.

## Evidence contract

`software-heritage.mjs` consumes existing immutable GitHub Lean source pins
(`repo, revision, path, blob`), the same four fields used by the declaration
lineage nodes. It returns a single provenance observation rather than a second
global index. The five intrinsic SWHID version-1 types are `cnt` (file content),
`dir` (directory), `rev` (revision), `rel` (release), and `snp` (snapshot).
For Git, version-1 revision and content hashes are Git compatible. Their expected
SWHIDs can be constructed before querying, but cannot prove archive existence.

The exact-match label requires both the non-synthetic Git revision's matching
identifier and the revision/path endpoint's visible file record matching the
expected Git blob and content SWHID. An origin visit separately establishes an
observed snapshot. Only an exact named snapshot ref to that revision, or an
explicit release-to-revision link, asserts the snapshot relationship. Merely
finding a revision globally and a snapshot for an origin does not establish
that the revision occurred at that origin. In particular, the Mathlib sample
does not assert the latter relationship.

`archiveEvidenceFor(node, manifest)` joins by all four immutable source fields.
A changed revision, path, blob, or repo is unknown until separately inspected.
Absent entries, missing endpoint records, unavailable responses, and quota
limits are not proof failures. Recorded observation time is not archival visit
time. No authorship or license is inferred. The file permalink conveys durable
content identity, not acceptance or independent Lean verification.

## Actual bounded samples

Both public Git tags were independently resolved against GitHub and the
Software Heritage API on December 31, 2026:

- Mathlib v4.19.0, revision c44e0c8ee63ca166450922a373c7409c5d26b00b,
  Mathlib/Data/Nat/Basic.lean, Git content hash dbe6098ffef9acb772117690fb7a6975f1190187.
  SWH returned exact path/revision/content metadata and a full origin visit.
  The inspected snapshot ref did not establish the tag link (no inference).
- Lean4 v4.19.0, revision 6caaee842e9495688c1567e78c0e68dbb96942aa,
  src/Init/Data/Nat/Basic.lean, Git content hash fe519d6077d7aba9089af05a9b0eda43005e1f1f.
  SWH returned exact path/revision/content metadata and the full origin visit's
  `refs/tags/v4.19.0` directly targeted this revision.

See [bounded sample](software-heritage-sample.json). Only sanitized factual
fields are stored, not raw API responses, source contents, developer identities
or contact information. The fixture is a dated sample, not an ongoing census.

## Access and limitations

Use only explicitly selected public immutable pins (at most two per call), with
sequential GETs and bounded response bytes. No automatic schedule, bulk
extraction, follow-on traversal, retries, alternative endpoints to evade
restrictions, Save Code Now, deposits, or other archival requests. The adapter
uses the official fixed REST base and stops on HTTP 429 or denied/non-JSON/
unavailable response. A missing HTTP 404 is recorded without extrapolation.
Documented rate limits can change; the sample requests returned quota headers.
For broader indexing, first obtain a permitted public bulk dataset or formal
access arrangement, not a larger crawl of this endpoint.

Read the [API terms](https://www.softwareheritage.org/legal/api-terms-of-use/)
before calling. They restrict bulk extraction and nonconsensual developer
profiling; factual nonpersonal metadata is reusable subject to those conditions.
Archived source remains governed by its actual license. Reference:
[SWHID scheme](https://docs.softwareheritage.org/devel/swh-web/uri-scheme-api-swhids.html),
[origin visits](https://archive.softwareheritage.org/api/1/origin/visit/doc/),
[revision/path](https://docs.softwareheritage.org/devel/swh-web/uri-scheme-api-revision.html),
[official FAQ](https://www.softwareheritage.org/software-heritage-faq/).

Tests: `node --test docs/declarations/software-heritage.test.mjs` (offline mocked
transport; no archival request). The exact sample initially used ordinary HTTPS
GET requests without credentials; no anti-bot or quota workaround was used.
