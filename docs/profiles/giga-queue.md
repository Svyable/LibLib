# Checking for a GigaLean submission before sending another

A contributor can compare the [public submission window](https://api.gigalean.org/api/v1/submissions)
with a LibLib source scan before proposing a repository revision. The comparison runs
offline. It does not submit anything or change the scoring pipeline.

Save a dated copy of the public JSON outside the checkout. From the repository root, run

```sh
node scripts/giga-queue.mjs docs/profiles/source-scan.json /path/to/queue.json Svyable
node --test scripts/profile-inventory.test.mjs
```

Substitute another owner and its scan to check another namespace. A receipt can come from
any submitter. Only public repository coordinates, full Git IDs, status and receipt links
are used. Text snippets, bylines and submission notes do not determine identity.

| Result | How to read it |
| --- | --- |
| `same-pin` | The submission and source scan name the same repository and exact commit. Check the existing receipt first. |
| `other-pin` | The revisions differ. Either could be a branch, an earlier snapshot or a later change. |
| `outside-scan` | The scan has no project under that name. A fork may be intentionally excluded. |

Compare project names case-insensitively and use the full 40- or 64-digit Git ID.
Repeated identical receipts count once. Distinct receipts for one revision share a row.
Conflicting IDs and ambiguous scan rows stop the comparison. The invalid counter covers
malformed records that otherwise identify a repository under the selected owner.

A missing receipt in this bounded sample says nothing about earlier submissions.
A submission, even one with a static check, does not demonstrate indexing, proof
verification, authorship, reuse or independent review. Inspect the dated scan and
the linked receipts before deciding whether any action is useful.
