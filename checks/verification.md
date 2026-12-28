# LibLib registry proof core — verification history

Base: 57d6b785be81c744c32e21f435d9032ced2e085f. Lean toolchain 4.36.0, only Std, no Mathlib or remote package dependency. Source derives independent exact-key evidence data structures, membership-preserving deduplication, federation invariants and a receipt-completeness check. Distinct claimed direct reuse edges are deduplicated even when multiple receipt issuers cite one edge. A cross-repository gate requires a direct-use claim and complete exact evidence for both endpoints.

The formal spine is deliberately epistemically limited: the register cannot determine that adapter-supplied repository identifiers are normalized, a digest is cryptographically valid, an attestation is honest, a proof holds, or a different repository represents an independent human contributor. The gate checks the presence of *claims* only. Synthetic test values at example.invalid are fictional. A hosted CI receipt is not a replacement for a kernel replay claim.

Static source and regression tests were prepared from actual Lean 4.36.0 core Std/List API (including mem_cons, mem_map, mem_append and nodup_cons, checked in the pinned Lean source). Independent Python enumeration of 781 lists over five exact evidence tokens and 609,961 pairs verified set union, duplicate-freeness, and completeness under merger; 364 reuse receipt lists verified deduplication of the exact edge, irrespective of repeated issuers. These are tests of the model's set algebra, not compilation.

**Initial checkpoint (historical):** the selected executor currently has no usable Lean compiler; no download, hosted workflow, or kernel check has been run. The 63 named audit pins are staged, not yet executed. `bash checks/verify.sh` is the intended focused local entry point, with two target-module independent replays and standard-only axiom assertion. CI only runs on relevant PR paths or manual dispatch; there is no push trigger.

Original AI-assisted source candidate; the initial checkpoint was not verified at creation.

## Subsequent exact-head hosted verification

The original checkpoint `3a641e1030aa16940ae482d7a9cb3b1ab5b50c95` passed [Exact registry verification](https://github.com/Svyable/LibLib/actions/runs/52393585247) with warning-fatal source checks, 63 named standard-only axiom checks and independent kernel replay of `LibLib.Registry` and `LibLibTest.Registry`. The public registry/Pages workflow also passed at that head. These receipts apply to that immutable revision, not to a later integration commit. The integration branch preserves proof and check source bytes and must receive its own exact-head hosted verification before merge.
