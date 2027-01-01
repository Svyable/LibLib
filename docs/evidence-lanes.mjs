// SPDX-License-Identifier: 0BSD
import {validateSnapshot as validateStar,historyFor} from "./star-history/model.mjs";
import {validateSnapshot as validateRoles,badgesFor} from "./badges/model.mjs";
import {summarizePilot as summarizeReuse} from "./reuse/model.mjs";
const slug=s=>typeof s==="string"?s.replace(/^https:\/\/github\.com\//i,"").replace(/\/$/,"").toLowerCase():"";
const id=s=>typeof s==="string"&&/^[1-9]\d*$/.test(s);
const count=x=>Number.isSafeInteger(x)&&x>=0;
const sha=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
const metrics=["prReportedCommits","prAdditions","prDeletions","prChangedFiles"];
const labels={prReportedCommits:"PR commit occurrences",prAdditions:"Diff lines added",prDeletions:"Diff lines deleted",prChangedFiles:"Changed-file occurrences"};
const palette=["#76e5e9","#ffb7f5","#ffce75","#9cf7ac"];
const num=n=>n===null?"unknown":new Intl.NumberFormat().format(n);
const day=t=>new Date(t).toISOString().slice(0,10);
export function starLane(snapshot,seed,selector){
 validateStar(snapshot,seed);
 if(!selector.library)return {reason:"Repository-only star-creation buckets are not aggregated into account scores."};
 const project=snapshot.projects.find(p=>p.key===selector.key&&slug(p.repo)===slug(selector.repo)&&(!selector.githubId||p.id===selector.githubId));
 return project?{...historyFor(project),repo:project.repo,githubId:project.id,retrievedAt:project.pages.at(-1)?.retrievedAt??null}:{reason:"No aggregate star-creation sample for this repository. Missing is not zero."};
}
export function roleLanes(snapshot,seed,selector){
 validateRoles(snapshot,seed);
 const selectedRepo=selector.library?seed.rows.find(r=>r.kind==="repo"&&r.key===selector.key&&r.status==="observed"&&slug(r.name)===slug(selector.repo)&&(!selector.githubId||selector.githubId===r.githubId)):null;
 if(selector.library&&!selectedRepo)return [];
 if(!selector.library&&!/^id:[1-9]\d*$/.test(selector.key))return [];
 const actor=selector.library?null:selector.key.slice(3);
 const pairs=new Map();
 for(const r of snapshot.records){
  if(selector.library?r.repositoryId!==selectedRepo.githubId:r.actorId!==actor)continue;
  pairs.set(r.repositoryId+":"+r.actorId,{repositoryId:r.repositoryId,actorId:r.actorId,login:r.login});
 }
 for(const r of snapshot.recognition){
  if(selector.library?r.repositoryId!==selectedRepo.githubId:r.actorId!==actor)continue;
  pairs.set(r.repositoryId+":"+r.actorId,{repositoryId:r.repositoryId,actorId:r.actorId,login:r.login});
 }
 return [...pairs.values()].map(p=>({...p,...badgesFor(snapshot,seed,p)})).sort((a,b)=>a.repository.localeCompare(b.repository)||a.login.localeCompare(b.login));
}
export function reuseLane(snapshot,selector){
 const stats=summarizeReuse(snapshot);
 if(selector.library&&(selector.key!=="mel"||slug(selector.repo)!=="matheconlib/matheconlib"||(selector.githubId&&selector.githubId!=="1161314259")))return [];
 if(!selector.library&&!/^id:[1-9]\d*$/.test(selector.key))return [];
 const actor=selector.library?null:selector.key.slice(3),out=[];
 for(const rel of stats.relationships){
  if(!selector.library&&![rel.provider.id,rel.consumer.id].includes(actor))continue;
  const groups=snapshot.groups.filter(g=>(!selector.library||slug(g.client.repository)===slug(selector.repo))&&g.client.actor.id===rel.consumer.id&&g.edges.some(e=>e.provider.actor.id===rel.provider.id));
  if(!groups.length)continue;
  const clients=new Map(),uses=new Map();
  for(const g of groups){
   clients.set(slug(g.client.repository)+"#"+g.client.number,g.client);
   for(const e of g.edges)if(e.provider.actor.id===rel.provider.id)uses.set(slug(e.provider.repository)+"#"+e.provider.number+":"+e.declaration+":"+slug(g.client.repository)+"#"+g.client.number,e.occurrences.length);
  }
  out.push({provider:rel.provider,consumer:rel.consumer,clients:[...clients.values()],draftClients:[...clients.values()].filter(c=>c.state==="open"&&c.draft&&!c.merged).length,landedClients:[...clients.values()].filter(c=>c.merged).length,distinctUses:uses.size,invocations:[...uses.values()].reduce((a,b)=>a+b,0),observedAt:snapshot.observedAt});
 }
 return out;
}
export function activityLane(snapshot,selector){
 if(snapshot?.schemaVersion!==1||!Array.isArray(snapshot.rows)||!Number.isFinite(Date.parse(snapshot.observedAt)))throw Error("Bad activity pilot");
 const all=snapshot.rows,seen=new Set(),byId=new Map();
 for(const r of all){
  if(r.merged!==true||!(/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/).test(r.repo)||typeof r.library!=="string"||!Number.isSafeInteger(r.number)||r.number<1||r.id!==slug(r.repo)+"#"+r.number||seen.has(r.id)||!["primary","fork"].includes(r.role)||!Number.isFinite(Date.parse(r.mergedAt))||Date.parse(r.mergedAt)>Date.parse(snapshot.observedAt)||!sha(r.head)||!sha(r.mergeCommit)||!sha(r.baseSha)||r.url!=="https://github.com/"+r.repo+"/pull/"+r.number||!metrics.every(m=>r[m]===null||count(r[m])))throw Error("Invalid or duplicate sampled PR");
  seen.add(r.id);byId.set(r.id,r);
 }
 const rows=all.filter(r=>selector.library?r.library===selector.key&&slug(r.repo)===slug(selector.repo)&&r.role===selector.role:/^id:[1-9]\d*$/.test(selector.key)&&String(r.prAuthorId)===selector.key.slice(3)&&r.role===selector.role);
 if(!rows.length)return {rows:[],points:[],proofs:[],totals:null};
 const first=Math.min(...all.map(r=>Date.parse(day(r.mergedAt)))),last=Math.max(...all.map(r=>Date.parse(day(r.mergedAt)))),points=[];
 const summarize=rs=>Object.fromEntries(metrics.map(m=>[m,rs.length&&rs.every(r=>r[m]!==null)?rs.reduce((n,r)=>n+r[m],0):null]));
 for(let t=first;t<=last;t+=86400000){const date=day(t),group=rows.filter(r=>day(r.mergedAt)===date);points.push({date,values:summarize(group),sampled:group.length})}
 const selected=new Set(rows.map(r=>r.id)),proofs=[],proofSeen=new Set();
 for(const p of snapshot.proofSamples?.records??[]){
  const r=byId.get(p.proofPr);if(!r||!selected.has(p.proofPr))continue;
  const categories=["sourceTheorems","regressionTheorems","definitions","donorAudits"];
  const proofKey=slug(r.repo)+"@"+p.proofCommit;
  if(proofSeen.has(proofKey)||p.proofPr===snapshot.proofSamples.negativeControl?.proofPr||!sha(p.proofCommit)||!count(p.namedAuditCount)||!count(p.unclassified)||!categories.every(k=>p[k]===null||count(p[k]))||categories.reduce((n,k)=>n+(p[k]??0),p.unclassified)!==p.namedAuditCount||!Array.isArray(p.sourceMatches)||!p.sourceMatches.length||!p.sourceMatches.every(m=>m.repo===r.repo&&m.matches===true&&m.blobs.some(b=>b.ref===p.proofCommit)&&m.blobs.some(b=>b.ref===r.mergeCommit)&&m.blobs.every(b=>sha(b.ref)&&sha(b.blob)&&b.blob===m.blobs[0].blob)))throw Error("Source-bound audit evidence invalid");
  const pub=p.receiptPublicationPr?byId.get(p.receiptPublicationPr):null;if(p.receiptPublicationPr&&(!pub||pub.repo!==r.repo))throw Error("Receipt publication identity mismatch");proofSeen.add(proofKey);proofs.push({...p,prURL:r.url,repo:r.repo,mergedAt:r.mergedAt,receiptPublicationURL:pub?.url??null});
 }
 return {rows,points,proofs,totals:summarize(rows),observedAt:snapshot.observedAt,scopeCount:all.length};
}
const node=(tag,text,klass)=>{const e=document.createElement(tag);if(text!==undefined&&text!==null)e.textContent=text;if(klass)e.className=klass;return e};
const svg=(tag,attrs={},text)=>{const e=document.createElementNS("http://www.w3.org/2000/svg",tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(text!==undefined)e.textContent=text;return e};
function urlLink(label,href){const a=node("a",label);try{const u=new URL(href);if(u.protocol==="https:"){a.href=u.href;a.target="_blank";a.rel="noopener"}}catch{}return a}
const para=(text,kind="status")=>node("p",text,kind);
const section=(title,kind)=>{const p=node("section",null,"evidence-extension-lane");p.dataset.lane=kind;p.append(node("h3",title));return p};
function chart(points,fields,unit){
 const shell=node("div",null,"history-plot evidence-extra-plot"),s=svg("svg",{viewBox:"0 0 720 260",role:"img","aria-label":unit+"; missing buckets disconnected",class:"history-chart"});
 const left=64,right=682,top=24,bottom=220,peak=points.reduce((v,p)=>Math.max(v,...fields.map(f=>p.values[f.key]??0)),0),x=i=>points.length===1?(left+right)/2:left+(right-left)*i/Math.max(1,points.length-1),y=n=>bottom-(bottom-top)*n/Math.max(1,peak);
 for(const n of [...new Set([0,Math.round(peak/2),peak])])s.append(svg("line",{x1:left,x2:right,y1:y(n),y2:y(n),stroke:"#26415b","stroke-dasharray":n?"3 5":""}),svg("text",{x:left-8,y:y(n)+4,"text-anchor":"end",fill:"#afc9e0","font-size":14},num(n)));
 for(const i of [...new Set([0,points.length-1])])s.append(svg("text",{x:x(i),y:bottom+25,"text-anchor":points.length===1?"middle":i===0?"start":"end",fill:"#afc9e0","font-size":14},points[i].date));
 fields.forEach((f,j)=>{
  let d="",prior=false;
  points.forEach((p,i)=>{const n=p.values[f.key];if(n===null){prior=false;return}d+=(prior?" L ":" M ")+x(i)+" "+y(n);prior=true});
  if(d)s.append(svg("path",{d,fill:"none",stroke:f.color||palette[j],"stroke-width":2.5,"stroke-linecap":"round","data-extra-series":f.key}));
  points.forEach((p,i)=>{const n=p.values[f.key];if(n===null)return;const dot=svg("circle",{cx:x(i),cy:y(n),r:points.length>90?1.7:4,fill:f.color||palette[j],"data-extra-point":f.key});dot.append(svg("title",{},p.date+" "+f.label+": "+num(n)));s.append(dot)});
 });
 const readout=node("div",null,"history-readout"),date=node("strong"),values=node("div",null,"history-readout-values"),range=node("input");range.type="range";range.min=0;range.max=points.length-1;range.step=1;range.disabled=points.length<2;range.setAttribute("aria-label","Explore "+unit);
 const cells=fields.map((f,j)=>{const c=node("span");c.style.color=f.color||palette[j];values.append(c);return c});
 function select(i){i=Math.max(0,Math.min(points.length-1,i));const p=points[i];range.value=i;date.textContent=p.date;fields.forEach((f,j)=>cells[j].textContent=f.label+": "+num(p.values[f.key]));range.setAttribute("aria-valuetext",p.date+" "+fields.map(f=>f.label+" "+num(p.values[f.key])).join(", "))}
 range.addEventListener("input",()=>select(Number(range.value)));s.addEventListener("pointerdown",e=>{const rect=s.getBoundingClientRect();select(Math.round(((e.clientX-rect.left)*720/Math.max(1,rect.width)-left)/(right-left)*(points.length-1)))});
 readout.append(date,values);select(points.length-1);shell.append(readout,s,range);return shell;
}
function showStars(panel,result){
 panel.append(para("GitHub-reported daily star creations, not net stargazer stock. Provider bucket boundaries are not guaranteed UTC; newest week omitted."));
 if(result.reason){panel.append(para(result.reason,"empty"));return}
 panel.append(para("Repository ID "+result.githubId+" · "+result.status+" · "+result.closedWeeks+" closed provider weeks · source retrieved "+(result.retrievedAt??"unavailable")+"."));
 if(!result.points.length){panel.append(para("No completed provider week in this sample. No historical line or zero total inferred.","empty"));return}
 panel.append(para(num(result.reportedCreations)+" returned creations in "+result.points.length+" observed daily buckets (not lifetime or net count)."));
 const label=node("label","Display "),select=node("select");select.setAttribute("aria-label","Reported star creation chart measure");
 for(const [v,l] of [["creations","Daily returned star creations"],["cumulative","Cumulative within observed window"]]){const o=node("option",l);o.value=v;select.append(o)}label.append(select);panel.append(label);
 const pane=node("div");panel.append(pane);const draw=()=>pane.replaceChildren(chart(result.points.map(p=>({date:p.label,values:{creations:p.creations,cumulative:p.cumulative}})),[{key:select.value,label:select.value==="creations"?"Returned creations":"Within-window sum",color:"#ffce75"}],select.value==="creations"?"provider daily star creations":"within-window star creations"));
 select.addEventListener("change",draw);draw();
}
function contributor(login,githubId){
 if(!id(githubId)||typeof login!=="string"||!Number.isSafeInteger(Number(githubId))||!/^[-a-z0-9]{1,39}$/i.test(login))return node("span",login);
 const a=node("a",login);a.href="./profiles/?id="+githubId;return a;
}
function showBadges(panel,groups){
 panel.append(para("Repository-scoped public record association, observed activity and project-listed/proposed recognition are independent. No current permission or admin inference."));
 if(!groups.length){panel.append(para("No badge evidence in this bounded sample; unobserved is not declined.","empty"));return}
 for(const g of groups){
  const card=node("div",null,"badge-evidence-card"),title=node("h4");
  title.append(contributor(g.login,g.actorId)," · "+g.repository);
  card.append(title,para("GitHub account ID "+g.actorId));
  for(const a of [...g.association,...g.activity,...g.recognition]){
   const line=node("div",null,"badge-evidence-row"),badge=node("span",a.label,"evidence-badge");
   if(a.value==="proposed")badge.classList.add("badge-proposed");if(a.value==="published")badge.classList.add("badge-published");
   if(a.positive===false)badge.classList.add("badge-unknown");line.append(badge);
   if(a.observedCount!==undefined)line.append(node("small"," "+a.observedCount+" sampled event"+(a.observedCount===1?"":"s")));
   for(const [i,src] of (a.sources??[a.source]).filter(Boolean).entries())line.append(urlLink("Evidence "+(i+1)+" ↗",src));
   if(a.observedAt)line.append(node("small",a.observedAt)); card.append(line);
  }
  panel.append(card);
 }
}
function showReuse(panel,relationships){
 if(!relationships.length)return;
 const group=node("div",null,"badge-evidence-card");group.append(node("h4","Observed theorem reuse"),para("Small source-inspected pilot, not complete adoption or a ranking."));
 for(const r of relationships){
  const p=node("p"),pair=node("strong");
  pair.append(contributor(r.provider.login,r.provider.id)," → ",contributor(r.consumer.login,r.consumer.id));
  p.append(pair,document.createTextNode(": "+r.draftClients+" sampled draft client"+(r.draftClients===1?"":"s")+", "+r.invocations+" explicit invocations ("+r.distinctUses+" distinct declaration uses), "+r.landedClients+" landed clients at observation."));
  group.append(p);
  for(const c of r.clients)group.append(urlLink("MEL #"+c.number+" ↗",c.url));
  group.append(para("Observed "+r.observedAt+"; PR account relationship, not sole human authorship."));
 }
 group.append(urlLink("Explore the exact reuse evidence ↗","https://svyable.github.io/LibLib/reuse/"));panel.append(group);
}
function showActivity(panel,result){
 panel.append(para("Three returned recently updated merged PRs per nine tracked repositories, 27 native details, not random or exhaustive. Dates are UTC merge dates, not individual commit dates or authorship. Primary and fork tracks separate."));
 if(!result.rows.length){panel.append(para("No sampled change-detail receipt for this selection; no zero inferred.","empty"));return}
 panel.append(para(result.rows.length+" matched of "+result.scopeCount+" sample receipts · observed "+result.observedAt+"."));
 const summary=node("p",metrics.map(m=>labels[m]+": "+num(result.totals[m])).join(" · "),"status");panel.append(summary);
 for(const [keys,unit] of [[["prReportedCommits","prChangedFiles"],"daily sampled occurrences"],[["prAdditions","prDeletions"],"daily sampled diff line counts"]]){
  panel.append(chart(result.points,keys.map((k,j)=>({key:k,label:labels[k],color:palette[j]})),unit));
 }
 panel.append(para("Commit occurrences can overlap across PRs; diff lines include docs/generated data/tests, not authored or active source LOC. No sampled PR on a date means unknown."));
 const details=node("details"),heading=node("summary","Exact sampled pull requests"),list=node("ul");for(const r of result.rows){const li=node("li");li.append(urlLink(r.repo+" #"+r.number,r.url),node("small"," · "+r.mergedAt));list.append(li)}details.append(heading,list);panel.append(details);
 if(result.proofs.length){
  panel.append(node("h4","Source-bound named audit samples"),para("Only three verified source-bound examples in this pilot. Counts are named audit categories, not exact new declarations or proof authorship; unknown remains explicit."));
  for(const p of result.proofs){
   const box=node("div",null,"badge-evidence-card"),head=node("p");head.append(urlLink(p.proofPr,p.prURL),node("strong"," · "+p.namedAuditCount+" named audits"));box.append(head,para(["Source theorems: "+num(p.sourceTheorems),"Regression theorems: "+num(p.regressionTheorems),"Definitions: "+num(p.definitions),"Donor audits: "+num(p.donorAudits),"Unclassified: "+num(p.unclassified)].join(" · ")),urlLink("Exact audit source ↗",p.receiptUrl));
   if(p.auditRun)box.append(urlLink("Audit run ↗",p.auditRun));if(p.replayRun)box.append(urlLink("Independent replay ↗",p.replayRun));if(p.receiptPublicationURL&&p.receiptPublicationURL!==p.prURL)box.append(urlLink("Separate receipt-publication PR ↗",p.receiptPublicationURL));panel.append(box);
  }
 }else panel.append(para("No source-bound named proof audit sample for this selection; theorem and definition counts unknown.","empty"));
}
const cached=new Map();
function get(path){if(!cached.has(path))cached.set(path,fetch(path,{cache:"no-store"}).then(r=>{if(!r.ok)throw Error("Unavailable");return r.json()}).catch(e=>{cached.delete(path);throw e}));return cached.get(path)}
export async function renderExtended(host,selector,current){
 const star=section("GitHub star-creation history","star-history"),badge=section("Repository badges and relationships","badges"),activity=section("Sampled PR changes","change-volume");
 host.replaceChildren(...(selector.library?[badge,star,activity]:[badge,activity]));
 const seed=get("./social/observations/2026-12-29.json");
 const badgeTask=Promise.all([get("./badges/evidence.json"),seed]).then(([d,s])=>{if(current())showBadges(badge,roleLanes(d,s,selector))}).catch(()=>{if(current())badge.append(para("Badge evidence unavailable; no role inferred.","empty"))});
 const tasks=[
  ...(selector.library?[Promise.all([get("./star-history/history.json"),seed]).then(([d,s])=>{if(current())showStars(star,starLane(d,s,selector))}).catch(()=>{if(current())star.append(para("Star-creation sample unavailable; no zero inferred.","empty"))})]:[]),
  badgeTask,
  Promise.all([badgeTask,get("./reuse/pilot.json")]).then(([,d])=>{if(current())showReuse(badge,reuseLane(d,selector))}).catch(()=>{if(current()&&(selector.library&&slug(selector.repo)==="matheconlib/matheconlib"||!selector.library&&["id:129682319","id:1121490"].includes(selector.key)))badge.append(para("Reuse sample unavailable; no relationship inferred.","empty"))}),
  get("./recon/activity-metrics-pilot.json").then(d=>{if(current())showActivity(activity,activityLane(d,selector))}).catch(()=>{if(current())activity.append(para("Change-volume sample unavailable; no zero inferred.","empty"))})
 ];
 await Promise.all(tasks);
 if(current()){if(selector.library)star.append(urlLink("Pilot JSON and provenance ↗","https://svyable.github.io/LibLib/star-history/history.json"));badge.append(urlLink("Badge evidence sources ↗","https://svyable.github.io/LibLib/badges/evidence.json"));activity.append(urlLink("Sampled PR/source audit evidence ↗","https://svyable.github.io/LibLib/recon/activity-metrics-pilot.json"))}
}
