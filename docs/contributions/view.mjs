// SPDX-License-Identifier: 0BSD
import {projectLedger,filterRows,kinds,roles,resolutions,methods} from "./model.mjs";
const $=id=>document.getElementById(id);
const label=s=>s.replaceAll("-"," ");
const el=(tag,content,klass)=>{const n=document.createElement(tag);if(content!==undefined)n.textContent=content;if(klass)n.className=klass;return n};
function choices(id,items,all){const select=$(id);select.replaceChildren(new Option(all,""),...items.map(x=>new Option(label(x),x)))}
choices("kind",kinds,"All kinds");choices("role",roles,"All supported roles");choices("provenance",["pinned","missing","unknown"],"Any provenance");
choices("evidence",["unknown","unverified","source-documented",...methods],"Any verification lane");choices("resolution",resolutions,"Any resolution");
try {
  const r=await fetch("./illustrative-001.json");if(!r.ok)throw Error("Illustrative snapshot unavailable");
  const data=await r.json(),p=projectLedger(data),sources=new Map(data.sources.map(s=>[s.id,s])),
    accounts=new Map(data.accounts.map(a=>[a.key,a.label])),titles=new Map(data.contributions.map(c=>[c.id,c.title]));
  $("snapshot").textContent="Synthetic snapshot "+p.snapshotId+" · "+p.observedAt;
  const fields=[["canonicalContributions","Canonical contributions"],["pinnedContributions","Pinned examples"],["representations","Source representations"],["supportedRoleCredits","Supported role credits"],["identityGroups","Account groups"],["independentSupportedChecks","Independent supported checks"],["supportedReuseEdges","Unique reuse links"]];
  $("metrics").replaceChildren(...fields.map(([key,title])=>{
    const n=el("div",undefined,"contribution-metric");n.append(el("strong",p.summary[key]+"","metric-value"),el("span","Illustrative "+title.toLowerCase()));return n;
  }));
  const name=group=>(p.groups.get(group)??[group]).map(k=>accounts.get(k)+" ["+k+"]").join(" · ");
  function evidenceLine(id){
    const s=sources.get(id);
    return el("small","Evidence "+s.id+" · "+s.namespace+":"+s.recordId+" · "+s.version+" · synthetic digest "+s.digest);
  }
  function card(c){
    const item=el("article",undefined,"contribution-card");item.dataset.id=c.id;
    item.append(el("div","ILLUSTRATIVE CONTRIBUTION · "+c.id,"eyebrow"),el("h3",c.title),el("p",c.summary));
    const badges=el("div",undefined,"badges");
    for(const [cls,val] of [["kind",c.kind],["provenance","provenance: "+c.provenance],...c.evidenceKinds.map(v=>["evidence","verification: "+v]),["resolution","resolution: "+c.resolution]])
      badges.append(el("span",label(val),"badge "+cls));
    item.append(badges);
    item.append(el("p",c.representations.length+" illustrative source representations · "+c.credits.filter(x=>x.state==="supported").length+" supported role credits · "+c.downstreamIds.length+" unique downstream contributions"));
    const details=el("details");details.append(el("summary","Inspect role, identity and source evidence"));
    details.append(el("h4","Role credit"));
    const credits=el("ul");
    for(const x of c.credits){
      const li=el("li",label(x.role)+" · "+x.state+" · "+name(x.group));
      for(const id of x.evidence)li.append(evidenceLine(id));
      credits.append(li);
    }
    details.append(c.credits.length?credits:el("p","No role credit observed."));
    details.append(el("h4","Verification and independence"));
    const checks=el("ul");
    for(const q of c.checks){
      const li=el("li",label(q.method)+" · "+q.state+" · "+label(q.independence)+" · "+name(q.group));
      for(const id of q.evidence)li.append(evidenceLine(id));checks.append(li);
    }
    details.append(c.checks.length?checks:el("p","No supported check observed."));
    details.append(el("h4","Exact source representations"));
    const reps=el("ul");
    for(const r of c.representations){
      const s=sources.get(r.source),li=el("li",label(r.relation)+" · "+s.namespace+":"+s.recordId+" · "+s.version);
      li.append(el("small","Observation: "+s.observedAt+" · "+s.id),el("code","Illustrative SHA-256: "+s.digest),el("small","Synthetic locator (not clickable): "+s.url));
      if(r.equivalence)li.append(evidenceLine(r.equivalence));
      reps.append(li);
    }
    details.append(c.representations.length?reps:el("p","No pinned representation."));
    details.append(el("h4","Observed resolution"));
    details.append(el("p",label(c.resolution)+(c.resolutionEvidence?" · source assertion":" · no verified disposition")));
    if(c.resolutionEvidence)details.append(evidenceLine(c.resolutionEvidence));
    details.append(el("h4","Unique downstream work"));
    const reach=el("ul");for(const id of c.downstreamIds)reach.append(el("li",titles.get(id)+" ["+id+"]"));
    details.append(c.downstreamIds.length?reach:el("p","No supported downstream link observed."));
    item.append(details);return item;
  }
  function render(){
    const rows=filterRows(p.rows,{text:$("search").value,kind:$("kind").value,role:$("role").value,provenance:$("provenance").value,resolution:$("resolution").value,evidenceStrength:$("evidence").value});
    $("visible").textContent=rows.length+" of "+p.rows.length+" illustrative contributions · no ranking";
    $("cards").replaceChildren(...rows.map(card));
    if(!rows.length)$("cards").append(el("p","No illustrative records match these filters.","empty"));
  }
  $("search").addEventListener("input",render);
  for(const id of ["kind","role","provenance","evidence","resolution"])$(id).addEventListener("change",render);
  $("reset").addEventListener("click",()=>{for(const id of ["search","kind","role","provenance","evidence","resolution"])$(id).value="";render()});
  render();
}catch(e){$("visible").textContent="Illustrative ledger unavailable or invalid; no contribution totals inferred.";console.error(e)}
