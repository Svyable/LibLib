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


def coupled_check(k, m):
    pairs = list(product(range(k), range(m)))
    active = {}
    for c, i in pairs:
        active[c, i] = []
        for d, e in pairs:
            for a, j in pairs:
                train = (0 if j == e else -2) if a == d else 2
                query = (1 if j == i else 5) if a == c else -3
                match = abs(train - query) <= 1
                diag = d == c and j == i and e == i
                off = d != c and j != e
                assert match == ((a == d and (diag or off)) or
                                 ((a, j) == (c, i) and d != c))
                if match:
                    active[c, i].append(((d, e), (a, j)))

    def success(table):
        count = 0
        for c, i in pairs:
            scores = [0] * k
            for row, feature in active[c, i]:
                scores[row[0]] += table[row, feature]
            count += 2 * scores[c] > sum(scores)
        return count

    ident = {(u, v): int(u == v) for u in pairs for v in pairs}
    assert success(ident) == k * m
    # First product has unit values throughout class zero. Every extra
    # product adds a single protected diagonal with a strict margin.
    table = {(u, v): int(u[0] == 0) for u in pairs for v in pairs}
    for r in range(1, k * m + 2):
        if r > 1:
            z = pairs[m + r - 2] if m + r - 2 < k * m else pairs[0]
            table[z, z] += k * m * m + 1
        assert success(table) == min(k * m, m + r - 1)
    return k * m + 1


if __name__ == "__main__":
    budgets = sum(coupled_check(k, m) for k in range(1, 6) for m in range(1, 9))
    print(f"{budgets} coupled panel budgets passed, including saturation")


def overlap_check(k, m, root, bridge):
    """Rebuild the integer tolerance table and the exact rational merged row."""
    from fractions import Fraction

    pairs = list(product(range(k), range(m)))
    assert bridge[0] != root[0]
    partner = (root[0], (root[1] + 1) % m)
    level = {z: 1 if z == root else 2 if z == bridge else 3 for z in pairs}
    delta = Fraction(1, k * k * m * m + 1)
    alpha = delta / (level[partner] + delta)
    owner = {z: z if z != root else partner for z in pairs}
    rows = [z for z in pairs if z != root]
    assert len(rows) == k * m - 1
    compressed = {(u, j): (delta if u == root else level[u]) *
                  (alpha if j == root else 1) * (owner[u] == owner[j])
                  for u in pairs for j in pairs}
    for u in pairs:
        target = bridge if u[0] == root[0] else root
        free, shared = [0] * k, [0] * k
        for j in pairs:
            query = ((1 if u == j else 5) if j[0] == u[0] else
                     (-1 if u != root and j == target else -3))
            for row in pairs:
                train = ((0 if row == j else -2) if row[0] == j[0] else 2)
                hit = abs(train - query) <= 1
                expected = (row == j == u if row[0] == u[0] else
                            j == u or (j[0] == row[0] and j != row) or
                            (u != root and row == j == target))
                assert hit == expected
                if hit:
                    free[row[0]] += level[row] * (row == j)
                    shared[row[0]] += compressed[row, j]
        assert 2 * free[u[0]] > sum(free)
        assert 2 * shared[u[0]] > sum(shared)


if __name__ == "__main__":
    samples = 0
    for k, m in product(range(2, 7), repeat=2):
        for i in range(m):
            overlap_check(k, m, (0, i), (k - 1, m - 1 - i))
            samples += 1
    print(f"{samples} overlapping panels passed with exact rational weights")
