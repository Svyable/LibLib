# FraudLib compiled consumer check

Run `bash checks/fraudlib.sh` from LibLib with a sibling checkout of [this FraudLib revision](https://github.com/Svyable/FraudLib/tree/501d4e2880d89f3f594d5d34840e0cabc60d0e14/bridge). Set FRAUDLIB_ROOT to use another checkout. The [historical run log](fraudlib.log) covers the original paper ledger only. For both consumers, use the exact commit's Verify Lean job.

The reader examines the immediate constants in the type and compiled proof or definition body of each declaration under the same build. CI requires five direct body references. For Funding.mem_visible it also accepts a compiled proof path of at most four body edges whose intermediate definitions belong to Funding. Lean's simplifier can extract auxiliary proofs. The run prints the actual path and never counts imports or type-only references.

| FraudLib.PaperLedger | FraudLib.Funding | LibLib.Ledger |
|---|---|---|
| papers | visible | dedup |
| mem_papers | mem_visible | mem_dedup |
| papers_nodup | visible_nodup | dedup_nodup |

The imported merge function is a negative control. It must be absent from all six bodies. These checks describe immediate compiled use. They do not promote a receipt through ConsumerLock or change project rankings.

## Follow the records

The [funding network](https://svyable.github.io/FraudLib/network.html) counts each award key once per currency, even when many institutions, roles or papers make that award visible. Under a fixed amount per key, [the funding proof](https://github.com/Svyable/FraudLib/blob/501d4e2880d89f3f594d5d34840e0cabc60d0e14/bridge/network/Funding.lean) gives the exact attainable allocation interval and proves invariance under repeated imports.

The [medical research observatory](https://svyable.github.io/FraudLib/observatory.html) provides publication comparisons and a [separate view of payment disclosures](https://svyable.github.io/FraudLib/observatory.html#funding). Financial links do not establish misconduct. No medical data enter this check.
