// SPDX-License-Identifier: 0BSD
const kinds={"pr-opened":"PR opened","pr-closed":"PR closed","pr-merged":"PR merged","pr-reopened":"PR reopened","issue-opened":"Issue opened","issue-closed":"Issue closed","issue-reopened":"Issue reopened","pr-comment":"PR comment","pr-inline-comment":"PR comment","issue-comment":"Issue comment","pr-review":"PR review","substantive-comment":"PR comment","review":"PR review"};
const labels=[...new Set(Object.values(kinds))];
export const graphSubjects=new Map([[129682319,"svyable"],[1121490,"bocowgill"],[98733450,"zianyan233"]]);
export function activityRows(id,projection,graph){
 const nodes=new Map(graph.nodes.map(n=>[n.id,n]));
 const live=projection.events.filter(e=>e.graphReady&&e.eventActor?.id===id&&kinds[e.kind]).map(e=>({key:e.eventKey,label:kinds[e.kind],at:e.at,source:e.source,work:projection.repository.slug+" #"+e.workNumber,author:e.workAuthor?.login??"Unknown",assessment:e.assessment??"unclassified"}));
 const audited=graph.edges.filter(e=>e.eventActor==="gh:"+id&&kinds[e.kind]).map(e=>({key:e.id,label:kinds[e.kind],at:e.at,source:e.sources[0].url,work:nodes.get(e.work)?.label??e.work,author:nodes.get(nodes.get(e.work)?.author)?.login??"Unknown",assessment:e.status}));
 const sort=rows=>rows.sort((a,b)=>String(b.at??"").localeCompare(String(a.at??""))||a.key.localeCompare(b.key));
 return {live:sort(live),audited:sort(audited)};
}
const el=(tag,s="",cls="")=>{const n=document.createElement(tag);n.textContent=s;n.className=cls;return n};
function link(title,url){const a=el("a",title);const u=new URL(url,location.href);if(u.origin!==location.origin&&(u.protocol!=="https:"||!["github.com","api.github.com"].includes(u.hostname)))throw Error("Unexpected evidence origin");a.href=u.href;return a}
async function json(path){const r=await fetch(new URL(path,import.meta.url));if(!r.ok)throw Error("Source unavailable");return r.json()}
export function mountActivityTimeline(id){
 const root=el("section","","panel");root.id="observed-activity";root.style.overflowWrap="anywhere";
 root.append(el("h2","Observed activity · evidence timeline"),el("p","Separate from earned merge counts. These bounded records may overlap across sources; they are never added to scores."));
 const selector=el("select");selector.setAttribute("aria-label","Observed activity type");for(const name of ["All event types",...labels])selector.add(new Option(name,name));root.append(selector);
 const host=el("div","Loading observed evidence…","stack");host.setAttribute("aria-live","polite");root.append(host);
 Promise.all([json("./sample-projection.json"),json("../contribution-graph/pilot.json")]).then(([p,g])=>{
  const rows=activityRows(id,p,g);
  function section(title,scope,items){const box=el("section","","panel");box.append(el("h3",title),el("p",scope));const shown=items.filter(e=>selector.value==="All event types"||e.label===selector.value);
  box.append(el("p",shown.length?shown.length+" matching observed records (not total activity).":"No matching observed event in this bounded source; activity outside scope is unknown."));
  for(const e of shown){const card=el("article","","stack");card.append(el("strong",e.label+" · "+(e.at??"Date unknown")),link(e.work+" ↗",e.source),el("small","Work author: "+e.author+" · "+e.assessment));box.append(card)}return box}
  function render(){host.replaceChildren(section("Incremental GitHub API sample",p.repository.slug+" · "+p.latestRun.selectedWorks+" of "+p.latestRun.discoveredWorks+" discovered works inspected · "+(p.latestRun.complete?"Completed enumerated feeds":"Partial observation")+" · observed "+p.latestRun.at+" · since "+p.latestRun.since+" · complete watermark: "+(p.watermark??"Unknown (none)"),rows.live),section("Audited relationship pilot","Pinned LibLib source "+g.sourceRevision.slice(0,12)+" · only individually documented events; not exhaustive.",rows.audited))}
  selector.onchange=render;render();
 }).catch(()=>host.replaceChildren(el("p","Activity source unavailable. No event counts inferred.")));
 return root;
}
