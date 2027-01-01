# Public review sample for Svyable

The [snapshot](reviews.json) observed **127 submitted reviews across 111 pull requests** with 29 distinct author account IDs. MathEconLib accounts for 110 PRs, with one in [Chematic](https://github.com/kent-tokyo/chematic/pull/2644#pullrequestreview-6558996307). Submissions span December 25–30, 2026 UTC. Fourteen PRs have multiple review events. GitHub showed 123 comment reviews and four approvals at observation.

## Scope and method

On December 30 we queried [public PRs reviewed by Svyable and authored by another account](https://github.com/search?q=is%3Apr+reviewed-by%3ASvyable+-author%3ASvyable+is%3Apublic&type=pullrequests) through GitHub issue search. Five ascending creation-date pages of up to 25 entries yielded 113 distinct PRs. All pages reported the same total and a complete search response. The query was repeated to cross-check author ID and account type. Two Dependabot PRs in the reviewer's own namespace were excluded. For each remaining public PR we read GitHub's review list, with a page size of 100 and a limit of three pages. All 111 lists reached a short final page. A review requires a submission timestamp, a reviewed commit, the exact GitHub event URL and the reviewer account ID 129682319. No review text is stored.

The snapshot groups submissions by canonical repository and PR number and deduplicates review IDs globally. The six earlier profile examples all occur here. Count each once when combining sources. Ordinary issue comments, pending drafts and automatic requests for review do not count as review submissions. An approval concerns the recorded revision and may be superseded. Separate account IDs do not establish independence, expertise, originality, adoption or acceptance of a PR.

This is a bounded observation of GitHub's search index. The results may change as accounts, review states, repositories and search coverage change. Absence in this sample cannot establish that a review never occurred. These rows do not change PR rankings or curated credit.

## Recheck

Run the offline checks from the repository root.

```sh
node scripts/review-sample.mjs
node --test scripts/review-sample.test.mjs
```

Pass one recorded numeric review ID to compare the PR author, reviewer, reviewed commit, state, time and event URL with GitHub's current public response. This uses two read-only requests.

```sh
node scripts/review-sample.mjs 6557932934
```

We separately replayed all four approval records ([#804](https://github.com/matheconlib/matheconlib/pull/804#pullrequestreview-6522282220), [#1357](https://github.com/matheconlib/matheconlib/pull/1357#pullrequestreview-6522282495), [#1466](https://github.com/matheconlib/matheconlib/pull/1466#pullrequestreview-6532459482), [#1612](https://github.com/matheconlib/matheconlib/pull/1612#pullrequestreview-6524719094)), the [MathEconLib #2017 comment review](https://github.com/matheconlib/matheconlib/pull/2017#pullrequestreview-6557932934), and the Chematic submission. All six matched.
