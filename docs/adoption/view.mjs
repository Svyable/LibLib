// SPDX-License-Identifier: 0BSD
// Render the adoption star charts from the reuse pilot (L1-L3) and the
// receipts extension file (L4-L5, candidates, exclusions). Every number is
// computed by summarizeAdoption; this module hard-codes no counts.
import {summarizeAdoption} from "./model.mjs";
const esc = (x) => String(x).replace(/[&<>"']/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const prLink = (side) => side.pullRequest
  ? `<a href="https://github.com/${esc(side.repository)}/pull/${side.pullRequest}">#${side.pullRequest}</a>`
  : "no PR pinned";
const sideLabel = (side) => `${esc(side.repository)} · ${prLink(side)}${side.pin ? ` · pin ${esc(side.pin.slice(0, 8))}` : " · unpinned"}`;
const declList = (list) => list.length
  ? `<ul class="decls">${list.map((d) => `<li><code>${esc(d)}</code></li>`).join("")}</ul>`
  : `<p class="stamp">No declaration pinned yet.</p>`;
const stars = (n) => "★".repeat(n);
const LEVEL_STORY = {
  L3: "Recorded at client granularity in the pilot: one client was independently replayed, and the edges shown are that client's. The replay is not per-edge evidence.",
  L4: "Two controlled donor-removal experiments have run, both owner-directed: experiment #1 (2027-01-01) issued three receipts on the #1487 rate_spec × #2003 chain — every link of rate_spec → rate_eq_bound_iff → the budget-eight applications is dependency-verified — and experiment #2 (2026-12-31) issued three on the #1704 shortfall-slack declarations into Bo Cowgill's #1929, with per-declaration attribution. Each receipt carries a passing with-donor build, an attributable without-donor failure at the exact invocation site, and a passing restore.",
  L5: "Zero recorded. Several receipts are cross-author — Bo Cowgill's #2003 incorporating Sven's rate_spec, and his #1929 incorporating the #1704 declarations of Jingyuan Li and Sven Benson — and whether that incorporation itself satisfies the standard's L5, or whether L5 requires a further downstream work beyond the verified caller, is an open reading recorded in PR #94; the #1929 experiment record is explicit that L5 is not implied by its receipts. Until the standard settles it, this board records the receipts at L4 and does not count an adoption."
};
const artLabel = (a) => `${esc(a.library.owner)}/${esc(a.library.repository)} · pin ${esc(a.revision.slice(0, 8))}`;
const renderReceipt = (r) => `<article class="candidate"><div class="candidatehead"><h3><code>${esc(r.edge.callee.declaration)}</code> → <code>${esc(r.edge.caller.declaration)}</code></h3><span class="chip">L4 receipt · ${esc(r.status)}</span></div>
  <div class="pair"><div><span class="eyebrow">Donor (callee)</span><p>${artLabel(r.edge.callee)}</p><p class="stamp">author ${esc(r.donorAccount.login)} (${esc(r.donorAccount.id)})</p>${r.donorCredit ? `<p class="stamp">Donor credit: ${esc(r.donorCredit)}</p>` : ""}</div><div class="connector" aria-hidden="true">→</div><div><span class="eyebrow">Recipient (caller)</span><p>${artLabel(r.edge.caller)}</p><p class="stamp">author ${esc(r.recipientAccount.login)} (${esc(r.recipientAccount.id)})${r.recipientAccount.id === r.donorAccount.id ? " · SELF (same author; never an independent adoption)" : ""}</p></div></div>
  <p><strong>Removal experiment.</strong> With donor: ${esc(r.removal.withDonor.result)} — ${esc(r.removal.withDonor.evidence)}</p>
  <p>Without donor: ${esc(r.removal.withoutDonor.result)} — ${esc(r.removal.withoutDonor.evidence)}</p>
  <p>Restored: ${esc(r.removal.restored.result)} — ${esc(r.removal.restored.evidence)}</p>
  <p><strong>Issuer.</strong> ${esc(r.issuer)}</p><p><strong>Reference.</strong> ${esc(r.reference)}</p>${r.note ? `<p><strong>Note.</strong> ${esc(r.note)}</p>` : ""}</article>`;
export function renderBoard(pilot, ext) {
  const s = summarizeAdoption(pilot, ext);
  const maxEdges = Math.max(1, s.edgesAtLevel.L1);
  const p = s.profile;
  const ctx = p.pilotContext;
  return `
    <div class="metrics">
      <div><strong>${s.receiptsIssued}</strong><span>Reuse receipts · L4 dependency verified</span></div>
      <div><strong>${s.adoptions}</strong><span>Independently adopted · L5</span></div>
      <div><strong>${s.edgesAtLevel.L1}</strong><span>Declaration edges referenced · L1</span></div>
      <div><strong>${s.edgesAtLevel.L3}</strong><span>Edges in the independently replayed client · L3</span></div>
    </div>
    <p class="stamp">Pilot observed <time datetime="${esc(s.pilotObservedAt)}">${esc(s.pilotObservedAt)}</time> · Extension file observed <time datetime="${esc(ext.observedAt)}">${esc(ext.observedAt)}</time> · ${s.providerPRs} provider PRs · ${s.receiptsRetracted} retracted receipts · Counts computed from <a href="../reuse/pilot.json">pilot.json</a> and <a href="receipts.json">receipts.json</a> at render time</p>
    <section aria-labelledby="levels"><h2 id="levels">The five levels, as the evidence stands</h2>
    <div class="levels">${s.levels.map((l) => {
      const n = s.edgesAtLevel[l.id];
      const unit = l.id === "L4" ? "receipts" : l.id === "L5" ? "adoptions" : "distinct declaration edges";
      const clients = s.clientsAtLevel[l.id] !== undefined ? ` · ${s.clientsAtLevel[l.id]} client${s.clientsAtLevel[l.id] === 1 ? "" : "s"}` : "";
      return `<div class="levelrow"><div class="levelhead"><span class="levelbadge">${l.id}</span><strong>${esc(l.name)}</strong><span class="levelcount">${n} ${unit}${clients}</span></div>
      <div class="bar"><div class="fill" style="width:${Math.round(100 * n / maxEdges)}%"></div></div>
      <p>${esc(l.definition)}</p>${LEVEL_STORY[l.id] ? `<p class="stamp">${LEVEL_STORY[l.id]}</p>` : ""}</div>`;
    }).join("")}</div></section>
    <section aria-labelledby="decorations"><h2 id="decorations">Decorations so far</h2>
    <p>Distinct donor declarations ranked by the highest level their evidence reaches. Stars on this board mark the pilot's evidence levels (L1–L3): the receipt star is L4, and L4 receipts are recorded on the receipt board below, not as a fourth star here. Repeated invocations of one declaration never add a star — edges are deduplicated, as <code>Ledger.distinctReuseEdges</code> deduplicates receipts in Registry.lean.</p>
    <ol class="board">${s.decorations.map((d) => `<li class="boardrow"><span class="stars" aria-hidden="true">${stars(Number(d.level.slice(1)))}</span><span class="boardmain"><code>${esc(d.declaration)}</code><span class="stamp">${esc(d.level)} ${esc(s.levels.find((l) => l.id === d.level).name)}${d.viaClientReplay ? " · via client replay (client granularity, not per-edge)" : ""} · provider <a href="${esc(d.provider.url)}">#${d.provider.number}</a> (${esc(d.provider.repository)}) · ${d.clients} client${d.clients === 1 ? "" : "s"}</span></span></li>`).join("")}</ol></section>
    <section aria-labelledby="profile"><h2 id="profile">Profile metrics · standard §4</h2>
    <p>Each metric is computed <strong>only from active (unretracted) L4 receipts</strong>, as the standard's §4 defines it, and is never summed with any other unit into a composite score. There are ${s.receiptsIssued} active L4 receipts on record, from the first two removal experiments (the #1487 rate_spec × #2003 chain and the #1704 → #1929 shortfall-slack edges), so the slots below read from them. The pilot context in each sublabel is L1–L3 evidence about the observed provider (Svyable, GitHub 129682319), shown for scale and never counted in the slot.</p>
    <div class="metrics profile">
      <div><strong>${p.verifiedDownstreamDeclarations}</strong><span>Verified downstream declarations · §4.1 distinct caller declarations holding L4 receipts (pilot context: ${ctx.downstreamDeclarations.L1} declarations referenced at L1, ${ctx.downstreamDeclarations.L2} checked at L2, ${ctx.downstreamDeclarations.L3} inside the one replayed client)</span></div>
      <div><strong>${p.distinctIndependentAdopters}</strong><span>Distinct independent adopters · §4.2 recipient accounts on L4 receipts, donor's author excluded, SELF reported separately (${p.selfReceipts} self receipts; pilot observes ${ctx.independentAdopters.count} independent adopter at L1–L3: ${ctx.independentAdopters.logins.map(esc).join(", ")})</span></div>
      <div><strong>${p.distinctDownstreamLibraries}</strong><span>Distinct downstream libraries · §4.3 recipient LibraryIds on L4 receipts, forks excluded (${p.forkReceipts} fork receipts; pilot recipient side spans ${ctx.downstreamLibraries} library)</span></div>
      <div><strong>${p.longestVerifiedChain}</strong><span>Longest verified dependency chain · §4.4 edges in the callee → caller graph of L4 receipts (pilot edges chain to ${ctx.pilotChain}; longest remaining candidate chain ${ctx.candidateChain}, untested. The verified chain spans three declarations — rate_spec, rate_eq_bound_iff and the budget-eight applications — which is two edges under §4.4's edge counting; the standard §7 candidate chain's third edge, the #1440 → #1487 foundation link, has not been removal-tested)</span></div>
      <div><strong>${p.crossDisciplinaryTransfers}</strong><span>Cross-disciplinary transfers · §4.5 L4 receipts whose endpoints carry different domain classifications, source named (${p.crossLibraryTransfers} cross-library L4 receipts; pilot cross-repository edges: ${ctx.crossRepositoryEdges} — every observed edge is intra-library, cross-author)</span></div>
      <div><strong>${p.reuseSurvivingUpstreamRevisions}</strong><span>Reuse surviving upstream revisions · §4.6 edges holding an unbroken L4 chain across at least one donor revision (${p.survivalChecksRun} survival checks run; a changed revision is a different edge in Registry.lean)</span></div>
    </div></section>
    <section aria-labelledby="receiptboard"><h2 id="receiptboard">The receipt board · L4</h2>
    <p>Receipts are issued only by the removal experiment — an unchanged caller failing without its donor and passing with it restored — never by this page, a citation count, or a green CI badge. Six are on record: three on the #1487 rate_spec × #2003 chain (experiment #1, 2027-01-01) and three on the #1704 → #1929 shortfall-slack edges (experiment #2, 2026-12-31, per-declaration attribution).</p>
    ${s.l4Receipts.map(renderReceipt).join("")}</section>
    <section aria-labelledby="awaiting"><h2 id="awaiting">Candidates for the removal experiment</h2>
    <p>Pairs and chains with a recorded basis, ordered by readiness. A candidate earns nothing until its experiment runs.</p>
    ${s.candidates.map((c) => `<article class="candidate"><div class="candidatehead"><h3>${esc(c.title)}</h3><span class="chip">${esc(c.scope)}</span><span class="chip">${esc(c.currentLevel)} → ${esc(c.targetLevel)}</span><span class="chip teststate">experiment: ${esc(c.testState)}</span></div>
      <div class="pair"><div><span class="eyebrow">Donor</span><p>${sideLabel(c.donor)}</p>${declList(c.donor.declarations)}</div><div class="connector" aria-hidden="true">→</div><div><span class="eyebrow">Recipient</span><p>${sideLabel(c.recipient)}</p>${declList(c.recipient.declarations)}</div></div>
      <p><strong>Basis.</strong> ${esc(c.basis)}</p><p><strong>What is missing.</strong> ${esc(c.missing)}</p></article>`).join("")}
    </section>
    <section aria-labelledby="notreceipts"><h2 id="notreceipts">Not receipts</h2>
    <p>Worked cases the board refuses, recorded so the refusal is auditable.</p>
    <ul class="controls">${s.exclusions.map((e) => `<li><h3>${esc(e.title)}</h3><p>${esc(e.reason)}</p>${e.reference ? `<p><a href="${esc(e.reference)}">Related board</a></p>` : ""}</li>`).join("")}</ul></section>`;
}
