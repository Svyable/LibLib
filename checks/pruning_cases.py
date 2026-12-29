"""Enumerate small decision problems with integer masses and exact payoffs."""
from collections import Counter
from fractions import Fraction
from itertools import product


def verify(rows, mass, plan, stakes, counts):
    # All welfare comparisons scale by the same total mass.
    actions = range(len(rows[0]))
    informed = sum(m * row[b] for m, row, b in zip(mass, rows, plan))
    fixed = [sum(m * row[a] for m, row in zip(mass, rows)) for a in actions]
    loss = informed - max(fixed)
    envelope = min(
        sum(m * w for m, w, b in zip(mass, stakes, plan) if b != a)
        for a in actions
    )
    assert 0 <= loss <= envelope

    for a in actions:
        common = all(m == 0 or row[a] == max(row) for m, row in zip(mass, rows))
        assert (informed == fixed[a]) == common

    # Re-optimize on the extremal payoff table without assuming the best action.
    penalty = [[0 if a == b else -w for a in actions] for b, w in zip(plan, stakes)]
    full = sum(m * max(row) for m, row in zip(mass, penalty))
    pooled = max(sum(m * row[a] for m, row in zip(mass, penalty)) for a in actions)
    assert full - pooled == envelope
    choices = {b for m, b in zip(mass, plan) if m}
    counts["optimal policy cases"] += 1
    counts["safe"] += int(loss == 0)
    counts["positive sharp"] += int(0 < loss == envelope)
    counts["safe with different choices on support"] += int(loss == 0 and len(choices) > 1)


def check_tables():
    counts = Counter()
    for n, k, values in [(3, 2, (-1, 0, 2)), (2, 3, (-1, 0, 2)), (3, 3, (0, 1))]:
        for rows in product(product(values, repeat=k), repeat=n):
            stakes = [max(row) - min(row) for row in rows]
            optimal = [[i for i, y in enumerate(row) if y == max(row)] for row in rows]
            for mass in product(range(3), repeat=n):
                if not sum(mass):
                    continue
                counts["tables including weights"] += 1
                for plan in product(*optimal):
                    verify(rows, mass, plan, stakes, counts)
    assert counts["optimal policy cases"] == 146790
    assert counts["safe with different choices on support"] > 0
    print(dict(counts))


def check_parity():
    bits = list(product(range(2), repeat=2))
    for retained in [(), (0,), (1,), (0, 1)]:
        reports = [tuple(x[i] for i in retained) for x in bits]
        alphabet = sorted(set(reports))
        best = 0
        for policy in product(range(2), repeat=len(alphabet)):
            rule = dict(zip(alphabet, policy))
            correct = sum(rule[r] == (x ^ y) for r, (x, y) in zip(reports, bits))
            best = max(best, Fraction(correct, len(bits)))
        assert best == (1 if len(retained) == 2 else Fraction(1, 2))
        print("retained", retained, "best", best)


if __name__ == "__main__":
    check_tables()
    check_parity()
