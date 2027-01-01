// SPDX-License-Identifier: 0BSD
// Adoption star charts. Levels L1-L3 are derived from the source-observed
// reuse pilot (../reuse/pilot.json), validated by that pilot's own model.
// Levels L4-L5 live in ./receipts.json, whose L4 records wrap the
// Registry.lean shapes (ReuseEdge of two ArtifactIds, plus issuer and
// reference, as in ReuseReceipt) with the removal-experiment evidence the
// Lean structures deliberately leave to the workflow. Every count on the
// page is computed here from those two files; nothing is hard-coded.
import {summarizePilot} from "../reuse/model.mjs";
const sha = /^[0-9a-f]{40}$/;
const slug = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const decl = /^[A-Za-z_][A-Za-z0-9_.]*$/;
const numid = /^[1-9][0-9]*$/;
const assert = (b, m) => { if (!b) throw new Error(m); };
const LEVEL_ORDER = ["L1", "L2", "L3", "L4", "L5"];
function checkArtifact(a, role) {
  assert(a && typeof a.library?.authority === "string" && a.library.authority.length
    && typeof a.library?.owner === "string" && a.library.owner.length
    && typeof a.library?.repository === "string" && a.library.repository.length, "bad " + role + " library");
  assert(sha.test(a.revision) && typeof a.moduleName === "string" && a.moduleName.length
    && decl.test(a.declaration) && typeof a.toolchain === "string" && a.toolchain.length
    && typeof a.dependencyDigest === "string" && a.dependencyDigest.length
    && typeof a.signatureDigest === "string" && a.signatureDigest.length, "bad " + role + " artifact");
}
const artifactKey = (a) => (a.library.owner + "/" + a.library.repository).toLowerCase() + "#" + a.declaration;
function checkLevelFour(r, seen) {
  assert(typeof r.id === "string" && /^[a-z0-9][a-z0-9-]*$/.test(r.id), "bad L4 receipt id");
  checkArtifact(r.edge?.caller, "caller");
  checkArtifact(r.edge?.callee, "callee");
  assert(artifactKey(r.edge.caller) !== artifactKey(r.edge.callee), "a declaration cannot earn a receipt from itself");
  assert(typeof r.issuer === "string" && r.issuer.length && typeof r.reference === "string" && r.reference.length, "L4 receipt needs issuer and reference (ReuseReceipt)");
  assert(r.donorAccount && numid.test(r.donorAccount.id) && typeof r.donorAccount.login === "string" && r.donorAccount.login.length, "L4 receipt needs the donor author account (standard §4.2)");
  assert(r.recipientAccount && numid.test(r.recipientAccount.id) && typeof r.recipientAccount.login === "string" && r.recipientAccount.login.length, "L4 receipt needs the recipient account (standard §4.2)");
  assert(typeof r.recipientForkOfDonor === "boolean", "L4 receipt needs the fork flag (standard §4.3)");
  assert((r.donorDomain === undefined && r.recipientDomain === undefined) || (typeof r.donorDomain === "string" && r.donorDomain.length && typeof r.recipientDomain === "string" && r.recipientDomain.length && typeof r.domainSource === "string" && r.domainSource.length), "domain classifications come in pairs with a named source (standard §4.5)");
  assert(r.removal?.withDonor?.result === "pass" && typeof r.removal.withDonor.evidence === "string" && r.removal.withDonor.evidence.length, "L4 needs a passing with-donor build");
  assert(r.removal?.withoutDonor?.result === "fail" && typeof r.removal.withoutDonor.evidence === "string" && r.removal.withoutDonor.evidence.length, "L4 needs a failing without-donor recheck; a timeout is inconclusive, not a receipt");
  assert(r.removal?.restored?.result === "pass" && typeof r.removal.restored.evidence === "string" && r.removal.restored.evidence.length, "L4 needs a passing restored build");
  assert(["active", "retracted"].includes(r.status), "bad L4 status");
  assert(r.status !== "retracted" || (typeof r.retractionReason === "string" && r.retractionReason.length), "retracted L4 receipt needs a reason");
  const k = JSON.stringify(r.edge);
  assert(!seen.has(k) || JSON.stringify(seen.get(k)) === JSON.stringify(r), "conflicting duplicate L4 receipt");
  seen.set(k, r);
}
function checkCandidate(c) {
  assert(typeof c.id === "string" && /^[a-z0-9][a-z0-9-]*$/.test(c.id) && typeof c.title === "string" && c.title.length, "bad candidate");
  assert(["cross-author", "self", "internal"].includes(c.scope), "bad candidate scope");
  assert(["L1", "L2", "L3", "unlevelled"].includes(c.currentLevel) && c.targetLevel === "L4", "a candidate's current level is at most L3; L4 is earned, not recorded");
  assert(["pending", "running", "inconclusive"].includes(c.testState), "bad candidate test state");
  assert(Number.isSafeInteger(c.chainDepth) && c.chainDepth >= 1, "bad candidate chain depth");
  assert(typeof c.basis === "string" && c.basis.length && typeof c.missing === "string" && c.missing.length, "candidate needs basis and missing");
  for (const side of [c.donor, c.recipient]) {
    assert(side && slug.test(side.repository), "bad candidate repository");
    assert(side.pin === null || sha.test(side.pin), "candidate pin is a full revision or null, never a short hash");
    assert(side.pullRequest === null || (Number.isSafeInteger(side.pullRequest) && side.pullRequest > 0), "bad candidate PR");
    assert(Array.isArray(side.declarations) && side.declarations.every((d) => decl.test(d)), "bad candidate declarations");
  }
}
function chainDepth(edges, from, to) {
  // Longest path (in edges) in a directed graph given as [from,to] pairs.
  const next = new Map();
  for (const [a, b] of edges) {
    if (!next.has(a)) next.set(a, []);
    next.get(a).push(b);
  }
  const walk = (node, seen) => {
    let best = 0;
    for (const m of next.get(node) || []) if (!seen.has(m)) best = Math.max(best, 1 + walk(m, new Set([...seen, m])));
    return best;
  };
  let depth = 0;
  for (const a of next.keys()) depth = Math.max(depth, walk(a, new Set([a])));
  return depth;
}
export function summarizeAdoption(pilot, ext) {
  summarizePilot(pilot); // the pilot's own shape and identity gate; throws on violation
  assert(ext.schemaVersion === 1 && Number.isFinite(Date.parse(ext.observedAt)), "bad receipts file");
  assert(Array.isArray(ext.levels) && ext.levels.map((l) => l.id).join(",") === LEVEL_ORDER.join(","), "levels must be L1..L5 in order");
  for (const l of ext.levels) assert(typeof l.name === "string" && l.name.length && typeof l.definition === "string" && l.definition.length, "bad level");
  // Pilot edges with their evidenced level. Edge identity is the pilot's own
  // unit: a distinct (provider PR, declaration, client PR) triple.
  const edges = new Map();
  for (const g of pilot.groups) {
    const level = g.verification?.independentReplay ? "L3" : g.verification?.conclusion === "success" ? "L2" : "L1";
    for (const e of g.edges) {
      const k = JSON.stringify([e.provider.repository.toLowerCase() + "#" + e.provider.number, e.declaration, g.client.repository.toLowerCase() + "#" + g.client.number]);
      const rec = {provider: e.provider, client: g.client, declaration: e.declaration, level};
      const old = edges.get(k);
      assert(!old || JSON.stringify(old) === JSON.stringify(rec), "conflicting duplicate pilot edge");
      edges.set(k, rec);
    }
  }
  const all = [...edges.values()];
  const atLeast = (lv) => all.filter((e) => LEVEL_ORDER.indexOf(e.level) >= LEVEL_ORDER.indexOf(lv));
  const clientsAt = (lv) => new Set(atLeast(lv).map((e) => e.client.repository.toLowerCase() + "#" + e.client.number)).size;
  const decorations = new Map();
  for (const e of all) {
    const cur = decorations.get(e.declaration);
    if (!cur || LEVEL_ORDER.indexOf(e.level) > LEVEL_ORDER.indexOf(cur.level)) decorations.set(e.declaration, {declaration: e.declaration, provider: e.provider, level: e.level, viaClientReplay: e.level === "L3", clients: new Set()});
    decorations.get(e.declaration).clients.add(e.client.repository.toLowerCase() + "#" + e.client.number);
  }
  // L4 receipts: deduplicated on the exact edge, as Ledger.distinctReuseEdges.
  const seen = new Map();
  assert(Array.isArray(ext.levelFourReceipts), "bad L4 receipts");
  for (const r of ext.levelFourReceipts) checkLevelFour(r, seen);
  const l4all = [...seen.values()];
  const l4 = l4all.filter((r) => r.status === "active");
  const l4chain = chainDepth(l4.map((r) => [artifactKey(r.edge.callee), artifactKey(r.edge.caller)]));
  assert(Array.isArray(ext.levelFiveAdoptions), "bad L5 adoptions");
  const l4ids = new Set(l4all.map((r) => r.id));
  for (const a of ext.levelFiveAdoptions) {
    assert(typeof a.id === "string" && l4ids.has(a.receiptId), "an L5 adoption must name an L4 receipt");
    assert(a.adopter && numid.test(a.adopter.id) && typeof a.adopter.login === "string" && a.adopter.login.length, "bad L5 adopter");
    assert(slug.test(a.downstream?.repository) && sha.test(a.downstream?.pin) && decl.test(a.downstream?.declaration), "bad L5 downstream pin");
  }
  assert(Array.isArray(ext.survivalChecks), "bad survival checks");
  for (const s of ext.survivalChecks) {
    assert(decl.test(s.declaration) && sha.test(s.fromRevision) && sha.test(s.toRevision) && ["survives", "breaks"].includes(s.result) && typeof s.evidence === "string" && s.evidence.length, "bad survival check");
  }
  const candidateIds = new Set();
  assert(Array.isArray(ext.candidates) && Array.isArray(ext.exclusions), "bad candidates/exclusions");
  for (const c of ext.candidates) { checkCandidate(c); assert(!candidateIds.has(c.id), "duplicate candidate id"); candidateIds.add(c.id); }
  for (const e of ext.exclusions) assert(typeof e.title === "string" && e.title.length && typeof e.reason === "string" && e.reason.length, "bad exclusion");
  const adopters = new Map();
  for (const e of all) adopters.set(e.client.actor.id, e.client.actor.login);
  const libKey = (a) => artifactKey(a).split("#")[0];
  return {
    pilotObservedAt: pilot.observedAt,
    edgesAtLevel: {L1: atLeast("L1").length, L2: atLeast("L2").length, L3: atLeast("L3").length, L4: l4.length, L5: ext.levelFiveAdoptions.length},
    clientsAtLevel: {L1: clientsAt("L1"), L2: clientsAt("L2"), L3: clientsAt("L3")},
    providerPRs: new Set(all.map((e) => e.provider.repository.toLowerCase() + "#" + e.provider.number)).size,
    receiptsIssued: l4.length,
    receiptsRetracted: l4all.length - l4.length,
    l4Receipts: l4,
    l5Adoptions: ext.levelFiveAdoptions,
    adoptions: ext.levelFiveAdoptions.length,
    decorations: [...decorations.values()].map((d) => ({...d, clients: d.clients.size}))
      .sort((a, b) => LEVEL_ORDER.indexOf(b.level) - LEVEL_ORDER.indexOf(a.level) || a.declaration.localeCompare(b.declaration)),
    profile: {
      // Standard §4: each metric is computed only from active (unretracted)
      // L4 receipts; the pilot's L1-L3 observations travel separately as
      // pilotContext and are never counted in a §4 slot.
      verifiedDownstreamDeclarations: new Set(l4.map((r) => artifactKey(r.edge.caller))).size,
      distinctIndependentAdopters: new Set(l4.filter((r) => r.recipientAccount.id !== r.donorAccount.id).map((r) => r.recipientAccount.id)).size,
      selfReceipts: l4.filter((r) => r.recipientAccount.id === r.donorAccount.id).length,
      distinctDownstreamLibraries: new Set(l4.filter((r) => !r.recipientForkOfDonor).map((r) => libKey(r.edge.caller))).size,
      forkReceipts: l4.filter((r) => r.recipientForkOfDonor).length,
      longestVerifiedChain: l4chain,
      crossDisciplinaryTransfers: l4.filter((r) => r.donorDomain !== undefined && r.donorDomain !== r.recipientDomain).length,
      crossLibraryTransfers: l4.filter((r) => libKey(r.edge.caller) !== libKey(r.edge.callee)).length,
      reuseSurvivingUpstreamRevisions: new Set(ext.survivalChecks.filter((x) => x.result === "survives").map((x) => x.declaration)).size,
      survivalChecksRun: ext.survivalChecks.length,
      pilotContext: {
        downstreamDeclarations: {L1: new Set(atLeast("L1").map((e) => e.declaration)).size, L2: new Set(atLeast("L2").map((e) => e.declaration)).size, L3: new Set(atLeast("L3").map((e) => e.declaration)).size},
        independentAdopters: {count: adopters.size, logins: [...adopters.values()]},
        downstreamLibraries: new Set(all.map((e) => e.client.repository.toLowerCase())).size,
        pilotChain: chainDepth(all.map((e) => [e.provider.repository.toLowerCase() + "#" + e.provider.number, e.client.repository.toLowerCase() + "#" + e.client.number])),
        candidateChain: Math.max(0, ...ext.candidates.map((c) => c.chainDepth)),
        crossRepositoryEdges: all.filter((e) => e.provider.repository.toLowerCase() !== e.client.repository.toLowerCase()).length
      }
    },
    levels: ext.levels,
    candidates: ext.candidates,
    exclusions: ext.exclusions
  };
}
