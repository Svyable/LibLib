// SPDX-License-Identifier: 0BSD
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {summarizeAdoption} from "./model.mjs";
const pilot = JSON.parse(readFileSync(new URL("../reuse/pilot.json", import.meta.url)));
const ext = JSON.parse(readFileSync(new URL("./receipts.json", import.meta.url)));
const s = summarizeAdoption(pilot, ext);
// The honest launch state, computed from the real files.
assert.deepEqual(s.edgesAtLevel, {L1: 12, L2: 12, L3: 3, L4: 0, L5: 0});
assert.deepEqual(s.clientsAtLevel, {L1: 5, L2: 5, L3: 1});
assert.equal(s.providerPRs, 7);
assert.equal(s.receiptsIssued, 0);
assert.equal(s.receiptsRetracted, 0);
assert.equal(s.adoptions, 0);
assert.equal(s.decorations.length, 12);
assert.deepEqual(s.decorations.filter((d) => d.level === "L3").map((d) => d.declaration).sort(), [
  "MathEconLib.ComparativeStatics.exists_greatest_monotone_maximizer_extension",
  "MathEconLib.ComparativeStatics.exists_least_monotone_maximizer_extension",
  "MathEconLib.ComparativeStatics.exists_monotone_maximizer_eq_iff"]);
assert.equal(s.decorations.filter((d) => d.level === "L2").length, 9);
assert.deepEqual(s.profile.verifiedDownstreamDeclarations, {L3: 3, L2: 12, L1: 12});
assert.deepEqual(s.profile.distinctIndependentAdopters, {count: 1, logins: ["bocowgill"]});
assert.equal(s.profile.distinctDownstreamLibraries, 1);
assert.deepEqual(s.profile.longestVerifiedChain, {L4: 0, pilot: 1, candidate: 3});
assert.deepEqual(s.profile.crossDisciplinaryTransfers, {L4: 0, pilotCrossRepository: 0});
assert.equal(s.profile.reuseSurvivingUpstreamRevisions, 0);
assert.equal(s.profile.survivalChecksRun, 0);
assert.equal(s.candidates.length, 4);
assert.equal(s.candidates[0].id, "mel-1487-rate-spec-chain");
assert.equal(s.exclusions.length, 2);
// A synthetic L4 layer: two chained receipts prove the machinery works and
// that counts move only when the experiment's three builds are recorded.
const art = (repo, declaration) => ({library: {authority: "github.com", owner: repo.split("/")[0], repository: repo.split("/")[1]}, revision: "a".repeat(40), moduleName: "M", declaration, toolchain: "leanprover/lean4:v4.36.0", dependencyDigest: "d".repeat(8), signatureDigest: "e".repeat(8)});
const receipt = (id, caller, callee) => ({id, edge: {caller: art("donor/lib", caller), callee: art("donor/lib", callee)}, issuer: "experiment-lane", reference: "local-test", removal: {withDonor: {result: "pass", evidence: "build log A"}, withoutDonor: {result: "fail", evidence: "build log B"}, restored: {result: "pass", evidence: "build log C"}}, status: "active"});
const withL4 = structuredClone(ext);
withL4.levelFourReceipts = [receipt("r1", "Top.theorem", "Mid.lemma"), receipt("r2", "Mid.lemma", "Base.lemma")];
const s2 = summarizeAdoption(pilot, withL4);
assert.equal(s2.receiptsIssued, 2);
assert.equal(s2.edgesAtLevel.L4, 2);
assert.equal(s2.profile.longestVerifiedChain.L4, 2);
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
  ["candidate claiming L4", (c) => { c.candidates[0].currentLevel = "L4"; }],
  ["candidate with short pin", (c) => { c.candidates[0].donor.pin = "fc7e4a73"; }],
  ["adoption without an L4 receipt", (c) => { c.levelFiveAdoptions.push({id: "a1", receiptId: "nope", adopter: {id: "42", login: "x"}, downstream: {repository: "a/b", pin: "a".repeat(40), declaration: "X.y"}}); }],
  ["levels out of order", (c) => { c.levels.reverse(); }]
]) assert.throws(() => summarizeAdoption(pilot, edit(f)), undefined, name);
console.log("Adoption model: launch state L1 12 / L2 12 / L3 3 / L4 0 / L5 0 computed from the real pilot; synthetic L4 chain, dedup and 10 mutation controls passed.");
