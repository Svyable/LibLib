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
  L4: "Zero. The controlled donor-removal experiment has never been run on any pair, so no receipt exists. This empty tier is the story of the board, not an embarrassment to hide.",
  L5: "Zero. Nothing can be independently adopted until an L4-verified dependency exists to adopt."
};
export function renderBoard(pilot, ext) {
  const s = summarizeAdoption(pilot, ext);
  const maxEdges = Math.max(1, s.edgesAtLevel.L1);
  const p = s.profile;
  return `
    <div class="metrics">
      <div><strong>${s.receiptsIssued}</strong><span>Reuse receipts · L4 dependency verified</span></div>
      <div><strong>${s.adoptions}</strong><span>Independently adopted · L5</span></div>
      <div><strong>${s.edgesAtLevel.L1}</strong><span>Declaration edges referenced · L1</span></div>
      <div><strong>${s.edgesAtLevel.L3}</strong><span>Edges independently replayed · L3</span></div>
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
    <p>Distinct donor declarations ranked by the highest level their evidence reaches. Stars mark evidence level, not receipts: the receipt star is L4, and no declaration carries it yet. Repeated invocations of one declaration never add a star — edges are deduplicated, as <code>Ledger.distinctReuseEdges</code> deduplicates receipts in Registry.lean.</p>
    <ol class="board">${s.decorations.map((d) => `<li class="boardrow"><span class="stars" aria-hidden="true">${stars(Number(d.level.slice(1)))}</span><span class="boardmain"><code>${esc(d.declaration)}</code><span class="stamp">${esc(d.level)} ${esc(s.levels.find((l) => l.id === d.level).name)} · provider <a href="${esc(d.provider.url)}">#${d.provider.number}</a> (${esc(d.provider.repository)}) · ${d.clients} client${d.clients === 1 ? "" : "s"}</span></span></li>`).join("")}</ol></section>
    <section aria-labelledby="profile"><h2 id="profile">Profile metrics · the observed provider</h2>
    <p>The pilot's provider side is one account (Svyable, GitHub 129682319); its clients are another account's, so these slots describe that observed relationship, deduplicated, with self-reuse and fork activity excluded by the pilot's own gate. Slots whose evidence does not exist yet read zero and say why.</p>
    <div class="metrics profile">
      <div><strong>${p.verifiedDownstreamDeclarations.L3}</strong><span>Verified downstream declarations · L3 replayed (${p.verifiedDownstreamDeclarations.L2} checked at L2, ${p.verifiedDownstreamDeclarations.L1} referenced at L1)</span></div>
      <div><strong>${p.distinctIndependentAdopters.count}</strong><span>Distinct independent adopters · ${p.distinctIndependentAdopters.logins.map(esc).join(", ")}</span></div>
      <div><strong>${p.distinctDownstreamLibraries}</strong><span>Distinct downstream libraries</span></div>
      <div><strong>${p.longestVerifiedChain.L4}</strong><span>Longest verified dependency chain · L4 (pilot edges chain to ${p.longestVerifiedChain.pilot}; longest candidate chain ${p.longestVerifiedChain.candidate}, untested)</span></div>
      <div><strong>${p.crossDisciplinaryTransfers.L4}</strong><span>Cross-disciplinary transfers · L4 (${p.crossDisciplinaryTransfers.pilotCrossRepository} cross-repository edges in the pilot; every observed edge is intra-library and cross-author)</span></div>
      <div><strong>${p.reuseSurvivingUpstreamRevisions}</strong><span>Reuse surviving upstream revisions · ${p.survivalChecksRun} survival checks run (a changed revision is a different edge in Registry.lean; none has been re-verified yet)</span></div>
    </div></section>
    <section aria-labelledby="receiptboard"><h2 id="receiptboard">The receipt board · L4</h2>
    <div class="empty"><h3>No receipts yet</h3><p>No donor-removal experiment has been run, so this board is empty and every L4 count on the page is zero. The first receipt will be issued by an experiment — an unchanged caller failing without its donor and passing with it restored — never by this page, a citation count, or a green CI badge.</p></div></section>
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
