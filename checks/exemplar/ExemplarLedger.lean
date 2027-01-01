/-
Copyright (c) 2026 Sven Hardy Benson.
SPDX-License-Identifier: 0BSD
-/
import LibLib.Registry

/-!
# Multiple-exemplar welfare receipts

These receipts refer to the submitted fork revision. The ledger checks the
presence and identity of claims. The external links and source pins in the
manifest supply their provenance. This creates no Palomar or merge record.
-/

namespace ExemplarEvidence
open LibLib LibLib.Ledger

def revision := "390e45bf946dae4c51833be3f706a4c8235e330f"
def dependencies := "bbde4f4fad427f3aa6b63f5e1d428c3d0119637f2b8fc10a077ea89ad03b5a45"
def verification := "https://github.com/Svyable/matheconlib/actions/runs/52600480191"

def artifact (modName decl digest : String) : ArtifactId :=
  ⟨⟨"github.com", "Svyable", "matheconlib"⟩, revision,
    "MathEconLibExamples.Decision." ++ modName,
    "MathEconLib.Examples.Decision.Exemplar." ++ decl, "leanprover/lean4:v4.36.0",
    dependencies, digest⟩

def entries : List ArtifactId := [
  artifact "Exemplar" "score_nonneg"
    "b9a9c1329b7edb0e787cab181972ca279ff891d17d1a4699540e8feea0ae10de",
  artifact "Exemplar" "focus_wins"
    "128cd97b0781a2969d57e291b5303d341ca7a589498e3dba1c8e510a350c053d",
  artifact "Exemplar" "guarantee"
    "f3a99b7a299ee6d79c1c73ca71d66ecbf7ba42bf8ca0aee7434a4f1c067aea4d",
  artifact "Exemplar" "focus_products"
    "63cc376905ff8c3afd0af782996cc91ea3ba70b4e5a274aa3e99d2ea2a50a419",
  artifact "Exemplar" "shared_guarantee"
    "3fd34044657bd986f9d3a13d03278e844142a79376d1ed365f435629047c7755",
  artifact "ExemplarPanel" "panel_iff"
    "0bf85652c05f1780ce2130460d28d2160e8ab276059b10e70aacca1758ca2d74",
  artifact "ExemplarPanel" "panel_score"
    "2b62128aeff7c8c86cf97a90a046732860c516abb31181d223a6bbb778bdb523",
  artifact "ExemplarPanel" "free_count"
    "cf8ff01791b727cc365ec3432fa672fb44537109226f63792da70d62431a1f00",
  artifact "ExemplarPanel" "missed_le_leak"
    "d7e2e7a9c8e5c96e6bcaf7a1b382b8f884b119d60e1ea394c930519c9e92be8b",
  artifact "ExemplarPanel" "other_bound"
    "593831b3ee3982c5acf55674a777d01a6e4a7b469768c834f8665d9f3de88678",
  artifact "ExemplarPanel" "panel_bound"
    "081ceb4f51277052c4b6e846d7f4015e523b2ded277793316a6e62b03a70b960",
  artifact "ExemplarSharp" "panel_attained"
    "936084447595413109ad11ac8dc2c1c0f900f285604f0787f32bfb024714e82d",
  artifact "ExemplarSharp" "uniform_value"
    "1f259ac3e42e7b8782da89e138664774618eac1de062a1477c7ca6ddb5c03797",
  artifact "ExemplarSharp" "sharp"
    "37a6d65eeca52c8fed656d8c225ac22b757deaabf3c2e6902c6f41441523554e",
  artifact "ExemplarSharp" "expected_sharp"
    "9f0e63162c9fc7167cc0a04506f9dc99b84aff28556c3f0c3c7a44490a0563d1",
  artifact "ExemplarPrivate" "coupled_private"
    "3081fd9ba3e6cdda5c22bd989429c4dd5a82cb122f74f4e85690b2465b20d5ee",
  artifact "ExemplarPrivate" "coupled_iff"
    "311bb1ea7f998b3f38cdff0b00d1a0734ae6bb606ebde4a18f28abf74b1d75a5",
  artifact "ExemplarPrivate" "coupled_score"
    "e54d2c11d3045ab8cf33c7ee652c2425417ba05598e8804e2a698318c67d8fbc",
  artifact "ExemplarPrivate" "private_full"
    "863be95fcff06cca67798f2647bcff9f33a4129e63211434e98370fdbb526bb2",
  artifact "ExemplarPrivate" "missed_diagonal"
    "d9a1245024e4b413c4f0f77dc33f121c468c62e939381d7cec4e12a7e62d1752",
  artifact "ExemplarPrivate" "coupled_bound"
    "293852e0af5c0b2e41a4b5cf4860f4191ea2017568e9e205e11eec9a4852259e",
  artifact "ExemplarPrivate" "protect"
    "d92b85bc542ddaa6ef541c588432d7278acbbc8f566c47129c357ac62912a572",
  artifact "ExemplarPrivate" "private_bound"
    "af35bccb42de212caf4ee48d8109e42c277eebc6058d911e2c3a508f6adc2682",
  artifact "ExemplarPrivate" "coupled_exact"
    "71e4c1e81c467c5d372ebeed5c061b4e4b8c3eb0db40594e9ddc6a1cc79e5faa",
  artifact "ExemplarPrivate" "hits_value"
    "6dc87585202cd31070f88797e0523661b8ea3818d99333675e4b292fa0ddfeaa",
  artifact "ExemplarOverlap" "overlap_iff"
    "9c87ea075552eb4019a199ff87e99bad4b8d412ccda5395bc6a94745f1b480e1",
  artifact "ExemplarOverlap" "overlap_score"
    "5af417f8c9a9631e7d0da4470bbf080106966e86f3938382bb38fa9aa6f93807",
  artifact "ExemplarOverlap" "overlap_opposition"
    "cc733e806497d776bdc6fdb8c24552f0f6edb2592c5f25cd16a4c7cf992c9599",
  artifact "ExemplarOverlap" "overlap_wins"
    "8783917089ec9f2a975cee9698d2eeceba21128c0745e4fb866ada70f32d4cbc",
  artifact "ExemplarOverlap" "overlap_necessary"
    "fa39df322ec48b5d97abfbd609eaa654006598474f0b38099c97ccedbe5c7ea7",
  artifact "ExemplarOverlap" "rival_ne"
    "04895f5e258eca28a627f9366600436841d2735ffc20eca78a9ebd9498376e26",
  artifact "ExemplarOverlap" "overlap_feasible"
    "1775e6583fcc7a2d3697e447d5bb582cce42fd344707ca9973ba91af4210e8b2",
  artifact "ExemplarOverlap" "score_term"
    "192a4e87dba4949521d4dcf99af8739fef872c97782d0bc2c9a298ed5f86f207",
  artifact "ExemplarOverlap" "decisive_perfect"
    "b8817ad4df2a9d5841cfd43dc1593ab1581c7d6ed356563456b76585e25630c2",
  artifact "ExemplarOverlap" "margin_slack"
    "164fb33b2f2f23b536b305249542411c532c6276ec643705cf31be84f49be989",
  artifact "ExemplarOverlap" "decisive_sufficient"
    "40d81ada9f343444c0adb55683f7783e952ea703502ad646220db0cf4cb56a04",
  artifact "ExemplarOverlap" "overlap_exact"
    "e2bec65a329b5f763436b7fd3e9ebecc0d598956a62cc354ac48f5655d3b98a2",
  artifact "ExemplarOverlap" "overlap_welfare"
    "2ac2a390abaf8927cff45f93bf8a91d940ee90e505ae8a74ba790f340b88e515"
]

def bundle (a : ArtifactId) : List Evidence :=
  [.build, .standardAxiomAudit, .kernelReplay, .hostedCI].map fun kind =>
    ⟨a, kind, "Svyable/matheconlib · Exemplar welfare", verification⟩

def ledger := entries.flatMap bundle

/-- Every exact receipt kind in a bundle comes from its named declaration. -/
theorem bundled_iff (xs : List ArtifactId) (a : ArtifactId) (k : EvidenceKind)
    (hk : k ∈ [EvidenceKind.build, .standardAxiomAudit, .kernelReplay, .hostedCI]) :
    Covers (xs.flatMap bundle) a k ↔ a ∈ xs := by
  constructor
  · rintro ⟨e, he, ha, _⟩
    obtain ⟨b, hb, h⟩ := List.mem_flatMap.mp he
    obtain ⟨i, _, rfl⟩ := List.mem_map.mp h
    change b = a at ha
    exact ha ▸ hb
  · intro h
    refine ⟨⟨a, k, "Svyable/matheconlib · Exemplar welfare", verification⟩, ?_, rfl, rfl⟩
    exact List.mem_flatMap.mpr ⟨a, h, List.mem_map.mpr ⟨k, hk, rfl⟩⟩

theorem exact_iff (a : ArtifactId) :
    hasRequiredEvidence ledger a = true ↔ a ∈ entries := by
  rw [hasRequiredEvidence_iff, HasRequiredEvidence, ledger,
    bundled_iff entries a .build (by simp),
    bundled_iff entries a .standardAxiomAudit (by simp),
    bundled_iff entries a .kernelReplay (by simp)]
  simp

example (a : ArtifactId) (ha : a ∈ entries) :
    hasRequiredEvidence ledger a = true ∧ hasKind ledger a .hostedCI = true :=
  ⟨(exact_iff a).mpr ha, (hasKind_iff _ _ _).mpr
    ((bundled_iff entries a .hostedCI (by simp)).mpr ha)⟩

example : entries.length = 38 := by decide

def target := artifact "ExemplarOverlap" "overlap_exact" "e2bec65a329b5f763436b7fd3e9ebecc0d598956a62cc354ac48f5655d3b98a2"

example : hasRequiredEvidence ledger target = true := (exact_iff target).mpr (by decide)

theorem reject (a : ArtifactId) (h : a ∉ entries) : hasRequiredEvidence ledger a = false := by
  cases eq : hasRequiredEvidence ledger a with
  | false => rfl
  | true => exact (h ((exact_iff a).mp eq)).elim

example : hasRequiredEvidence ledger { target with revision := "stale" } = false :=
  reject _ (by decide)
example : hasRequiredEvidence ledger { target with signatureDigest := "different" } =
    false := reject _ (by decide)
example : hasRequiredEvidence ledger { target with dependencyDigest := "different" } =
    false := reject _ (by decide)

end ExemplarEvidence
