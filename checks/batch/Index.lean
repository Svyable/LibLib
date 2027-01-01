-- SPDX-License-Identifier: 0BSD
import LeanExport.Parse
import LibLib.Batch
open Lean LibLib.Batch

def readExport (path : String) : IO LeanExport.ExportedEnv := do
  let h ← IO.FS.Handle.mk path .read
  LeanExport.parseStream (IO.FS.Stream.ofHandle h)

def main (args : List String) : IO Unit := do
  let [a, b, ab] := args | throw (IO.userError "expected A B AB exports")
  let x ← readExport a
  let y ← readExport b
  let z ← readExport ab
  let key := fun n => (x.constMap.contains n, y.constMap.contains n)
  let idx := pack key z.constMap.keys
  for (mask, names) in idx do
    IO.println s!"{mask} {names.length}"
  let test := fun (mask : Bool × Bool) (r : Bool) => if r then mask.2 else mask.1
  for q in [[], [false], [true], [false,true]] do
    let selected := answer (fun s => q.any (test s)) idx
    let direct := match q with
      | [] => []
      | [false] => x.constMap.keys
      | [true] => y.constMap.keys
      | _ => z.constMap.keys
    let names := Std.HashSet.ofList selected
    unless selected.length == direct.length && direct.all names.contains &&
        cost (profile test idx) q == direct.length do
      throw (IO.userError "query mismatch")
    IO.println s!"{q} {selected.length}"
