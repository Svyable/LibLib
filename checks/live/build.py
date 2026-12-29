"""Generate an instrumented reader from the installed Apache-2.0 Lean 4.36 source."""
import hashlib, pathlib, subprocess
src = pathlib.Path(subprocess.check_output(['lean','--print-prefix'], text=True).strip()) / 'src/lean/LeanExport/Parse.lean'
assert hashlib.sha256(src.read_bytes()).hexdigest() == '93eb2df13abd809e8ec040acc544d0030a01024cd47e7d2c27455f8debb97972'
s = src.read_text().replace('\nmodule\n','\n').replace('public ', '').replace('namespace LeanExport','namespace LiveExport').replace('end LeanExport','end LiveExport').replace('import Lean.Data.Json.Parser','import Lean.Data.Json.Parser\nimport Lean.Replay')
s = s.replace('structure State where','''structure State where
  flags : Option ByteArray := none
  step : Nat := 0
  nextId : Nat := 0
  peak : Nat := 0''')
i = s.index('@[inline]\ndef getExpr')
j = s.index('@[inline]\ndef getRecursorRule',i)
s = s[:i] + '''-- Modified for LibLib. A flag controls only retention. It can never supply a value.
def release : M Bool := do
  let some flags := (← get).flags | return false
  let i := (← get).step
  if h : i < flags.size then
    modify fun s => { s with step := i+1 }
    return flags[i] != 0
  else fail "short eviction plan"

def getExpr (eidx : Nat) : M Lean.Expr := do
  let some e := (← get).exprMap[eidx]? | fail s!"Expr not found {eidx}"
  if ← release then
    modify fun s => { s with exprMap := s.exprMap.erase eidx }
  return e

def addExpr (eidx : Nat) (e : Lean.Expr) : M Unit := do
  unless (← get).nextId == eidx do fail "expected dense fresh expression IDs"
  let dead ← release
  if dead then
    modify fun s => { s with nextId := eidx+1 }
  else
    modify fun s => { s with nextId := eidx+1, peak := max s.peak (s.exprMap.size + 1) }
    modify fun s => { s with exprMap := s.exprMap.insert eidx e }

''' + s[j:]
s += '''
open Lean LiveExport
def readMap (path : String) (flags : Option ByteArray) : IO (Std.HashMap Name ConstantInfo) := do
  let handle ← IO.FS.Handle.mk path .read
  let (_, s) ← StateT.run Parse.parseFile {stream := IO.FS.Stream.ofHandle handle, flags}
  if let some f := flags then
    unless s.step == f.size && s.exprMap.isEmpty do throw (IO.userError "incomplete plan")
  IO.println s!"expressions={s.nextId} peak={s.peak} constants={s.constMap.size}"
  return s.constMap

def main (args : List String) : IO Unit := do
  let path :: rest := args | throw (IO.userError "missing export")
  let flags ← match rest with
    | [] => pure none
    | [plan] => some <$> IO.FS.readBinFile plan
    | _ => throw (IO.userError "expected export [plan]")
  let m ← readMap path flags
  for (name, ci) in m.toList do
    if ci.isUnsafe || ci.isPartial then throw (IO.userError s!"skipped constant {name}")
    if ci.isAxiom && ![\u0060propext, \u0060Classical.choice, \u0060Quot.sound].contains name then
      throw (IO.userError s!"unexpected axiom {name}")
  discard <| (← mkEmptyEnvironment).toKernelEnv.replay m
  IO.println "kernel replay passed"
'''
pathlib.Path('Reader.lean').write_text(s)
