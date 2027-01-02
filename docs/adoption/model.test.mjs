// SPDX-License-Identifier: 0BSD
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {summarizeAdoption} from "./model.mjs";
const pilot = JSON.parse(readFileSync(new URL("../reuse/pilot.json", import.meta.url)));
const ext = JSON.parse(readFileSync(new URL("./receipts.json", import.meta.url)));
const s = summarizeAdoption(pilot, ext);
// The recorded state after the first sixteen removal experiments, computed
// from the real files: thirty-two L4 receipts (the #1487 rate_spec × #2003
// chain, the #1704 → #1929 shortfall-slack edges, the MathFinLib →
// WaveLib convex-decay and flat-decay edges, the WaveLib → EnergyLib
// phase-unwrapping, slip-rate and network edges, the EnergyLib → AgriLib
// price-certificate edges, the MathFinLib → AgriLib trading-game edges,
// the CancerLib → EnergyLib trial edges and the MathFinLib → EnergyLib
// class-average edge, the WaveLib → AgriLib bad-link edges and the
// WaveLib → CancerLib and EnergyLib measurement edges), no L5 adoption recorded (open reading,
// noted in PR #94).
assert.deepEqual(s.edgesAtLevel, {L1: 12, L2: 12, L3: 3, L4: 32, L5: 0});
assert.deepEqual(s.clientsAtLevel, {L1: 5, L2: 5, L3: 1});
assert.equal(s.providerPRs, 7);
assert.equal(s.receiptsIssued, 32);
assert.equal(s.receiptsRetracted, 0);
assert.equal(s.adoptions, 0);
assert.deepEqual(s.l4Receipts.map((r) => r.id), [
  "rate-spec-to-rate-eq-bound-iff",
  "rate-spec-to-plan-iff",
  "rate-eq-bound-iff-to-budget-eight-applications",
  "shortfallslack-le-iff-to-bottom-mass-le-add",
  "shortfallslack-eq-zero-iff-to-increasing-concave-le",
  "shortfallslack-nonneg-to-increasing-concave-le",
  "convex-decay-weights-to-level-taps",
  "equal-potential-weights-to-three-taps",
  "unwrap-error-to-flow-error",
  "unwrap-minimum-error-to-flow-minimum-error",
  "unwrap-noise-limit-to-flow-limit",
  "price-bound-to-shadow-bound",
  "price-certificate-to-whole-field-plan",
  "flat-decay-weight-to-smooth-noise-average",
  "gaussian-kernel-to-gaussian-noise",
  "slip-rate-to-energy-loss-rate",
  "network-recovery-to-phasor-placement",
  "equal-step-distance-to-lines-per-step",
  "trading-equilibrium-to-stable-pumping-plan",
  "sufficient-trading-cost-to-sufficient-friction",
  "insufficient-trading-cost-to-insufficient-friction",
  "trial-worst-case-to-outage-worst-case",
  "independent-responses-to-independent-outages",
  "network-error-to-placement-error",
  "loan-grade-average-to-outage-class-average",
  "separate-routes-to-separate-survey-lines",
  "bad-links-to-survey-blunders",
  "best-measurement-error-to-best-growth-error",
  "few-readings-to-two-scans",
  "few-readings-to-few-meters",
  "bad-readings-to-bad-scans",
  "no-weighted-sum-to-no-fitted-line"]);
assert.equal(s.l4Receipts.filter((r) => r.edge.callee.declaration.endsWith("rate_spec")).length, 2);
assert.equal(s.l4Receipts.filter((r) => r.donorCredit?.includes("Jingyuan Li and Sven Benson")).length, 3);
assert.equal(s.decorations.length, 12);
assert.deepEqual(s.decorations.filter((d) => d.level === "L3").map((d) => d.declaration).sort(), [
  "MathEconLib.ComparativeStatics.exists_greatest_monotone_maximizer_extension",
  "MathEconLib.ComparativeStatics.exists_least_monotone_maximizer_extension",
  "MathEconLib.ComparativeStatics.exists_monotone_maximizer_eq_iff"]);
assert.equal(s.decorations.filter((d) => d.level === "L2").length, 9);
// Standard §4: every profile metric is computed only from active L4
// receipts — now the thirty-two receipts of the first sixteen experiments; the
// pilot's L1-L3 observations are context, never metric values. The
// chain reads 2 because §4.4 counts edges (rate_spec →
// rate_eq_bound_iff → the applications); twenty-seven receipts are same-author
// SELF receipts, among them all twenty-six cross-library ones, so they add no
// independent adopter.
assert.equal(s.profile.verifiedDownstreamDeclarations, 31);
assert.equal(s.profile.distinctIndependentAdopters, 1);
assert.equal(s.profile.selfReceipts, 27);
assert.equal(s.profile.distinctDownstreamLibraries, 5);
assert.equal(s.profile.forkReceipts, 0);
assert.equal(s.profile.longestVerifiedChain, 2);
assert.equal(s.profile.crossDisciplinaryTransfers, 26);
assert.equal(s.profile.crossLibraryTransfers, 26);
assert.equal(s.profile.reuseSurvivingUpstreamRevisions, 0);
assert.equal(s.profile.survivalChecksRun, 0);
assert.deepEqual(s.profile.pilotContext.downstreamDeclarations, {L1: 12, L2: 12, L3: 3});
assert.deepEqual(s.profile.pilotContext.independentAdopters, {count: 1, logins: ["bocowgill"]});
assert.equal(s.profile.pilotContext.downstreamLibraries, 1);
assert.equal(s.profile.pilotContext.pilotChain, 1);
assert.equal(s.profile.pilotContext.candidateChain, 1);
assert.equal(s.profile.pilotContext.crossRepositoryEdges, 0);
assert.ok(s.decorations.filter((d) => d.level === "L3").every((d) => d.viaClientReplay));
assert.equal(s.candidates.length, 2);
assert.equal(s.candidates[0].id, "mel-390-minimax-into-svyable-braids");
assert.equal(s.exclusions.length, 2);
// A synthetic L4 layer: two chained receipts prove the machinery works and
// that counts move only when the experiment's three builds are recorded.
const art = (repo, declaration) => ({library: {authority: "github.com", owner: repo.split("/")[0], repository: repo.split("/")[1]}, revision: "a".repeat(40), moduleName: "M", declaration, toolchain: "leanprover/lean4:v4.36.0", dependencyDigest: "d".repeat(8), signatureDigest: "e".repeat(8)});
const receipt = (id, caller, callee) => ({id, edge: {caller: art("donor/lib", caller), callee: art("donor/lib", callee)}, issuer: "experiment-lane", reference: "local-test", donorAccount: {id: "129682319", login: "Svyable"}, recipientAccount: {id: "1121490", login: "bocowgill"}, recipientForkOfDonor: false, removal: {withDonor: {result: "pass", evidence: "build log A"}, withoutDonor: {result: "fail", evidence: "build log B"}, restored: {result: "pass", evidence: "build log C"}}, status: "active"});
const withL4 = structuredClone(ext);
withL4.levelFourReceipts = [receipt("r1", "Top.theorem", "Mid.lemma"), receipt("r2", "Mid.lemma", "Base.lemma")];
const s2 = summarizeAdoption(pilot, withL4);
assert.equal(s2.receiptsIssued, 2);
assert.equal(s2.edgesAtLevel.L4, 2);
assert.equal(s2.profile.longestVerifiedChain, 2);
assert.equal(s2.profile.verifiedDownstreamDeclarations, 2);
assert.equal(s2.profile.distinctIndependentAdopters, 1);
assert.equal(s2.profile.selfReceipts, 0);
assert.equal(s2.profile.distinctDownstreamLibraries, 1);
const dup = structuredClone(withL4);
dup.levelFourReceipts.push(structuredClone(dup.levelFourReceipts[0]));
assert.equal(summarizeAdoption(pilot, dup).receiptsIssued, 2); // exact duplicate deduplicated, as distinctReuseEdges
const edit = (f) => { const c = structuredClone(withL4); f(c); return c; };
for (const [name, f] of [
  ["without-donor build passes", (c) => { c.levelFourReceipts[0].removal.withoutDonor.result = "pass"; }],
  ["timeout dressed as failure evidence", (c) => { c.levelFourReceipts[0].removal.withoutDonor = {result: "timeout", evidence: "build log B"}; }],
  ["missing restored build", (c) => { delete c.levelFourReceipts[0].removal.restored; }],
  ["short pin on an artifact", (c) => { c.levelFourReceipts[0].edge.callee.revision = "abc123"; }],
  ["conflicting duplicate receipt", (c) => { const r = structuredClone(c.levelFourReceipts[0]); r.issuer = "someone-else"; c.levelFourReceipts.push(r); }],
  ["retraction without reason", (c) => { c.levelFourReceipts[0].status = "retracted"; }],
  ["receipt without recipient account", (c) => { delete c.levelFourReceipts[0].recipientAccount; }],
  ["unpaired domain classification", (c) => { c.levelFourReceipts[0].donorDomain = "economics"; }],
  ["candidate claiming L4", (c) => { c.candidates[0].currentLevel = "L4"; }],
  ["candidate with short pin", (c) => { c.candidates[0].donor.pin = "fc7e4a73"; }],
  ["adoption without an L4 receipt", (c) => { c.levelFiveAdoptions.push({id: "a1", receiptId: "nope", adopter: {id: "42", login: "x"}, downstream: {repository: "a/b", pin: "a".repeat(40), declaration: "X.y"}}); }],
  ["levels out of order", (c) => { c.levels.reverse(); }]
]) assert.throws(() => summarizeAdoption(pilot, edit(f)), undefined, name);
console.log("Adoption model: state L1 12 / L2 12 / L3 3 / L4 32 / L5 0 computed from the real pilot and the first sixteen experiments' receipts; §4 metrics read from the thirty-two real receipts and stay live on a synthetic L4 chain; dedup and 12 mutation controls passed.");
