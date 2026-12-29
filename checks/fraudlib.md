# FraudLib compiled consumer check

Run `bash checks/fraudlib.sh` from LibLib with a sibling FraudLib checkout containing the FindingLedger module. Set FRAUDLIB_ROOT to use another checkout. The local source bases are LibLib a5974823742601754dfa802add974f8e261a7363 and FraudLib 9ceee87a0d728c4d8e47f1d65330088d018a4491. The [run log](fraudlib.log) pins actual source bytes for both sides.

The reader examines the immediate constants in the type and proof or definition body of each compiled declaration under the same build. The following body edges were observed under Lean 4.36.0.

| FraudLib.PaperLedger | LibLib.Ledger |
|---|---|
| papers | dedup |
| mem_papers | mem_dedup |
| papers_nodup | dedup_nodup |

A reference to merge is available by import and absent from all three bodies. Changing one target to that constant must fail. No medical data enter the check. The result documents immediate compiled use. Full hosted attestation and promotion through ConsumerLock are separate. The check leaves repository rankings untouched.

CI pins [FraudLib #9 at its observed source](https://github.com/Svyable/FraudLib/tree/4797fcafd1cafd5f2b0e29cfaa09b629b2f40d76/bridge). The local run log describes the original source bases. The three imported source digests remain the same. Only the selected Lean modules are compiled from the downstream checkout.

## Follow the records

The [medical research observatory](https://svyable.github.io/FraudLib/observatory.html) provides institutional and subject comparisons. The [funding view](https://svyable.github.io/FraudLib/observatory.html#funding) separates article references, project awards and reported payments. Its [payment overlap proof](https://github.com/Svyable/FraudLib/tree/main/bridge/payments) has its own assumptions about source identifiers and amounts. Only the three paper ledger references above are verified as direct uses of LibLib. No medical records enter this repository.
