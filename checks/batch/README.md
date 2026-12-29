# How many roots must an export audit query?

Group each exported declaration name by the subset of roots whose standalone exports contain it. Keep its name in the bucket and use bucket length as weight. For any predicate on signatures, `mem_answer` proves exact membership after packing. For a union query, `cost_eq_length` identifies weighted coverage with the returned list length. Count distinct names by starting with the unique keys of a map. These results do not certify the parser, prove the contents of a declaration from its name or recover direct edges. Compare exports from one fixed environment only.

## A sharp one-sided audit

Let a row have a set S of roots and nonnegative integer weight w. For a batch Q, charge w once if S meets Q. Suppose the full index and a proposed replacement agree on all batches of at most k roots. The original index can be arbitrarily large.

* At most 2^k − 2 candidate rows suffice for global agreement for k ≥ 1.
* At 2^k − 1 rows a false pass is possible.
* With equal total row weight, fewer than 2^k candidate rows suffice. The matching example allows a never-touched row.

These are deterministic tests of additive costs. They do not ensure the same names. All small batches must be tested, potentially many of them. Repeated roots are harmless. The conclusion does not bound runtime or peak RAM.

**Proof.** For a disagreement, remove leading roots until deleting the next one, a, restores equality. Split each index into rows containing a and those avoiding it. Singleton equality fixes the mass of the containing half. Prepending a to a query therefore recovers the avoiding half's cost after subtracting that mass. Subtract this answer from the original query cost to recover the containing half. Both halves agree through order k−1 and both disagree on the remaining tail. At order zero some row is necessary, and under equal mass both sides must have a row. Inductively the containing half needs at least 2^(k−1) rows per side. The avoiding half needs that many on at least one side and at most one fewer is permitted on the other. If total masses agree, both halves have equal masses across indices. This proves the bounds.

**Sharpness.** Take odd versus nonempty even subsets of k+1 roots, each of weight one. Toggling a root outside the query pairs all touched rows for proper queries. The full query distinguishes the two totals. For k=2 the three pairs pass every singleton and pair test against the three singletons plus the triple. Padding with the empty subset equalizes mass. See LibLibTest/Batch.lean for the induction for every k.

**Prior work.** This is a coverage function in the sense of [Chakrabarty and Huang](https://arxiv.org/abs/1205.1587v1). The cancellation mechanism is closely related to [Ghorbani, Kamali, Khosrovshahi and Krotov on trades](https://arxiv.org/abs/1810.02296v2). See also [Wendler et al. on sparse set functions](https://arxiv.org/abs/2010.00439v3). Our bound counts rows, independently of their multiplicities. We claim a Lean proof and application, with no priority assertion for the mathematical principle.

## Reproduction and measurements

Use Lean 4.36.0 and Mathlib fc4f59e577feb1a4956671bc04ac18aaaf8cd842. Set LEAN_PATH using `lake env printenv LEAN_PATH` from that Mathlib checkout with absolute paths. From LibLib run `bash checks/batch/reproduce.sh` with Git, curl, Python 3 and Linux. The two unchanged [constantterm/gln](https://github.com/constantterm/gln/tree/9924a353b78b2920c20fdf585ae0e302d6206451) files are Apache-2.0. Their source blob IDs are checked before compilation. This is a cross-version rebuild of two roots on Lean 4.36.0. The [MIT challenge](https://math.mit.edu/~drew/gln/) uses 4.34.1. No full challenge export was downloaded.

| Quantity | Product powers A | Relabelling B | Joint |
|---|---:|---:|---:|
| NDJSON bytes | 6804437 | 7998226 | 8930870 |
| Parsed constant names | 2330 | 2412 | 2832 |
| Records reported accepted by con-ron | 2033 | 2174 | 2502 |

Inductive blocks account for different counting units. There were 420 names unique to A, 502 unique to B and 1910 shared. The executable client compared all four unions with the original maps and checked counts. The named axiom audit of each root reported only propext, Classical.choice and Quot.sound.

Each trial ran fresh verified single-worker con-ron processes. The baseline sums two elapsed times and takes their maximum RSS. Joint replay uses one process. Orders rotated as A/B/joint, joint/B/A and B/A/joint on a shared Linux host. Medians of three trials were 9.319 s versus 4.786 s, and 109968 versus 115360 KiB peak RSS. This includes process startup and parsing, excludes compilation, export generation and index construction, and allows OS caching. The joint export saves disk and elapsed time but raises peak RSS. Leanexport itself deduplicates dependencies. The index predicts sharing and does not accelerate the checker. Three trials on two targets give no large-scale performance guarantee.

The separate proof export in reproduce.sh passed verified con-ron (1888 records). The repository verification script runs warning-fatal Lean checks and separate leanchecker module replays. The GLn benchmark is an opt-in local test. Original implementation prepared with OpenAI Codex assistance.
