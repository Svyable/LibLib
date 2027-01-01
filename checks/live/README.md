# Fixed-order last-use replay

Run `bash checks/verify.sh` with Lean 4.36.0 to check the model, audit axioms, replay the proof and exercise both readers. Run `bash checks/live/benchmark.sh --fetch` on Linux with Git, curl and Python 3.11+ for the larger benchmark. The original research branch ran it in hosted CI; it is an opt-in reproduction, not part of ordinary verification. With a populated absolute LEAN_PATH for the pinned Mathlib, omit --fetch. The fetch mode uses Mathlib fc4f59e577feb1a4956671bc04ac18aaaf8cd842.

## What survives a cut?

After a prefix, retain exactly the IDs written there and read in the suffix. A read retrieves the same value as the full table. Subsequent writes commute with restricting the table to future reads. Induction gives the same final consumer state for any deterministic consumer, including one that logs every lookup. The model permits missing lookups. The implementation rejects them.

With fresh writes and no reloads, an ID required later has to be present continuously up to that read. Otherwise tracing its availability backwards would require another write. Thus every admissible schedule contains the live set at each cut. With any nonnegative weights, every capacity feasible for any such schedule is feasible for last-use release. Order and pool are fixed. The bound does not include the consumer, temporary values or runtime overhead.

## Reader and limits

build.py checks the installed LeanExport/Parse.lean hash and generates a modified copy locally. The original parser is copyright Lean FRO, LLC, authored by Henrik Böving, Apache-2.0. Both modes require dense consecutive expression IDs and check the same axiom policy. Only the optimized mode erases expression-table entries. Actual expressions retained by declarations remain available. Both modes run Lean.Kernel.Environment.replay from an empty environment and reject partial or unsafe declarations. con-ron independently checks the original NDJSON.

The untrusted Python prepass records a byte per expression definition or read in reader order. A one marks a final use or a never-read definition. A stale plan can prevent completion or retain entries longer. It supplies no expression, cannot rebind IDs, and a missing lookup aborts. The smoke test forces premature release. The Lean proof covers the abstract trace semantics. Parser correctness, extraction, the Python planner and correspondence to the implementation are outside that proof.

The plan itself grows with the input. This is an exact bound on lookup-table residency, not an input-independent cap on process RSS. Names, levels, the declaration map, and kernel work can dominate. Timings exclude generation and compilation. Each mode starts a fresh process. The planner runs once per export and is timed separately. Include its cost for a cold run. The paired order is full/pruned, pruned/full, full/pruned. RSS is Linux wait4 maximum for each child.

## Donors

[constantterm/gln](https://github.com/constantterm/gln/tree/9924a353b78b2920c20fdf585ae0e302d6206451), Apache-2.0. exports.sh checks every Git blob. Pair uses the first SymmDiffClosed theorem and ProdZpow. Cube adds Relabelling. Analysis also extracts the private composition lemma in AbsolutelyContinuousLemmas under an exportable name. The symmetric-difference extraction uses narrow imports and a proved Nat positivity lemma. These are source rebuilds on Lean 4.36.0, not the entire MIT archive or its pinned toolchain. Prepared with OpenAI Codex assistance.
