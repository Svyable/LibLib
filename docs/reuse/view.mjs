// Render a bounded source-evidence snapshot without inferring identity or contribution scores.
import {summarizePilot} from "./model.mjs";
import {renderLifecycle} from "./lifecycle.mjs";
import {removalAnchor,removalKey} from "./removal.mjs";
const esc = x => String(x).replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const gh = u => /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/(?:pull\/[1-9][0-9]*(?:#[A-Za-z0-9_-]+)?|actions\/runs\/[1-9][0-9]*(?:\/job\/[1-9][0-9]*)?|blob\/[a-f0-9]{40}\/[A-Za-z0-9_.\/-]+#L[1-9][0-9]*)$/.test(u);
const link = (url,label) => gh(url)?`<a href="${esc(url)}">${esc(label)}</a>`:esc(label);
const person = (a) => `<a href="../?author=id%3A${encodeURIComponent(a.id)}&amp;role=primary&amp;period=all#leaderboards">${esc(a.login)}</a>`;
const account = a => `GitHub ID ${esc(a.id)}` +
  (/^[1-9][0-9]*$/.test(a.id) && Number.isSafeInteger(Number(a.id)) && /^[-a-z0-9]{1,39}$/i.test(a.login)
    ? ` · <a href="../profiles/?id=${a.id}" aria-label="Profile for ${esc(a.login)}">Profile</a>` : "");
const source = (s,label) => link(s.url,label+" · "+s.revision.slice(0,8)+":L"+s.line);
function removalPanel(report,groups) {
  if (!report) return '<p class="stamp">Donor-removal receipts unavailable or unmatched. The counts below cover source observations only.</p>';
  const clients = [...groups.values()].map(g => {
    const rows = [...g.edges.values()].map(e => report.rows.get(removalKey(g.client,e)));
    const verified = rows.filter(r => r.verified).length;
    const adapted = rows.some(r => r.adapted);
    return `<a href="#client-${g.client.number}"${adapted?' class="adapted"':''}><span>#${g.client.number}${adapted?' *':''}</span><b>${verified} / ${rows.length}</b></a>`;
  });
  return `<section id="removals" aria-labelledby="removal-title">
    <div class="removal-intro">
      <div><span class="eyebrow">Lean kernel replay</span>
      <h2 id="removal-title"><strong>${report.original} of ${report.total}</strong> candidate uses verified in original modules</h2>
      <p class="scope">${report.adapted} verified separately in a named example with narrower imports.</p>
      <p>Each test removes one declaration and checks the same compiled proof. A verified proof passes with the declaration, fails without it and passes after restoration. An unrelated removal must leave the proof intact.</p></div>
      <div class="sources"><span class="stamp">Tested ${esc(report.observedAt.slice(0,10))} UTC</span><a href="removal.json">Test records (JSON)</a><a href="https://github.com/Svyable/LibLib/blob/main/docs/reuse/README.md#reproduction">Replay instructions</a></div>
    </div>
    <nav class="results" aria-label="Jump to verified uses by client PR">${clients.join("")}</nav>
    <p class="stamp">* The figures below cover verified dependencies in original MathEconLib modules only. The adapted example is excluded.</p>
    <dl class="reach">
      <div><dt>Distinct client proofs</dt><dd>${report.reach.proofs}</dd></div>
      <div><dt>Client PR accounts</dt><dd>${report.reach.accounts}</dd></div>
      <div><dt>Receiving repositories</dt><dd>${report.reach.repositories}</dd></div>
      <div><dt>Longest verified chain</dt><dd>${report.reach.chain} ${report.reach.chain===1?"edge":"edges"}</dd></div>
    </dl>
  </section>`;
}
function removalDetail(result) {
  if (!result) return "";
  const {receipt:r,verified,adapted} = result;
  const label=adapted?"Kernel-verified in the adapted example":"Kernel-verified dependency";
  const checks = [
    ["With donor",r.baseline],["Without donor",r.removed],["Restored",r.restored],
    ["Unrelated removal",r.control],["Statement intact",r.typeCheckedWithoutDonor?"yes":"unconfirmed"],
    ["Independent replay",r.replay?"pass":"unconfirmed"]
  ];
  return `<details class="check${verified?' verified':''}"><summary>${verified?label:'Dependency unconfirmed'} · ${esc(r.baseline)} / ${esc(r.removed)} / ${esc(r.restored)}</summary>
    <dl>${checks.map(([label,value])=>`<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`).join("")}</dl>
    <p class="stamp">Checked proof · <code>${esc(r.caller || "unavailable")}</code></p>
    ${verified?`<p class="stamp">Lean reported <code>unknownConstant</code> for this declaration alone. The unrelated control was <code>${esc(r.controlName)}</code>.</p>`:""}
    <p class="stamp">Proof axioms · ${r.axioms.map(esc).join(", ") || "none recorded"}<br>
    Donor axioms · ${Array.isArray(r.donorAxioms)?r.donorAxioms.map(esc).join(", ") || "none recorded":"unavailable"}</p>
    <p class="stamp">The test concerns this proof at this revision. Another proof could avoid the declaration.</p>
  </details>`;
}
export function renderPilot(data,removal=null) {
  const stats=summarizePilot(data);
  const groups=new Map();
  for(const g of data.groups) {
    const k=g.client.repository.toLowerCase()+"#"+g.client.number;
    if(!groups.has(k))groups.set(k,{client:g.client,description:g.description,kind:g.kind,verification:g.verification,edges:new Map()});
    for(const e of g.edges)groups.get(k).edges.set(e.provider.repository.toLowerCase()+"#"+e.provider.number+":"+e.declaration,e);
  }
  return `
    ${removalPanel(removal,groups)}
    <div class="metrics">
      <div><strong>${stats.draftClients}</strong><span>Open draft clients</span></div>
      <div><strong>${stats.declarationEdges}</strong><span>Distinct declaration uses</span></div>
      <div><strong>${stats.relationships.length}</strong><span>Observed account pairs</span></div>
      <div><strong>${stats.mergedClients}</strong><span>Merged clients</span></div>
    </div>
    <p class="stamp">Observed <time datetime="${esc(data.observedAt)}">${esc(data.observedAt)}</time> · Bounded, source-inspected sample · ${stats.providerPRs} provider PRs</p>
    ${renderLifecycle(data,removal)}
    <section aria-labelledby="relationships"><h2 id="relationships">Observed reuse relationship</h2>
    <div class="relations">${stats.relationships.map(r=>`<article class="relation"><div><span class="eyebrow">Provider PR account</span><h3>${person(r.provider)}</h3><p class="actorid">${account(r.provider)}</p></div><div class="connector"><span aria-hidden="true">→</span><strong>${r.declarationEdges} declaration uses</strong><small>${r.clients} clients</small></div><div><span class="eyebrow">Client PR account</span><h3>${person(r.consumer)}</h3><p class="actorid">${account(r.consumer)}</p></div></article>`).join("")}</div>
    <p>The arrow points from the PR account that supplied declarations to the PR account whose draft proof invokes them. The accounts identify PR authors. Some work is coauthored. Each distinct combination of provider PR, declaration and client PR counts once, even when a proof uses the same declaration repeatedly.</p>
    </section>
    <section aria-labelledby="clients"><h2 id="clients">Observed client evidence</h2>
    ${[...groups.values()].map(g=>`<article class="client" id="client-${g.client.number}"><div class="clienthead"><h3>${link(g.client.url,"MEL #"+g.client.number)} <span class="kind">${esc(g.kind)}</span></h3><span class="status">${g.client.merged?"Merged":g.client.draft?"Open draft":esc(g.client.state)}</span></div><p>${esc(g.description)}</p><p class="receipt">Client ${esc(g.client.head.slice(0,8))} · ${link(g.verification.upstreamCI,"Successful exact-head CI")} ${g.verification.independentReplay?" · "+link(g.verification.independentReplay,"Separate replay receipt"):removal?"":" · Independent client replay not recorded here"} ${g.verification.review?" · "+link(g.verification.review,"Review receipt"):""}</p>
      ${[...g.edges.values()].some(e=>removal?.rows.get(removalKey(g.client,e))?.adapted)?
        '<p class="scope">Adapted replay · The test gives the anonymous example a name and uses a narrower set of imports. The result applies to that example. A full client module replay remains unconfirmed.</p>':""}
      <ul class="edges">${[...g.edges.values()].map(e=>`<li id="${removalAnchor(g.client,e)}"><code>${esc(e.declaration)}</code><p>${link(e.provider.url,"Provider #"+e.provider.number)} · ${e.provider.merged?"merged at observation":"not merged at observation"} · ${esc(e.clientSite)}</p><div class="sourcelinks">${source(e.definition,"Pinned provider")} ${source(e.resolvedDefinition,"Resolved client definition")} ${source(e.use,"Proof invocation")}</div>${removalDetail(removal?.rows.get(removalKey(g.client,e)))}</li>`).join("")}</ul>
    </article>`).join("")}</section>
    <section aria-labelledby="controls"><h2 id="controls">Do not count these as independent reuse</h2><ul class="controls">${(data.excluded||[]).map(e=>`<li>${link(e.url,e.url.split("/").slice(-2).join(" #"))}<p>${esc(e.reason)}</p></li>`).join("")}</ul></section>
    <section aria-labelledby="boundary"><h2 id="boundary">Evidence boundary</h2><p>Source inspection matched exact theorem blocks to resolved client definitions and identified explicit proof invocations. Successful CI is separate evidence from the source links. The pilot does not prove authorship authenticity, extract every kernel dependency, measure scholarly merit, or imply complete coverage. Draft clients may change before landing. No citation count or overall impact score is computed.</p></section>`;
}
