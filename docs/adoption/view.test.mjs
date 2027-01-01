// SPDX-License-Identifier: 0BSD
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {renderBoard} from "./view.mjs";
const pilot = JSON.parse(readFileSync(new URL("../reuse/pilot.json", import.meta.url)));
const ext = JSON.parse(readFileSync(new URL("./receipts.json", import.meta.url)));
const html = renderBoard(pilot, ext);
for (const t of [
  "<strong>0</strong><span>Reuse receipts · L4 dependency verified",
  "<strong>0</strong><span>Independently adopted · L5",
  "<strong>12</strong><span>Declaration edges referenced · L1",
  "<strong>3</strong><span>Edges in the independently replayed client · L3",
  "12 distinct declaration edges", "3 distinct declaration edges",
  "client granularity, not per-edge",
  "No receipts yet", "has never been run", "standard §4",
  "MathEconLib.Examples.Choice.SerialExpansion.rate_spec",
  "MathEconLib.Probability.FinDist.shortfallSlack_le_iff",
  "The rate_spec chain", "experiment: running",
  "Not receipts", "named-hypothesis",
  "bocowgill", "129682319"
]) assert.ok(html.includes(t), t);
// No decoration may claim the L4 star tonight.
assert.ok(!html.includes("★★★★"), "no four-star decoration may render at launch");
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
console.log("Adoption view: exact launch counts, level chart, decorations, candidates, escaping, stale-pilot refusal and page contract passed.");
