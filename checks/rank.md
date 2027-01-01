# How many missing merges would change a rank?

For any contributor, hold the primary cohort and the contributor's own
score fixed. Let each additional eligible receipt increase exactly one
competitor's count by one. If the contributor's score is s and a competitor
has x, that competitor needs max(0, s + 1 − x) receipts to be strictly
ahead. Ties share a rank. A score already ahead needs zero.

[The Lean theorem](../LibLib/RankSensitivity.lean) `reachable_iff` says a
rank of k + 1 or worse is possible precisely when there are at least k
competitors and the k smallest gaps sum to at most the budget. Sorting the
current scores high to low gives those gaps in order. This is a sensitivity
test under unrestricted allocation. It estimates neither the number nor
the authorship of missing receipts. It changes no profile or scoring rule.

The lower bound has a short certificate. For any nonnegative integer price
p, give every competitor a discount of max(0, p − gap). Each competitor
who finishes ahead must have received at least p in receipts plus discount,
so the budget plus all discounts must be at least k times p. Choose p
between the largest selected gap and smallest unselected gap. Then the
bound is exact. Paying the selected gaps attains it. The theorem
`cutoff_iff` also checks such a partition directly, including ties at p.

## Example from the public profile index

At 2027-01-01 02:45:49 UTC (December 31, 2026 in Mexico City), the
[profile index](https://svyable.github.io/LibLib/profiles/index.json)
contained 3,240 positive primary scores. GitHub ID 129682319 had 1,435.
Twenty-two competitors were ahead. The next three had 1,413, 1,381 and
1,370 primary merges. Crossing a tie requires 1,436.

| Rank at least this far down | Added competitor receipts needed |
|---|---:|
| 24 | 23 |
| 25 | 78 |
| 26 | 144 |

[The regression](../LibLibTest/RankSensitivity.lean) proves the last row
for every suffix of scores at most 1,370. At price 66, the first 22
competitors contribute 22 × 66 in discounts and the next three contribute
43, 11 and 0. The remaining scores give zero discount. The budget must
therefore be at least 25 × 66 − (22 × 66 + 43 + 11) = 144. Giving the
next three 23, 55 and 66 receipts realizes that bound.

The checked-in counts are a dated, aggregate fixture. Lean checks the
arithmetic and the hypothetical model. The feed itself is an external
observation. The SHA-256 of that version of `index.json` was
`912a5d772545730bf58ab6def38a81fef69d0b49f2bcbb381fcddfd647e4dabe`.
The live file changes. For any saved snapshot and numeric ID, compare its
scores and thresholds with the fixture using the command below.

```sh
python3 - index.json 129682319 <<'PY'
import hashlib, json, pathlib, sys
raw = pathlib.Path(sys.argv[1]).read_bytes()
d = json.loads(raw)
assert d["version"] == 3
rows = [(r[0], r[2]) for r in d["index"] if r[2] > 0]
scores = dict(rows)
assert len(scores) == len(rows) == d["primary"]
subject = scores.pop(int(sys.argv[2]))
others = sorted(scores.values(), reverse=True)
ahead = sum(x > subject for x in others)
print(d["at"], hashlib.sha256(raw).hexdigest())
print("cohort", len(rows), "subject", subject, "rank", 1 + ahead)
print("competitor prefix", others[:ahead+3])
budget = 0
for k, score in enumerate(others[ahead:ahead+3], ahead+1):
    budget += subject + 1 - score
    print("target rank", k + 1, "minimum budget", budget)
PY
```

Run `bash checks/verify.sh` for the Lean build, named axiom checks and
module replay.
