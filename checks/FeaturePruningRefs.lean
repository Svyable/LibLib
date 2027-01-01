import Lean
import MathEconLibExamples.Decision.FeaturePruning

/- Match only proof-body references. A module import or statement is insufficient. -/
open Lean Elab Command MathEconLib.Probability
open MathEconLib.Examples.Decision.FeaturePruning
run_cmd do
  let env ← getEnv
  let edges := [
    (``loss_eq_zero_iff, ``FinDist.eq_expect_of_pmf_pos_of_forall_le_expect),
    (``loss_eq_zero_iff, ``FinDist.expect_mono_of_support),
    (``loss_le_exposure, ``FinDist.expect_sub),
    (``aggregate, ``FinDist.expect_mono),
    (``sharp_envelope, ``loss_le_exposure)]
  for (source, target) in edges do
    let some ci := env.find? source | throwError "missing consumer {source}"
    let some body := ci.value? (allowOpaque := true) | throwError "no compiled body {source}"
    unless body.getUsedConstants.contains target do
      throwError "absent direct reference from {source} to {target}"
    if ci.type.getUsedConstants.contains target then
      throwError "unexpected type reference to {target}"
    if body.getUsedConstants.contains ``FinDist.expect_pure then
      throwError "import-only control failed"
    IO.println s!"compiledBody {source} -> {target}"
  IO.println "Five direct references. Negative import-only control passed."
