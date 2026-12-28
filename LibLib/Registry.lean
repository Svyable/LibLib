/-
Copyright (c) 2026 Sven Hardy Benson.
SPDX-License-Identifier: 0BSD
-/
import Std

/-!
# Exact-key evidence register

LibLib's register is deliberately independent of project-specific theorem APIs.
A library identity is supplied by a canonical repository authority, owner, and
repository name. An artifact is bound to an immutable revision, declaration,
Lean toolchain and dependency environment digest. The identifiers are opaque
tokens: normalization, cryptographic hash validation, repository ownership,
and trust in attestation issuers are external obligations.

The register records claims about evidence, not new mathematical proofs.
Merging receipts preserves the union without duplicate exact receipts.
A receipt for one revision or dependency environment does not count for
another. A complete receipt bundle is a workflow gate, not a proof checker.
-/

namespace LibLib

/-- Repository coordinates, normalized by the submitting registry adapter. -/
structure LibraryId where
  authority : String
  owner : String
  repository : String
  deriving DecidableEq, Repr

/-- Exact declaration coordinates. The dependency digest distinguishes otherwise
identical source evaluated in another import environment. -/
structure ArtifactId where
  library : LibraryId
  revision : String
  moduleName : String
  declaration : String
  toolchain : String
  dependencyDigest : String
  signatureDigest : String
  deriving DecidableEq, Repr

/-- Evidence kinds are distinct obligations, not interchangeable status strings. -/
inductive EvidenceKind where
  | build
  | standardAxiomAudit
  | kernelReplay
  | hostedCI
  deriving DecidableEq, Repr

/-- A claimed receipt explicitly binds one exact artifact, kind, issuer and receipt reference.
Repeats of the entire record are duplicates; a changed issuer or reference is distinct. -/
structure Evidence where
  artifact : ArtifactId
  kind : EvidenceKind
  issuer : String
  reference : String
  deriving DecidableEq, Repr

namespace Ledger

/-- Insert a value only if the exact value is not already present. -/
def insertUnique {α : Type} [DecidableEq α] (x : α) (xs : List α) : List α :=
  if x ∈ xs then xs else x :: xs

/-- Unique insertion preserves exactly the intended underlying set. -/
theorem mem_insertUnique {α : Type} [DecidableEq α] (x y : α) (xs : List α) :
    y ∈ insertUnique x xs ↔ y = x ∨ y ∈ xs := by
  unfold insertUnique
  by_cases h : x ∈ xs
  · simp only [h, ↓reduceIte]
    constructor
    · exact Or.inr
    · intro hh
      rcases hh with rfl | hh
      · exact h
      · exact hh
  · simp only [h, ↓reduceIte, List.mem_cons]

/-- Unique insertion preserves duplicate-freeness. -/
theorem nodup_insertUnique {α : Type} [DecidableEq α] (x : α) (xs : List α)
    (hxs : xs.Nodup) : (insertUnique x xs).Nodup := by
  unfold insertUnique
  by_cases h : x ∈ xs
  · simpa [h] using hxs
  · simp [h, hxs]

/-- Remove repeated values; the ordering is an implementation detail. -/
def dedup {α : Type} [DecidableEq α] : List α → List α
  | [] => []
  | x :: xs => insertUnique x (dedup xs)

/-- Deduplication never loses or invents a distinct evidence record. -/
theorem mem_dedup {α : Type} [DecidableEq α] (x : α) (xs : List α) :
    x ∈ dedup xs ↔ x ∈ xs := by
  induction xs with
  | nil => simp [dedup]
  | cons a xs ih => rw [dedup, mem_insertUnique, ih, List.mem_cons]

/-- Deduplication actually eliminates repeated records. -/
theorem dedup_nodup {α : Type} [DecidableEq α] (xs : List α) :
    (dedup xs).Nodup := by
  induction xs with
  | nil => simp [dedup]
  | cons x xs ih =>
    exact nodup_insertUnique x (dedup xs) ih

/-- Merge two ledgers without counting the same exact receipt twice. -/
def merge (a b : List Evidence) : List Evidence :=
  dedup (a ++ b)

/-- The merged ledger contains exactly the union of its inputs. -/
theorem mem_merge (e : Evidence) (a b : List Evidence) :
    e ∈ merge a b ↔ e ∈ a ∨ e ∈ b := by
  rw [merge, mem_dedup, List.mem_append]

/-- A merged ledger has no duplicate evidence records, including duplicates within either input. -/
theorem merge_nodup (a b : List Evidence) : (merge a b).Nodup :=
  dedup_nodup (a ++ b)

/-- The registry compares ledgers by membership rather than arbitrary list ordering. -/
def Equivalent (a b : List Evidence) : Prop :=
  ∀ e, e ∈ a ↔ e ∈ b

/-- Federation is commutative up to evidence membership. -/
theorem merge_comm (a b : List Evidence) : Equivalent (merge a b) (merge b a) := by
  intro e
  simp only [mem_merge]
  exact or_comm

/-- Federation is associative up to evidence membership. -/
theorem merge_assoc (a b c : List Evidence) :
    Equivalent (merge (merge a b) c) (merge a (merge b c)) := by
  intro e
  simp only [mem_merge, or_assoc]

/-- Reimporting the same ledger adds no distinct evidence. -/
theorem merge_idem (a : List Evidence) : Equivalent (merge a a) a := by
  intro e
  simp only [mem_merge, or_self]

/-- A receipt covers an exact artifact and one kind. -/
def Covers (xs : List Evidence) (a : ArtifactId) (k : EvidenceKind) : Prop :=
  ∃ e, e ∈ xs ∧ e.artifact = a ∧ e.kind = k

/-- Executable exact-key lookup. -/
def hasKind : List Evidence → ArtifactId → EvidenceKind → Bool
  | [], _, _ => false
  | e :: es, a, k =>
      if e.artifact = a ∧ e.kind = k then true else hasKind es a k

/-- The executable lookup and actual ledger membership agree. -/
theorem hasKind_iff (xs : List Evidence) (a : ArtifactId) (k : EvidenceKind) :
    hasKind xs a k = true ↔ Covers xs a k := by
  induction xs with
  | nil => simp [hasKind, Covers]
  | cons e es ih =>
    constructor
    · intro hh
      by_cases h : e.artifact = a ∧ e.kind = k
      · exact ⟨e, by simp, h.1, h.2⟩
      · have ht : hasKind es a k = true := by simpa [hasKind, h] using hh
        obtain ⟨v, hv, ha, hk⟩ := ih.mp ht
        exact ⟨v, List.mem_cons.mpr (Or.inr hv), ha, hk⟩
    · rintro ⟨v, hv, ha, hk⟩
      rcases List.mem_cons.mp hv with rfl | hv
      · simp [hasKind, ha, hk]
      · have ht := ih.mpr ⟨v, hv, ha, hk⟩
        by_cases h : e.artifact = a ∧ e.kind = k
        · simp [hasKind, h]
        · simpa [hasKind, h] using ht

/-- Coverage under federation is exactly the disjunction of input coverage. -/
theorem covers_merge (a b : List Evidence) (id : ArtifactId) (k : EvidenceKind) :
    Covers (merge a b) id k ↔ Covers a id k ∨ Covers b id k := by
  constructor
  · rintro ⟨e, he, ha, hk⟩
    rcases (mem_merge e a b).mp he with h | h
    · exact Or.inl ⟨e, h, ha, hk⟩
    · exact Or.inr ⟨e, h, ha, hk⟩
  · rintro (⟨e, he, ha, hk⟩ | ⟨e, he, ha, hk⟩)
    · exact ⟨e, (mem_merge e a b).mpr (Or.inl he), ha, hk⟩
    · exact ⟨e, (mem_merge e a b).mpr (Or.inr he), ha, hk⟩

/-- If every receipt names another artifact, the requested kind is not covered. -/
theorem not_covers_of_artifact_ne (xs : List Evidence) (id : ArtifactId) (k : EvidenceKind)
    (h : ∀ e, e ∈ xs → e.artifact ≠ id) : ¬ Covers xs id k := by
  rintro ⟨e, he, ha, _⟩
  exact h e he ha

/-- The workflow's three distinct required local evidence claims. Hosted CI remains separate. -/
def HasRequiredEvidence (xs : List Evidence) (a : ArtifactId) : Prop :=
  Covers xs a .build ∧ Covers xs a .standardAxiomAudit ∧ Covers xs a .kernelReplay

/-- Executable workflow completeness check. It does not authenticate claims. -/
def hasRequiredEvidence (xs : List Evidence) (a : ArtifactId) : Bool :=
  hasKind xs a .build && (hasKind xs a .standardAxiomAudit && hasKind xs a .kernelReplay)

/-- The executable gate is equivalent to the presence of all three exact claims. -/
theorem hasRequiredEvidence_iff (xs : List Evidence) (a : ArtifactId) :
    hasRequiredEvidence xs a = true ↔ HasRequiredEvidence xs a := by
  simp only [hasRequiredEvidence, HasRequiredEvidence, Bool.and_eq_true_iff, hasKind_iff]

/-- A complete ledger remains complete when another ledger is merged. -/
theorem required_merge_left (xs ys : List Evidence) (a : ArtifactId)
    (h : HasRequiredEvidence xs a) : HasRequiredEvidence (merge xs ys) a :=
  ⟨(covers_merge xs ys a .build).mpr (Or.inl h.1),
    (covers_merge xs ys a .standardAxiomAudit).mpr (Or.inl h.2.1),
    (covers_merge xs ys a .kernelReplay).mpr (Or.inl h.2.2)⟩

/-- Complementary evidence can assemble a complete bundle only for the same exact artifact. -/
theorem required_merge_split (xs ys : List Evidence) (a : ArtifactId)
    (hb : Covers xs a .build) (ha : Covers ys a .standardAxiomAudit)
    (hr : Covers ys a .kernelReplay) : HasRequiredEvidence (merge xs ys) a :=
  ⟨(covers_merge xs ys a .build).mpr (Or.inl hb),
    (covers_merge xs ys a .standardAxiomAudit).mpr (Or.inr ha),
    (covers_merge xs ys a .kernelReplay).mpr (Or.inr hr)⟩

/-- Completeness after federation depends on three exact kinds, each of which
may come from either input. Evidence belonging to another artifact cannot qualify. -/
theorem required_merge_iff (xs ys : List Evidence) (a : ArtifactId) :
    HasRequiredEvidence (merge xs ys) a ↔
      (Covers xs a .build ∨ Covers ys a .build) ∧
      (Covers xs a .standardAxiomAudit ∨ Covers ys a .standardAxiomAudit) ∧
      (Covers xs a .kernelReplay ∨ Covers ys a .kernelReplay) := by
  simp only [HasRequiredEvidence, covers_merge]

end Ledger

/-- Exact dependency edge: the caller declaration claims direct use of the callee declaration.
A different exact revision of either endpoint yields a different edge. -/
structure ReuseEdge where
  caller : ArtifactId
  callee : ArtifactId
  deriving DecidableEq, Repr

/-- Claimed direct-use receipt from a source index or verification adapter. -/
structure ReuseReceipt where
  edge : ReuseEdge
  issuer : String
  reference : String
  deriving DecidableEq, Repr

namespace Ledger

/-- Count distinct claimed exact reuse edges, not repeated citations or receipt issuers. -/
def distinctReuseEdges (rs : List ReuseReceipt) : List ReuseEdge :=
  dedup (rs.map ReuseReceipt.edge)

/-- Every distinct edge has an actual claiming record, and no claimed edge is lost. -/
theorem mem_distinctReuseEdges (rs : List ReuseReceipt) (e : ReuseEdge) :
    e ∈ distinctReuseEdges rs ↔ ∃ w, w ∈ rs ∧ w.edge = e := by
  rw [distinctReuseEdges, mem_dedup, List.mem_map]

/-- Distinct reuse has no duplicates even when many reports cite the same edge. -/
theorem distinctReuseEdges_nodup (rs : List ReuseReceipt) :
    (distinctReuseEdges rs).Nodup :=
  dedup_nodup (rs.map ReuseReceipt.edge)

/-- Merging claiming records cannot invent an edge absent from both inputs. -/
theorem distinctReuseEdges_append (a b : List ReuseReceipt) (e : ReuseEdge) :
    e ∈ distinctReuseEdges (a ++ b) ↔
      e ∈ distinctReuseEdges a ∨ e ∈ distinctReuseEdges b := by
  simp only [mem_distinctReuseEdges, List.mem_append]
  constructor
  · rintro ⟨r, h, hr⟩
    exact h.elim (fun h ↦ Or.inl ⟨r, h, hr⟩) (fun h ↦ Or.inr ⟨r, h, hr⟩)
  · rintro (⟨r, hr, he⟩ | ⟨r, hr, he⟩)
    · exact ⟨r, Or.inl hr, he⟩
    · exact ⟨r, Or.inr hr, he⟩

/-- Cross-repository reuse bundle, a workflow gate for a claimed direct-use edge.
Different repository coordinates do not establish independent human authorship;
a fork can satisfy the repository difference. -/
def HasCrossRepositoryReuseBundle (xs : List Evidence) (rs : List ReuseReceipt)
    (e : ReuseEdge) : Prop :=
  e.caller.library ≠ e.callee.library ∧ e ∈ distinctReuseEdges rs ∧
    HasRequiredEvidence xs e.caller ∧ HasRequiredEvidence xs e.callee

/-- A same-repository citation cannot satisfy the cross-repository gate. -/
theorem not_crossRepositoryReuse_of_same_library (xs : List Evidence) (rs : List ReuseReceipt)
    (e : ReuseEdge) (h : e.caller.library = e.callee.library) :
    ¬ HasCrossRepositoryReuseBundle xs rs e := by
  intro hb
  exact hb.1 h

/-- Federation preserves a previously complete cross-repository reuse bundle. -/
theorem crossRepositoryReuse_merge_left (xs ys : List Evidence) (rs ss : List ReuseReceipt)
    (e : ReuseEdge) (h : HasCrossRepositoryReuseBundle xs rs e) :
    HasCrossRepositoryReuseBundle (merge xs ys) (rs ++ ss) e :=
  ⟨h.1, (distinctReuseEdges_append rs ss e).mpr (Or.inl h.2.1),
    required_merge_left xs ys e.caller h.2.2.1,
    required_merge_left xs ys e.callee h.2.2.2⟩

end Ledger
end LibLib
