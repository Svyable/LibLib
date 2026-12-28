# LibLib registry proof core — held, not Lean-verified

Base: 57d6b785be81c744c32e21f435d9032ced2e085f. Lean toolchain 4.36.0, only Std, no Mathlib or remote package dependency. Source derives independent exact-key evidence data structures, membership-preserving deduplication, federation invariants and a receipt-completeness check. Distinct claimed direct reuse edges are deduplicated even when multiple receipt issuers cite one edge. A cross-repository gate requires a direct-use claim and complete exact evidence for both endpoints.

The formal spine is deliberately epistemically limited: the register cannot determine that adapter-supplied repository identifiers are normalized, a digest is cryptographically valid, an attestation is honest, a proof holds, or a different repository represents an independent human contributor. The gate checks the presence of *claims* only. Synthetic test values at example.invalid are fictional. A hosted CI receipt is not a replacement for a kernel replay claim.

Static source and regression tests were prepared from actual Lean 4.36.0 core Std/List API (including mem_cons, mem_map, mem_append and nodup_cons, checked in the pinned Lean source). Independent Python enumeration of 781 lists over five exact evidence tokens and 609,961 pairs verified set union, duplicate-freeness, and completeness under merger; 364 reuse receipt lists verified deduplication of the exact edge, irrespective of repeated issuers. These are tests of the model's set algebra, not compilation.

**Verification pending:** the selected executor currently has no usable Lean compiler; no download, hosted workflow, or kernel check has been run. The 63 named audit pins are staged, not yet executed. `bash checks/verify.sh` is the intended focused local entry point, with two target-module independent replays and standard-only axiom assertion. CI only runs on relevant PR paths or manual dispatch; there is no push trigger.

No main branch update, PR, external announcement, or claim of proven Lean declarations. Original AI-assisted source candidate.
