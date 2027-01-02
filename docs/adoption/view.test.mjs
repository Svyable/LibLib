// SPDX-License-Identifier: 0BSD
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {renderBoard} from "./view.mjs";
const pilot = JSON.parse(readFileSync(new URL("../reuse/pilot.json", import.meta.url)));
const ext = JSON.parse(readFileSync(new URL("./receipts.json", import.meta.url)));
const html = renderBoard(pilot, ext);
for (const t of [
  "<strong>32</strong><span>Reuse receipts · L4 dependency verified",
  "<strong>0</strong><span>Independently adopted · L5",
  "<strong>12</strong><span>Declaration edges referenced · L1",
  "<strong>3</strong><span>Edges in the independently replayed client · L3",
  "12 distinct declaration edges", "3 distinct declaration edges", "32 receipts",
  "client granularity, not per-edge",
  "The receipt board", "Unknown identifier", "standard §4",
  "MathEconLib.Examples.Choice.SerialExpansion.rate_spec",
  "MathEconLib.Probability.FinDist.shortfallSlack_le_iff",
  "MathEconLib.Probability.FinDist.increasingConcaveLE_iff_bottomMass_le",
  "Jingyuan Li and Sven Benson",
  "MathFinLib.ConvexDecay.exists_weights_isMinOn_iff",
  "WaveLib.FIR.exists_levelTaps_iff",
  "WaveLib.Sampling.exists_bounded_error_iff",
  "EnergyLib.PhasorAngle.exists_bounded_flowError_iff",
  "EnergyLib.PriceCertificate.exists_certificate",
  "AgriLib.WholeFields.exists_whole_plan",
  "MathFinLib.FlatDecay.exists_neg_weight_isMinOn_iff",
  "WaveLib.SmoothNoise.exists_times_best_average_neg",
  "EnergyLib.MeterRollover.energyError_mem_Icc",
  "EnergyLib.PhasorPlacement.exists_angles_iff",
  "AgriLib.SharedWell.isStablePlan_iff",
  "EnergyLib.FleetOutage.lossOfLoad_le_equal",
  "EnergyLib.OutageClasses.meanUnserved_le_classAverage",
  "AgriLib.SurveyedLift.exists_lift_of_three_routes",
  "CancerLib.GrowthScans.exists_two_scans",
  "CancerLib.BadScan.no_weighted_sum",
  "experiment: pending",
  "Not receipts", "named-hypothesis",
  "bocowgill", "129682319"
]) assert.ok(html.includes(t), t);
// The decorations board renders pilot evidence only (L1-L3): no
// decoration may claim the L4 star, which lives on the receipt board.
assert.ok(!html.includes("★★★★"), "no four-star decoration may render on the pilot decorations board");
const x = structuredClone(ext);
x.candidates[0].title = "<script>bad</script>";
const xhtml = renderBoard(pilot, x);
assert.ok(xhtml.includes("&lt;script&gt;bad&lt;/script&gt;"));
assert.ok(!xhtml.includes("<script>bad</script>"));
const broken = structuredClone(pilot);
broken.groups[0].edges[0].use.revision = "a".repeat(40);
assert.throws(() => renderBoard(broken, ext));
const page = readFileSync(new URL("./index.html", import.meta.url), "utf8");
for (const t of ['name="viewport"', 'aria-live="polite"', "No counts are shown", 'fetch("../reuse/pilot.json"', 'fetch("./receipts.json"', "<h1>Adoption star charts</h1>", "97 of 150 attempts (64.7%)", "not established", "Registry.lean", "PR #93"]) assert.ok(page.includes(t), t);
console.log("Adoption view: exact counts after the first receipts, level chart, decorations, receipt board, candidates, escaping, stale-pilot refusal and page contract passed.");
