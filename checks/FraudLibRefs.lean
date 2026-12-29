import Lean
import FindingLedger
import Funding

/- Inspect a compiled consumer. A matching import alone cannot satisfy a body check. -/
open Lean Elab Command
run_cmd do
  let env ← getEnv
  let edges := [
    (``FraudLib.Funding.visible, ``LibLib.Ledger.dedup),
    (``FraudLib.Funding.mem_visible, ``LibLib.Ledger.mem_dedup),
    (``FraudLib.Funding.visible_nodup, ``LibLib.Ledger.dedup_nodup),
    (``FraudLib.PaperLedger.papers, ``LibLib.Ledger.dedup),
    (``FraudLib.PaperLedger.mem_papers, ``LibLib.Ledger.mem_dedup),
    (``FraudLib.PaperLedger.papers_nodup, ``LibLib.Ledger.dedup_nodup)]
  for (source, target) in edges do
    let some ci := env.find? source | throwError "missing consumer {source}"
    let some body := ci.value? (allowOpaque := true) | throwError "no compiled body {source}"
    if ci.type.getUsedConstants.contains target then
      throwError "unexpected type reference to {target}"
    if body.getUsedConstants.contains ``LibLib.Ledger.merge then
      throwError "the import-only negative control failed"
    if body.getUsedConstants.contains target then
      IO.println s!"compiledBody {source} -> {target}"
    else
      -- The simplifier can put part of mem_visible into a private proof in Funding.
      unless source == ``FraudLib.Funding.mem_visible do
        throwError "absent direct reference from {source} to {target}"
      let some idx := env.getModuleIdxFor? source | throwError "missing source module"
      let mut paths := #[(source, toString source)]
      let mut found := false
      for _ in [:4] do
        let mut nextPaths := #[]
        for (n, path) in paths do
          let some decl := env.find? n | continue
          let some proof := decl.value? (allowOpaque := true) | continue
          for dep in proof.getUsedConstants do
            if dep == ``LibLib.Ledger.merge then
              throwError "negative control used in {n}"
            if dep == target then
              IO.println s!"compiledBodyPath {path} -> {dep}"
              found := true
            else if env.getModuleIdxFor? dep == some idx then
              nextPaths := nextPaths.push (dep, path ++ " -> " ++ toString dep)
        if found then break
        paths := nextPaths
      unless found do
        throwError "missing compiled proof path from {source} to {target}"
  IO.println "6 compiled uses. Negative import-only control passed."
