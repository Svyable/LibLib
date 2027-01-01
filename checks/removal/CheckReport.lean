-- SPDX-License-Identifier: 0BSD
import Lean.Data.Json
import LibLib.Removal

/-!
Exercise the registry on the positive rows of the MEL pilot. The probe runs
all four tests on one TheoremVal. Its fingerprints are opaque registry keys.
Source pin validation and reproduction of the probe are separate checks.
-/
open Lean LibLib LibLib.Ledger

private def field (r : Json) (k : String) : Except String String := do
  let s ← r.getObjValAs? String k
  if s.isEmpty then throw s!"empty {k}"
  return s

private def trial (r : Json) (toolchain manifest : String) :
    Except String (RemovalTrial × List Evidence × String) := do
  let s := field r
  let scope ← s "scope"
  unless ["original-module", "named-example-narrow-imports"].contains scope do
    throw s!"unknown experiment scope {scope}"
  let head ← s "head"
  let lock := (toJson [manifest, head, scope, ← s "sourceSHA256"]).compress
  let mel : LibraryId := ⟨"github.com", "matheconlib", "matheconlib"⟩
  let caller : ArtifactId := ⟨mel, head, ← s "module", ← s "caller", toolchain, lock, ← s "typeHash64"⟩
  let donor : ArtifactId := ⟨mel, ← s "revision", ← s "donorModule", ← s "declaration",
    toolchain, lock, ← s "donorTypeHash64"⟩
  let other : ArtifactId := ⟨⟨"github.com", "leanprover", "lean4"⟩,
    "611c117bfaf7b7ae1cfcf246ce6fba31e8f509e9", "Init.Data.List.Lemmas", ← s "controlName",
    toolchain, lock, ← s "controlTypeHash64"⟩
  unless other.declaration == "List.reverse_reverse" && caller.declaration != donor.declaration &&
      (← r.getObjValAs? Bool "typeCheckedWithoutDonor") && (← s "errorKind") == "unknownConstant" do
    throw s!"wrong control or diagnostic for {caller.declaration}"
  let ref := s!"docs/reuse/removal.json#{head}/{caller.declaration}/{donor.declaration}"
  let observation : UseObservation := ⟨⟨⟨caller, donor⟩, "MEL pilot", ref⟩, .compiledBody, lock⟩
  let base : RemovalRun := ⟨caller, (toJson [lock, ← s "proofHash64"]).compress, [], .pass⟩
  let missing := { donor with declaration := ← s "missing" }
  let t : RemovalTrial := ⟨observation, base,
    {base with omitted := [donor], outcome := .missing missing}, base, other,
    {base with omitted := [other]}⟩
  let mut xs := []
  for (a, key) in [(caller, "axioms"), (donor, "donorAxioms")] do
    let axioms ← r.getObjValAs? (List String) key
    unless axioms.all (["propext", "Classical.choice", "Quot.sound"].contains ·) do
      throw s!"unexpected axiom for {a.declaration}"
    for kind in [EvidenceKind.build, .standardAxiomAudit, .kernelReplay] do
      xs := ⟨a, kind, "MEL pilot", ref⟩ :: xs
  unless validRemoval xs t do throw s!"invalid trial {ref}"
  return (t, xs, scope)

private def check (report : Json) : Except String String := do
  let toolchain ← field report "toolchain"
  let manifest ← field report "manifestSHA256"
  let rows ← report.getObjValAs? (Array Json) "rows"
  unless (← report.getObjValAs? Nat "schemaVersion") == 1 &&
      toolchain == "leanprover/lean4:v4.36.0" && 0 < rows.size && rows.size ≤ 12 do
    throw "unexpected MEL pilot version, toolchain or size"
  let mut ts := []
  let mut xs := []
  let mut original := 0
  for r in rows do
    let s := field r
    if (← s "baseline") == "pass" && (← s "removed") == "fail" &&
        (← s "restored") == "pass" && (← s "control") == "pass" &&
        (← r.getObjValAs? Bool "direct") && (← r.getObjValAs? Bool "replay") then
      let (t, es, scope) ← trial r toolchain manifest
      ts := t :: ts
      xs := es ++ xs
      if scope == "original-module" then original := original + 1
  let edges := removalEdges xs ts
  unless edges.length == ts.length do throw "duplicate or invalid removal edges"
  return s!"{edges.length}/{rows.size} exact MEL edges ({original} original, {ts.length - original} scoped)"

def main (args : List String) : IO Unit := do
  let [path] := args | throw <| IO.userError "expected removal report path"
  let report ← IO.ofExcept <| Json.parse (← IO.FS.readFile path)
  IO.println (← IO.ofExcept <| check report)
