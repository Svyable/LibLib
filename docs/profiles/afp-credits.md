<!-- SPDX-License-Identifier: CC0-1.0 -->
# Isabelle Archive of Formal Proofs bylines

The [byline index](afp-credits.json) covers **1,080 of 1,080 entries** in the
[LibLib AFP inventory](../libraries/afp.md). Both use the
[Isabelle 2026 mirror at 12a158b](https://github.com/isabelle-prover/mirror-afp-2026/tree/12a158b68c170b8c2eb38bf3b96b9bdf65a41d02)
dated 28 December 2026.

| Role in entry metadata | Entries with role | Distinct AFP IDs | Entry and ID pairs |
|---|---:|---:|---:|
| Author | 1,080 | 617 | 1,972 |
| Contributor | 25 | 26 | 31 |

The two sets share 21 IDs, giving 622 distinct AFP records. Five have only contributor
credits. For example, [Incompleteness](https://github.com/isabelle-prover/mirror-afp-2026/blob/12a158b68c170b8c2eb38bf3b96b9bdf65a41d02/metadata/entries/Incompleteness.toml)
lists Lawrence C. Paulson as author and Janis Bailitis as contributor.

The [AFP metadata specification](https://github.com/isabelle-prover/mirror-afp-2026/blob/12a158b68c170b8c2eb38bf3b96b9bdf65a41d02/metadata/README.md)
reserves the contributor field for significant additional contributions to existing entries.
An entry's submission date can predate later contributions. The history in its TOML file
may give more detail. Missing bylines leave other contributions unknown.

## How to read the data

Each row contains the entry key, its author IDs and its contributor IDs. Rows are sorted by
entry key and the IDs within each role retain TOML order. Join by entry key to
[afp.json](../libraries/afp.json) at the same source and revision for the title, topics,
submission date and official entry link. Look up each ID in `names`, a projection of
[authors.toml](https://github.com/isabelle-prover/mirror-afp-2026/blob/12a158b68c170b8c2eb38bf3b96b9bdf65a41d02/metadata/authors.toml).
Only IDs actually listed on included entries appear. One unused ID and the
`statistics_ignore` submission template are excluded.

AFP IDs stay local to this source. Names do not identify GitHub accounts or link records
across archives. No contacts, affiliations, notification recipients, theory text or
abstracts are included. Bylines confer no merge points or proof verification status.
See the [archive's license information](../libraries/afp.md) for entry-specific terms.

## Reproduce the snapshot

Use the [sparse mirror instructions](../libraries/afp.md#reproduce-the-snapshot) first.
From the LibLib root, run these checks against the local Git objects with Python 3.11+
and Node.js. Both the bylines and the underlying library indexes are compared byte for byte.

```sh
GIT_NO_LAZY_FETCH=1 AFP_MIRROR="$mirror" node --test scripts/libraries-afp.test.mjs scripts/profile-afp.test.mjs
python3 -B scripts/profile-afp.py "$mirror" > /tmp/afp-replay.json
cmp /tmp/afp-replay.json docs/profiles/afp-credits.json
```

Without a mirror, `node --test scripts/profile-afp.test.mjs` checks the snapshot, its
coverage and the generator's handling of missing IDs, conflicting roles and changed inputs.
