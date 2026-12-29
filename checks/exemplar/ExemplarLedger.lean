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

def revision := "d37876326ca9b5c2621a6782eb97c4e8e6fbe2a2"
def dependencies := "bbde4f4fad427f3aa6b63f5e1d428c3d0119637f2b8fc10a077ea89ad03b5a45"
def verification := "https://github.com/Svyable/matheconlib/actions/runs/52596755851"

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
    "6dc87585202cd31070f88797e0523661b8ea3818d99333675e4b292fa0ddfeaa"
]

def bundle (a : ArtifactId) : List Evidence :=
  [.build, .standardAxiomAudit, .kernelReplay, .hostedCI].map fun kind =>
    ⟨a, kind, "Svyable/matheconlib · Exemplar welfare", verification⟩

def ledger := entries.flatMap bundle

set_option maxHeartbeats 2000000 in
example : entries.all (fun a => hasRequiredEvidence (bundle a) a &&
    hasKind (bundle a) a .hostedCI) = true := by decide

example : entries.length = 25 := by decide

def target := artifact "ExemplarPrivate" "coupled_exact" "71e4c1e81c467c5d372ebeed5c061b4e4b8c3eb0db40594e9ddc6a1cc79e5faa"

-- The four exact-key lookups below inspect up to 100 receipts.
set_option maxRecDepth 4096
set_option maxHeartbeats 2000000

example : hasRequiredEvidence ledger target = true := by decide
example : hasRequiredEvidence ledger { target with revision := "stale" } = false := by decide
example : hasRequiredEvidence ledger { target with signatureDigest := "different" } =
    false := by decide
example : hasRequiredEvidence ledger { target with dependencyDigest := "different" } =
    false := by decide

end ExemplarEvidence

