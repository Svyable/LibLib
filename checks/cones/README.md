# Can independent closed replays fit?

For a fixed reference graph, take an edge from a declaration to every constant
in its type and body. Include syntax nodes and both directions within each
atomic group. Count distinct reachable nodes, even in cyclic graphs.

**Criterion.** With no limit on independent shards and a downward-closed
budget predicate, a plan exists iff every individual challenge root fits with
its entire closure. Necessity holds for *any* index set of shards. For the
reverse direction index shards by required roots and put exactly the reachable
records into each. This also works for an empty challenge. A single oversized
cone rules out all such plans. This says nothing about a checker that passes
authenticated state across module boundaries.

[Cone.lean](Cone.lean) proves least closure, distribution over root assignments,
reconstruction of the exact payload relation, preservation of arbitrary payload
predicates, and the criterion. Use an injective identity for I and include
full types, bodies and dependency lists in A. Valid requires local agreement
with the source on each present payload, no out-of-scope entries, coverage
of obligations and local closure. Global completeness is derived. Overlap
does not multiply answers. This is a graph theorem. It does not verify the
Python decoder, prove Lean environment amalgamation, or identify an arena
threshold with a file size.

## Reproduce

Use Linux, Python 3.11+, Lean 4.36.0 (611c117bfaf7b7ae1cfcf246ce6fba31e8f509e9).
Run from the repository root.

```sh
bash checks/cones/check.sh
# For the optional two-root run, provide a built Mathlib 4.36.0 on LEAN_PATH.
bash checks/batch/reproduce.sh
# Copy the retained ab.ndjson to an empty working directory.
script="$PWD/checks/cones/split.py"
cd /path/to/working-directory
python3 "$script" ab.ndjson
```

The first command compiles with warnings fatal, replays fresh modules with
leanchecker, checks all named axioms and exports the proof for verified con-ron.
Mutual.lean puts a mutually inductive pair in both shards. The optional run
reuses the [LibLib #34 fixture and attribution](https://github.com/Svyable/LibLib/blob/ae30f08328628f07b2ed034fdb4f01f088a81ebe/checks/batch/reproduce.sh).
Its two [GLn](https://github.com/constantterm/gln/tree/9924a353b78b2920c20fdf585ae0e302d6206451/ForMathlib)
lemmas were rebuilt under 4.36. They are separate from MIT's frozen build.

split.py accepts only the two pinned reference fixtures. It retains name and
level tables, walks type, body, recursor rule, projection, constant and
expression references, keeps an inductive record whole, and densely renumbers
expressions in source order. It lifts each emitted index back to its source
index and compares complete decoded rows in order, before checking the
declaration union and invoking the existing checker. Negative tests remove
a shard, replace an obligation, change a theorem type, and substitute one
shard for another under the original assignments. The schema traversal
is shared by encoder and validator. This is an in-memory regression tool for
trusted pinned source files, not a hostile-input parser or a streaming GLn tool.

## Measurements

Four sequential passes in two runs (joint, left, right, right, left, joint), one job,
verified con-ron. See [first log](bench.log) and [repeat](repeat.log). Wall and CPU seconds are
sums within a plan, peak KiB is the maximum child RSS because checkers never
overlap in a plan. Linux wait4, fresh lightweight launcher. No export or
Python indexing cost included. Other work ran on this host.

|pass|plan|wall s|CPU s|checker peak KiB|
|---|---|---:|---:|---:|
|1|joint|17.5721|8.6730|96356|
|1|split|27.2371|19.4746|108088|
|2|split|26.7847|19.2022|102676|
|2|joint|17.7711|12.6942|98256|
|3|joint|12.8836|10.4576|100308|
|3|split|29.6808|21.4803|101764|
|4|split|33.9420|21.7131|88580|
|4|joint|10.1757|8.2477|88776|

The joint export has 2,832 distinct declared names in 2,502 records.
Left and right have 2,330 and 2,412 names, sharing 1,910.
Expression counts are 116,303 and 137,244 against 152,222 joint.
Thus 101,325 expressions repeat. In this graph model 137,244 is the
minimum possible largest expression count for these roots. Peak RSS was higher in three passes and 196 KiB lower in the fourth. Name/level retention and checker
internals matter. No extrapolation to MIT.

## External calibration and limits

```sh
cd checks/cones
curl -fsSL https://raw.githubusercontent.com/lsernau/abc-lean/6b1a33c1a32933e35fb9584b09ac00f74f4eea16/comparator.json > abc.json
python3 roots.py abc abc.json
curl -fsSL https://raw.githubusercontent.com/constantterm/gln/2e2c0bfdd88ec0fd0bc137d3b503558aeb2d7474/comparator.json > gln.json
python3 roots.py gln gln.json
```

Both pinned manifests passed an eight-way assignment test and rejected an
equal-count replacement. Optional further arguments are JSON arrays of
assigned names. These only certify assignment, never proofs or signatures.

* [MIT ABC](https://math.mit.edu/~drew/abc-lean/) reports 287 obligations,
  234,755 solution declarations and a 45 s comparison. Raw solution SHA256
  fb00ea29eb203478d20426f1186a111804c7858e67c73b8dc361f705be690d91.
* [MIT GLn](https://math.mit.edu/~drew/gln/) at 2026-12-29 15:31 UTC reports
  3,858 obligations including 29 Results names. Challenge source SHA256
  7192667d9446d5714487fb3907e57df3184e74b949f0810ab0477fc7f0b54e1d.
  Raw solution SHA256 c3072ccce91fe4e6e9cd4019a5508ec39d721cca6058f24f0f20f2fb586dc5c7.
  Version 4.36 declined Hironaka.PrincCert. The [4.37-rc2 log](https://math.mit.edu/~drew/gln/record/check-gln/Results-con-ron-v4.37/log)
  records expression arena exhaustion. Neither is mathematical rejection.
* The installed 4.36 con-ron returned 3 (unknown --olean) on the modular
  probe. The [documented modular mode](https://github.com/leanprover/con-ron/blob/45af676e734c2abdf6d3178f86bdf945b701b963/OVERVIEW.md)
  uses an olean graph. No modular timing or local MIT archive replay here.
  The missing experiment is to measure single-root closures on ABC first,
  then GLn, including generated proof obligations, and test checker capacity
  on the largest cones. The largest cone may already exceed capacity.

See also the [semantic audit of genericTempered](Semantics.md).
