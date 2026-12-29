# SPDX-License-Identifier: 0BSD
"""Cross-check the tolerance table and both witnesses with integer arithmetic."""
from itertools import product


def verify(k, m, r):
    pairs = list(product(range(k), range(m)))

    def train(d, e, z):
        if d != z[0]:
            return 9
        return 0 if e == z[1] else 3

    def query(i, z):
        if i[0] != z[0]:
            return 3
        return 0 if i[1] == z[1] else 6

    def successes(coefficient):
        total = 0
        for i in pairs:
            votes = [0] * k
            for d, e in pairs:
                for z in pairs:
                    match = abs(train(d, e, z) - query(i, z)) <= 1
                    within = z[1] == e == i[1] if d == i[0] else e != z[1]
                    assert match == (z[0] == d and within)
                    if match:
                        votes[d] += coefficient(d, e, z)
            total += int(2 * votes[i[0]] > sum(votes))
        return total

    # Action zero uses one dense profile. Every other action shares the
    # same r products but selects r isolated diagonals in its own block.
    def row(t, d, e):
        return 1 if d == 0 else (m * (m - 1) + 1) * int(e == t)

    def feature(t, z):
        return int(t == (0 if z[0] == 0 else z[1]))

    free = successes(lambda d, e, z: int(z == (d, e)))
    shared = successes(lambda d, e, z: sum(row(t, d, e) * feature(t, z) for t in range(r)))
    assert free == k * m and shared == m + (k - 1) * r
    return free, shared


if __name__ == "__main__":
    assert verify(2, 3, 2) == (6, 5)
    cases = [(k, m, r) for k in range(1, 6) for m in range(1, 9) for r in range(1, m + 1)]
    for parameters in cases:
        verify(*parameters)
    print(f"{len(cases)} unit-tolerance panels passed")
