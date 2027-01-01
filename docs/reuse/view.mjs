// Render a bounded source-evidence snapshot without inferring identity or contribution scores.
import {summarizePilot} from "./model.mjs";
import {renderLifecycle} from "./lifecycle.mjs";
const esc = x => String(x).replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const gh = u => /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/(?:pull\/[1-9][0-9]*(?:#[A-Za-z0-9_-]+)?|actions\/runs\/[1-9][0-9]*(?:\/job\/[1-9][0-9]*)?|blob\/[a-f0-9]{40}\/[A-Za-z0-9_.\/-]+#L[1-9][0-9]*)$/.test(u);
const link = (url,label) => gh(url)?`<a href="${esc(url)}">${esc(label)}</a>`:esc(label);
const person = (a) => `<a href="../?author=id%3A${encodeURIComponent(a.id)}&amp;role=primary&amp;period=all#leaderboards">${esc(a.login)}</a>`;
const account = a => `GitHub ID ${esc(a.id)}` +
  (/^[1-9][0-9]*$/.test(a.id) && Number.isSafeInteger(Number(a.id)) && /^[-a-z0-9]{1,39}$/i.test(a.login)
    ? ` · <a href="../profiles/?id=${a.id}" aria-label="Profile for ${esc(a.login)}">Profile</a>` : "");
const source = (s,label) => link(s.url,label+" · "+s.revision.slice(0,8)+":L"+s.line);
export function renderPilot(data) {
  const stats=summarizePilot(data);
  const groups=new Map();
  for(const g of data.groups) {
    const k=g.client.repository.toLowerCase()+"#"+g.client.number;
    if(!groups.has(k))groups.set(k,{client:g.client,description:g.description,kind:g.kind,verification:g.verification,edges:new Map()});
    for(const e of g.edges)groups.get(k).edges.set(e.provider.repository.toLowerCase()+"#"+e.provider.number+":"+e.declaration,e);
  }
  return `
    <div class="metrics">
      <div><strong>${stats.draftClients}</strong><span>Open draft clients</span></div>
      <div><strong>${stats.declarationEdges}</strong><span>Distinct declaration uses</span></div>
      <div><strong>${stats.relationships.length}</strong><span>Observed account pairs</span></div>
      <div><strong>${stats.mergedClients}</strong><span>Merged clients</span></div>
    </div>
    <p class="stamp">Observed <time datetime="${esc(data.observedAt)}">${esc(data.observedAt)}</time> · Bounded, source-inspected sample · ${stats.providerPRs} provider PRs</p>
    ${renderLifecycle(data)}
    <section aria-labelledby="relationships"><h2 id="relationships">Observed reuse relationship</h2>
    <div class="relations">${stats.relationships.map(r=>`<article class="relation"><div><span class="eyebrow">Provider PR account</span><h3>${person(r.provider)}</h3><p class="actorid">${account(r.provider)}</p></div><div class="connector"><span aria-hidden="true">→</span><strong>${r.declarationEdges} declaration uses</strong><small>${r.clients} clients</small></div><div><span class="eyebrow">Client PR account</span><h3>${person(r.consumer)}</h3><p class="actorid">${account(r.consumer)}</p></div></article>`).join("")}</div>
    <p>The arrow points from the PR account that supplied declarations to the PR account whose draft proof invokes them. Distinct observed PR-author accounts, not a claim of sole or independently unaided human authorship. An edge is a distinct (provider PR, declaration, client PR) triple; repeated calls do not increase this count.</p>
    </section>
    <section aria-labelledby="clients"><h2 id="clients">Observed client evidence</h2>
    ${[...groups.values()].map(g=>`<article class="client"><div class="clienthead"><h3>${link(g.client.url,"MEL #"+g.client.number)} <span class="kind">${esc(g.kind)}</span></h3><span class="status">${g.client.merged?"Merged":g.client.draft?"Open draft":esc(g.client.state)}</span></div><p>${esc(g.description)}</p><p class="receipt">Client ${esc(g.client.head.slice(0,8))} · ${link(g.verification.upstreamCI,"Successful exact-head CI")} ${g.verification.independentReplay?" · "+link(g.verification.independentReplay,"Separate replay receipt"):" · Independent client replay not recorded here"} ${g.verification.review?" · "+link(g.verification.review,"Review receipt"):""}</p>
      <ul class="edges">${[...g.edges.values()].map(e=>`<li><code>${esc(e.declaration)}</code><p>${link(e.provider.url,"Provider #"+e.provider.number)} · ${e.provider.merged?"merged at observation":"not merged at observation"} · ${esc(e.clientSite)}</p><div class="sourcelinks">${source(e.definition,"Pinned provider")} ${source(e.resolvedDefinition,"Resolved client definition")} ${source(e.use,"Proof invocation")}</div></li>`).join("")}</ul>
    </article>`).join("")}</section>
    <section aria-labelledby="controls"><h2 id="controls">Do not count these as independent reuse</h2><ul class="controls">${(data.excluded||[]).map(e=>`<li>${link(e.url,e.url.split("/").slice(-2).join(" #"))}<p>${esc(e.reason)}</p></li>`).join("")}</ul></section>
    <section aria-labelledby="boundary"><h2 id="boundary">Evidence boundary</h2><p>Source inspection matched exact theorem blocks to resolved client definitions and identified explicit proof invocations. Successful CI is separate evidence from the source links. The pilot does not prove authorship authenticity, extract every kernel dependency, measure scholarly merit, or imply complete coverage. Draft clients may change before landing. No citation count or overall impact score is computed.</p></section>`;
}
