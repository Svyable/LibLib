-- SPDX-License-Identifier: 0BSD
module
import Lean
import all Lean.Environment
import all Lean.Util.CollectAxioms

/-!
Read-only experiment in a separate Lean process. Import the private views of
the pinned modules. Construct disposable copies by *deleting* imported names.
Never export these environments, add assumptions, rewrite expressions or use
unchecked declaration insertion. The standalone leanchecker run uses the
original, unmodified modules. This probe targets Lean 4.36.0.
-/
open Lean

private def omitOne (env : Kernel.Environment) (n : Name) : IO Kernel.Environment := do
  unless env.constants.map₁.contains n do
    throw <| IO.userError s!"no imported constant {n}"
  let copy := { env with
    constants := { env.constants with map₁ := env.constants.map₁.erase n }
    const2ModIdx := env.const2ModIdx.erase n }
  if (copy.find? n).isSome then throw <| IO.userError s!"omission failed: {n}"
  return copy

private def audit (env : Environment) (n : Name) : IO (Array String) := do
  let axs := CollectAxioms.runM env <| CollectAxioms.collectAndGet (fun _ _ => none) n
  for ax in axs do
    unless #[`propext, `Classical.choice, `Quot.sound].contains ax do
      throw <| IO.userError s!"{n} depends on {ax}"
  return axs.map toString

private def accepted (env : Kernel.Environment) (thm : TheoremVal) : IO Unit := do
  match env.addDeclCore 0 0 (.thmDecl thm) none with
  | .ok _ => pure ()
  | .error ex => throw <| IO.userError (← (ex.toMessageData {}).toString)

private def trial (env : Environment) (mod caller donor : Name) : IO Json := do
  let k := env.toKernelEnv
  let name := if (k.find? caller).isSome then caller else mkPrivateNameCore mod caller
  unless (env.getModuleIdx? mod).isSome && env.getModuleIdxFor? name == env.getModuleIdx? mod do
    throw <| IO.userError s!"wrong caller module for {name}"
  let some (.thmInfo c) := k.find? name | throw <| IO.userError s!"missing caller {name}"
  let some (.thmInfo d) := k.find? donor | throw <| IO.userError s!"missing donor {donor}"
  let control := `List.reverse_reverse
  let some controlInfo := k.find? control | throw <| IO.userError "missing control"
  let refs := c.value.getUsedConstants
  unless refs.contains donor && !c.type.getUsedConstants.contains donor do
    throw <| IO.userError s!"{donor} is not a direct proof-only reference in {name}: {refs}"
  if refs.contains control || c.type.getUsedConstants.contains control then
    throw <| IO.userError "control is referenced"
  -- Always take the target out before resubmitting its original TheoremVal.
  let base ← omitOne k name
  accepted base c
  let minus ← omitOne base donor
  unless (Kernel.check (.ofKernelEnv minus) {} c.type).isOk do
    throw <| IO.userError s!"target type no longer checks: {name}"
  match minus.addDeclCore 0 0 (.thmDecl c) none with
  | .error (.unknownConstant _ n) =>
    unless n == donor do throw <| IO.userError s!"wrong missing constant {n}"
  | .error ex => throw <| IO.userError (← (ex.toMessageData {}).toString)
  | .ok _ => throw <| IO.userError "proof survived removal"
  accepted (← omitOne base control) c
  accepted (← omitOne k name) c
  let axs ← audit env name
  let donorAxs ← audit env donor
  return Json.mkObj [
    ("caller", toJson name.toString), ("declaration", toJson donor.toString),
    ("proofHash64", toJson (toString (hash c.value))), ("typeHash64", toJson (toString (hash c.type))),
    ("donorTypeHash64", toJson (toString (hash d.type))),
    ("controlTypeHash64", toJson (toString (hash controlInfo.type))),
    ("axioms", toJson axs), ("donorAxioms", toJson donorAxs), ("direct", toJson true),
    ("baseline", toJson "pass"), ("removed", toJson "fail"), ("restored", toJson "pass"),
    ("control", toJson "pass"), ("controlName", toJson control.toString),
    ("errorKind", toJson "unknownConstant"), ("missing", toJson donor.toString),
    ("typeCheckedWithoutDonor", toJson true)]

public def main (args : List String) : IO Unit := do
  let mod :: pairs := args | throw <| IO.userError "expected module and caller donor pairs"
  unless !pairs.isEmpty && pairs.length % 2 == 0 do throw <| IO.userError "expected pairs"
  initSearchPath (← findSysroot)
  let env ← importModules #[{module := mod.toName}] {} 0
  for i in [:pairs.length / 2] do
    let row ← trial env mod.toName pairs[2*i]!.toName pairs[2*i+1]!.toName
    IO.println row.compress
