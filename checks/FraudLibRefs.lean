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
    unless body.getUsedConstants.contains target do
      throwError "absent direct reference from {source} to {target}"
    if ci.type.getUsedConstants.contains target then
      throwError "unexpected type reference to {target}"
    if body.getUsedConstants.contains ``LibLib.Ledger.merge then
      throwError "the import-only negative control failed"
    IO.println s!"compiledBody {source} -> {target}"
  IO.println "6 direct references. Negative import-only control passed."
