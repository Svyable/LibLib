/-
Copyright (c) 2026 Sven Hardy Benson.
SPDX-License-Identifier: 0BSD
-/
import LibLib.Registry

/-! # Synthetic registry regressions

All repository identities, revisions and receipt references below are fictional.
They test structural correctness without asserting that external artifacts exist or are verified.
-/

namespace LibLibTest.Registry

open LibLib LibLib.Ledger

def cropLib : LibraryId := ⟨"example.invalid", "demo", "CropExample"⟩
def powerLib : LibraryId := ⟨"example.invalid", "demo", "PowerExample"⟩
def crop : ArtifactId :=
  ⟨cropLib, "revision-A", "Crop.Example", "demo", "4.36.0", "env-A", "type-A"⟩
def cropNew : ArtifactId := { crop with revision := "revision-B" }
def cropNewEnv : ArtifactId := { crop with dependencyDigest := "env-B" }
def cropNewType : ArtifactId := { crop with signatureDigest := "type-B" }
def power : ArtifactId :=
  ⟨powerLib, "revision-P", "Power.Example", "client", "4.36.0", "env-P", "type-P"⟩

def receipt (a : ArtifactId) (k : EvidenceKind) (reference : String) : Evidence :=
  ⟨a, k, "synthetic-checker", reference⟩

def build : Evidence := receipt crop .build "build-1"
def audit : Evidence := receipt crop .standardAxiomAudit "audit-1"
def replay : Evidence := receipt crop .kernelReplay "replay-1"
def allClaims : List Evidence := [build, audit, replay]

/-- Reimporting the same receipt does not increase its count. -/
theorem duplicate_receipt_count :
    (merge [build, build] [build, audit, audit]).length = 2 := by decide

/-- Complementary ledgers assemble the three exact required evidence kinds. -/
theorem exact_bundle :
    HasRequiredEvidence (merge [build, build] [audit, replay]) crop :=
  (hasRequiredEvidence_iff _ _).mp (by decide)

/-- A kernel replay for another commit does not complete the old proof bundle. -/
theorem stale_revision_fails :
    hasRequiredEvidence [build, audit, receipt cropNew .kernelReplay "replay-new"] crop =
      false := by decide

/-- Matching the source revision is insufficient when the dependencies differ. -/
theorem wrong_environment_fails :
    hasRequiredEvidence [build, audit, receipt cropNewEnv .kernelReplay "replay-other"] crop =
      false := by decide

/-- A changed theorem signature also separates exact artifact identity. -/
theorem wrong_signature_fails :
    hasRequiredEvidence [build, audit, receipt cropNewType .kernelReplay "replay-type"] crop =
      false := by decide

/-- A hosted workflow claim cannot substitute for the local kernel replay claim. -/
theorem hosted_is_not_replay :
    hasRequiredEvidence [build, audit, receipt crop .hostedCI "ci"] crop = false := by decide

def claimedEdge : ReuseEdge := ⟨power, crop⟩
def firstClaim : ReuseReceipt := ⟨claimedEdge, "synthetic-indexer", "cite-1"⟩
def secondClaim : ReuseReceipt := ⟨claimedEdge, "synthetic-different-indexer", "cite-2"⟩

/-- Two potentially independent reports of an identical edge are one distinct edge. -/
theorem repeated_edge_once :
    (distinctReuseEdges [firstClaim, secondClaim, firstClaim]).length = 1 := by decide

/-- Two revisions of a reused theorem are different exact edges. -/
theorem changed_edge_is_distinct :
    (distinctReuseEdges [firstClaim, ⟨⟨power, cropNew⟩, "demo", "cite-3"⟩]).length = 2 :=
  by decide

def powerClaims : List Evidence :=
  [receipt power .build "pb", receipt power .standardAxiomAudit "pa",
    receipt power .kernelReplay "pr"]

/-- A synthetic cross-repository bundle needs a direct-use claim plus both exact proof bundles. -/
theorem complete_cross_repository_bundle :
    HasCrossRepositoryReuseBundle (merge allClaims powerClaims)
      [firstClaim, secondClaim] claimedEdge := by
  refine ⟨by decide, by decide, ?_, ?_⟩
  · exact (hasRequiredEvidence_iff _ _).mp (by decide)
  · exact (hasRequiredEvidence_iff _ _).mp (by decide)

/-- Internal reuse cannot be represented as cross-repository adoption. -/
theorem internal_not_cross_repository :
    ¬ HasCrossRepositoryReuseBundle allClaims [⟨⟨crop, cropNew⟩, "demo", "inside"⟩]
      ⟨crop, cropNew⟩ :=
  not_crossRepositoryReuse_of_same_library _ _ _ rfl

end LibLibTest.Registry
