# Public references to Svyable repositories

The [December 30, 2026 snapshot](web-index.json) links 19 selected documents and 8 Palomar registrations to 11 public GitHub repositories. A document may cite a registration or repeat another source. The totals describe coverage. They carry no ranking weight and establish neither authorship nor proof validity.

## How to read a link

Each record's `url` opens the document that mentions the project. Its `witness` is the exact repository link printed there, or the original source commit for a registration. The repository table records the numeric GitHub IDs returned for public repositories whose owner was account 129682319 at collection. A fork also qualifies as a link target. The account that owns a repository may differ from whoever wrote the code, posted a document, or submitted a registration.

- [Hexagon 2612.08639v1, page 41](https://hexagonmath.org/pdf/2612.08639v1#page=41) lists the [Erdős 327 project](https://github.com/Svyable/500/tree/e60b9c958e7ea8b3a88c5f734a7757458ab47434/novel/erdos-327-height) as reference 14. The paper prints a short revision. The index records the full commit.
- [MathEconLib](https://github.com/matheconlib/matheconlib/blob/9c7e56b7468dcde6736b49f83b382cf6d8b6bf5e/MathEconLib/Probability/FinDist/Coupling.lean#L51) describes adapting a proof. A [later cutoff study](https://github.com/wanli1145/erdos-617-cutoff-17000/blob/1d6a86a0888fd6524959a470c60019a538ce994e/cutoff-12500/README.md#L13) reports reusing a Lean file unchanged. Both are statements by those projects. Most records document a link alone.

## Selection and limits

We searched GitHub code and public web indexes for `github.com/Svyable/`, checked the linked projects against GitHub repository metadata, and inspected matching lines in the cited revisions. We kept one representative witness per selected source file or paper. This excludes duplicate links within a file, translations, repeated link lists, directory cards, and Svyable-owned source documents. References include related research notes and prior-work reviews. Inclusion does not require a document to contain Lean code. Source groups can share authors, dependencies and results.

The [Erdős Problems AI](https://erdosproblems.ai/) references point to pinned [plasma-ai/erdos](https://github.com/plasma-ai/erdos) sources for problem 514. Matching names alone were excluded, including the [six forum posts](https://www.erdosproblems.com/forum/user/Svyable?all_posts=1) visible under the same handle. No forum identity was inferred.

The [Palomar query](https://data.palomar-registry.org/api/v1/results?q=Svyable) returned eight active IDs across six source repositories at revision 4680 with no next page. We checked original repository fields, ignoring case. Each ID and version is already in the [registration sample](../registrations/registrations.json). Preservation copies, other versions, dependencies and separate theorem names add no records here. The live query and repository ownership can change.

## Recheck the snapshot

Run `node --test scripts/web-index.test.mjs` for offline source, identity, duplicate and version checks. Run `WEB_INDEX_REPLAY=1 node --test scripts/web-index.test.mjs` with curl and pdftotext to reread all 19 documents at their cited revisions. The replay checks exact links at the recorded locations. To audit ownership independently, compare each public GitHub `GET /repos/{owner}/{repo}` response's `id`, `owner.id`, and `full_name` to the saved repository table. Keep ownership observations dated when a project moves.
