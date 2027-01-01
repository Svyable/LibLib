/* LibLib public evidence explorer. No network calls except same-site JSON. */
(function(root){
"use strict";
let finder=null;
const kinds=["merge","proof","review","reuse"];
const arr=x=>Array.isArray(x)?x:[];
const str=x=>typeof x==="string"?x:"";
function safeURL(x){try{let u=new URL(x);return u.protocol==="https:"?u.href:null}catch{return null}}
function normalize(reg,rec){
 const libs=new Map();
 for(const l of arr(reg?.libraries))if(str(l?.id)&&!libs.has(l.id))libs.set(l.id,{...l,name:str(l.name)||l.id,links:arr(l.links)});
 const records=[],seen=new Set();
 for(const r of arr(rec?.records)){
  if(!libs.has(r?.library)||!str(r.id)||!kinds.includes(r.kind)||!["confirmed","pending"].includes(r.status)||!safeURL(r.url))continue;
  const m=r.kind==="merge"&&new URL(r.url).pathname.match(/^\/([^/]+)\/([^/]+)\/pull\/(\d+)\/?$/);
  const id=m?("merge:"+m[1]+"/"+m[2]+"/"+m[3]).toLowerCase():r.kind+":"+r.id;
  if(seen.has(id))continue;seen.add(id);records.push({...r,actor:str(r.actor)||"(unknown author)"});
 }
 const coverage=new Map(arr(rec?.coverage).filter(c=>libs.has(c?.library)).map(c=>[c.library,c]));
 return {libs,records,coverage,observedAt:str(rec?.observedAt)||str(reg?.observedAt),scope:str(rec?.scope),historyStamp:str(rec?.historyStamp)};
}
function counts(d,period="all",metric="merge"){
 const now=Date.parse(d.observedAt),start=period==="2027"?Date.UTC(2027,0,1):["30","90"].includes(period)?now-Number(period)*86400000:-Infinity;
 const matched=d.records.filter(r=>{
  if(r.status!=="confirmed")return false;
  if(r.kind!=="merge"||period==="all")return true;
  const date=Date.parse(r.mergedAt);return Number.isFinite(date)&&date>=start&&date<=now;
 });
 const byLib=new Map([...d.libs].map(([id,l])=>[id,{id,name:l.name,merge:0,native:0,canonical:0,defaultCount:0,otherBranchCount:0,unknownBaseCount:0,proof:0,review:0,reuse:0}]));
 const byUser=new Map();
 for(const r of matched){const l=byLib.get(r.library);l[r.kind]++;if(r.kind==="merge"){if(["bors-canonical-history","tauceti-queue"].includes(r.mergeEvidence))l.canonical++;else l.native++;l[baseBucket(r,d.libs.get(r.library))]++}
  if(r.actor==="[deleted]")continue;
  const id=r.actorId!==null&&r.actorId!==undefined?"id:"+r.actorId:"login:"+r.actor.toLowerCase();if(!byUser.has(id))byUser.set(id,{id,name:r.actor,merge:0,proof:0,review:0,reuse:0,defaultCount:0,otherBranchCount:0,unknownBaseCount:0,latest:""});
  const user=byUser.get(id);user[r.kind]++;if(r.kind==="merge")user[baseBucket(r,d.libs.get(r.library))]++;if((r.mergedAt||"")>user.latest){user.name=r.actor;user.latest=r.mergedAt}
 }
 const rank=m=>[...m.values()].sort((a,b)=>b[metric]-a[metric]||a.name.localeCompare(b.name));
 return {libraries:rank(byLib),users:rank(byUser),matched};
}

// Merge public listing records separately from tracked evidence. Repository identity is
// case-insensitive; an established tracked entry always wins over a discovered duplicate.
function mergeSourceEvidence(a,b){
 const unique=(xs,key)=>[...new Map(xs.map(x=>[key(x),x])).values()];
 return {...a,discoverySources:unique([...arr(a.discoverySources),...arr(b.discoverySources)],p=>[p.label,p.source,p.head||""].join("\u0000")),registrationEvidence:unique([...arr(a.registrationEvidence),...arr(b.registrationEvidence)],p=>p.id+"@"+p.version),registrationIdentity:a.registrationIdentity||b.registrationIdentity||null};
}
function sourceLabels(l){return [...new Set([...arr(l.discoverySources),...arr(l.identityAliases).flatMap(a=>arr(a.source))].map(p=>p.label).filter(Boolean))]}
function catalog(reg,res,...additional){
 const out=new Map(),keys=new Map();
 const key=l=>str(l.repo||l.full_name||l.fullName||l.repository||l.name).replace(/^https:\/\/github\.com\//i,"").replace(/\/$/,"").toLowerCase();
 for(const l of arr(reg?.libraries)){const k=key(l);if(!k||keys.has(k))continue;keys.set(k,l.id);out.set(l.id,{...l,catalogStatus:"tracked"})}
 for(const feed of [res,...additional]){
 const rows=Array.isArray(feed)?feed:arr(feed?.libraries||feed?.repositories||feed?.candidates||feed?.records||feed?.entries);
 const label=str(feed?.sourceLabel)||"Reservoir";
 const cohortURL=str(feed?.cohortURL)||"https://github.com/Svyable/LibLib/blob/main/docs/recon/reservoir-cohort-500.json";
 for(const l of rows){const k=key(l);if(!/^[\w.-]+\/[\w.-]+$/.test(k))continue;
  const provenance={label,cohortURL,source:str(l.registrySource||l.sourceURL||l.sourceUrl||l.source)||str(feed?.sourceURL||feed?.sourceUrl||feed?.source)};
  const discoverySources=arr(l.discoverySources).length?arr(l.discoverySources):[provenance];
  const sourceLabel=discoverySources[0].label;
  if(keys.has(k)){const id=keys.get(k);out.set(id,mergeSourceEvidence(out.get(id),{...l,discoverySources}));continue}
  const repo=str(l.repo||l.full_name||l.fullName||l.repository||l.name).replace(/^https:\/\/github\.com\//i,"").replace(/\/$/,"");
  const id="discovery:"+k;keys.set(k,id);
  out.set(id,{...l,id,repo,name:str(l.displayName||l.name).includes("/")?repo.split("/")[1]:str(l.displayName||l.name)||repo.split("/")[1],domain:str(l.domain)||"Discovery cohort",description:str(l.description)||"Index listing; detailed project audit pending.",status:sourceLabel+" listed · not crawled",head:null,links:[],catalogStatus:"discovered",source:discoverySources[0].source,discoverySources,sourceLabel});
 }}
 return out;
}
// GitHub numeric IDs and opaque global node IDs are distinct namespaces.
// Never decode a global ID to infer its numeric repository ID.
function numericRepositoryId(l){
 const explicit=l.githubRepositoryId??l.identity?.githubRepositoryId;
 if(typeof explicit==="number"&&Number.isSafeInteger(explicit)&&explicit>0)return String(explicit);
 return /^[1-9]\d*$/.test(str(explicit))?str(explicit):null;
}
function opaqueRepositoryNode(l){
 const node=l.githubNodeId||l.identity?.githubNodeId||l.sourceId;
 return typeof node==="string"&&node.length>0?node:null;
}
const repositorySlug=s=>str(s).replace(/^https:\/\/github\.com\//i,"").replace(/\/$/,"").toLowerCase();
const repoLink=l=>l.identityObservation?.canonical||l.repo;
// Overlay evidence is accepted only against a matching discovery source pin.
// Do not infer shared identity from neighboring names or unobserved slugs.
function applyIdentityOverlay(c,overlay,trackedSnapshot=[]){
 const observed=new Map(),knownTracked=new Map(arr(trackedSnapshot).map(r=>[repositorySlug(r.repo),r]));
 if(overlay?.schemaVersion===1)for(const r of arr(overlay.observations)){
  const k=repositorySlug(r.requested);
  if(/^[\w.-]+\/[\w.-]+$/.test(k)&&/^[\w.-]+\/[\w.-]+$/.test(str(r.canonical))&&numericRepositoryId(r)&&r.visibility==="public"&&safeURL(r.sourceURL)){
   if(observed.has(k)){observed.set(k,null);continue}
   observed.set(k,r)
  }
 }
 const out=new Map(),ids=new Map(),nodes=new Map(),boundNumeric=new Map();
 for(const [id,raw] of c){
  const l={...raw},k=repositorySlug(l.repo),o=observed.get(k),snapshot=knownTracked.get(k)||{};
  const n0=numericRepositoryId(l),ns=numericRepositoryId(snapshot),prior=n0||ns||null;
  const valid=l.catalogStatus==="discovered"&&o&&arr(l.discoverySources).some(p=>p.source===o.indexMetadataSource)&&(!prior||prior===numericRepositoryId(o));
  if(valid){l.identityObservation={...o,observedBetweenUTC:o.observedBetweenUTC||overlay.observedBetweenUTC};l.historicalRepo=l.repo;}
  const n=valid?numericRepositoryId(o):prior;
  const node=valid?(opaqueRepositoryNode(o)||opaqueRepositoryNode(l)):opaqueRepositoryNode(l)||opaqueRepositoryNode(snapshot);
  const byNumeric=n?ids.get(n):null,byNode=node?nodes.get(node):null;
  // Conflicting independent keys are not sufficient to collapse a row.
  let target=byNumeric&&byNode&&byNumeric!==byNode?null:byNumeric||byNode;
  if(target&&n&&boundNumeric.get(target)&&boundNumeric.get(target)!==n)target=null;
  if(target&&l.catalogStatus==="discovered"){
   const keep=out.get(target);
   const aliases=[...(keep.identityAliases||[]),{repo:l.repo,source:arr(l.discoverySources),observation:l.identityObservation||null}];
   out.set(keep.id,{...mergeSourceEvidence(keep,l),identityAliases:aliases});
   // Learn the mapping only when explicitly present together on a row or API observation.
   if(n&&!ids.has(n))ids.set(n,target);
   if(n&&!boundNumeric.has(target))boundNumeric.set(target,n);
   if(node&&!nodes.has(node))nodes.set(node,target);
   continue;
  }
  // Tracked registry is authoritative; preserve all tracked IDs and rank inputs.
  if(n&&!ids.has(n))ids.set(n,id);
  if(n)boundNumeric.set(id,n);
  if(node&&!nodes.has(node))nodes.set(node,id);
  out.set(id,l);
 }
 return out;
}

function pageRows(rows,index,size=24){const n=rows.length, pages=Math.max(1,Math.ceil(n/size)),page=Math.max(0,Math.min(pages-1,index)); return {rows:rows.slice(page*size,(page+1)*size),page,pages,total:n}}
function filterCatalog(c,query="",domain="",status=""){return [...c.values()].filter(l=>(!domain||l.domain===domain)&&(!status||l.catalogStatus===status)&&[l.id,l.name,l.domain,l.repo,l.description,l.toolchain,l.identityObservation?.canonical,...sourceLabels(l),finder?.words(l.repo||""),...arr(l.registrationEvidence).flatMap(r=>[r.id,r.title]),...arr(l.identityAliases).map(a=>a.repo)].join(" ").toLowerCase().includes(query.toLowerCase())).sort((a,b)=>a.catalogStatus===b.catalogStatus?a.name.localeCompare(b.name):a.catalogStatus==="tracked"?-1:1)}
function graphSubset(rows,edges,selection,cap=50){const ids=new Set(rows.map(x=>x.id)), chosen=new Set();if(ids.has(selection))chosen.add(selection);for(const e of edges)if(e.from===selection||e.target===selection){for(const id of [e.from,e.target])if(ids.has(id)&&chosen.size<cap)chosen.add(id)}
 for(const l of rows)if(l.catalogStatus==="tracked"&&chosen.size<cap)chosen.add(l.id);
 // Discovery-only rows remain searchable without filling the network with unrelated stars.
 return rows.filter(l=>chosen.has(l.id));
}
function roleOf(l){return l.catalogStatus==="discovered"?"discovered":l.role==="fork"?"fork":"primary"}
function repoOwner(l){return str(l.repo).replace(/^https:\/\/github\.com\//i,"").split("/")[0]}
function coverageOf(l,coverage){
 if(l.catalogStatus==="discovered")return "not-crawled";
 const status=coverage.get(l.id)?.status;return ["complete","partial","unavailable"].includes(status)?status:"not-recorded";
}
// Coverage is a partition of directory identities, not a count of coverage records.
function coverageFunnel(c,coverage){
 const out={tracked:0,complete:0,partial:0,unavailable:0,notRecorded:0,discoveryOnly:0,latestCompleteAt:null};
 for(const l of c.values()){
  const status=coverageOf(l,coverage);
  if(status==="not-crawled"){out.discoveryOnly++;continue}
  out.tracked++;
  out[status==="not-recorded"?"notRecorded":status]++;
  const stamp=coverage.get(l.id)?.lastCompleteAt;
  if(Number.isFinite(Date.parse(stamp))&&(!out.latestCompleteAt||Date.parse(stamp)>Date.parse(out.latestCompleteAt)))out.latestCompleteAt=stamp;
 }
 return out;
}
function observedCount(id,coverage,summary){return coverage.get(id)?.status==="complete"||coverage.get(id)?.status==="partial"?summary.get(id)?.count??null:null}
function sortCatalog(c,opts={}){const {query="",domain="",status="",owner="",coverageFilter="",sourceFilter="",sort="name",coverage=new Map(),mergeCounts=new Map()}=opts;
 const rows=filterCatalog(c,query,domain,"").filter(l=>(!status||(status==="tracked"?l.catalogStatus==="tracked":roleOf(l)===status))&&(!owner||repoOwner(l).toLowerCase().includes(owner.toLowerCase()))&&(!coverageFilter||coverageOf(l,coverage)===coverageFilter)&&(!sourceFilter||sourceLabels(l).includes(sourceFilter)));
 if(sort==="balanced"&&finder){
   const positions=new Map(finder.orderRepos(rows.map(l=>l.repo||""),query).map((repo,i)=>[repo,i]));
   return rows.sort((a,b)=>positions.get(a.repo)-positions.get(b.repo));
 }
 const names=(a,b)=>a.name.localeCompare(b.name)||str(a.repo).localeCompare(str(b.repo));
 return rows.sort((a,b)=>sort==="merges"?((observedCount(b.id,coverage,mergeCounts)??-1)-(observedCount(a.id,coverage,mergeCounts)??-1)||names(a,b)):sort==="owner"?(repoOwner(a).localeCompare(repoOwner(b))||names(a,b)):sort==="domain"?(str(a.domain).localeCompare(str(b.domain))||names(a,b)):names(a,b));
}
function scopedEvidence(data,role){const libs=new Map([...data.libs].filter(([id,l])=>roleOf(l)===role));return {...data,libs,records:data.records.filter(r=>libs.has(r.library)),coverage:new Map([...data.coverage].filter(([id])=>libs.has(id)))}}
function baseBucket(r,l){const base=str(r.baseRef),def=str(l.branch||l.defaultBranch);return !base||!def?"unknownBaseCount":base===def?"defaultCount":"otherBranchCount"}
// The chart never silently substitutes a stale/mismatched snapshot or rank.
function historySelection(history,stamp,observedAt,key,period,expected){
 if(history?.schemaVersion!==1||!stamp||history.historyStamp!==stamp||history.observedAt!==observedAt)return {error:"Contribution history is unavailable for this exact leaderboard snapshot."};
 const item=history.entries?.[key]?.[period];if(!item)return {error:"No history entry available for this exact scope and range."};
 if(!Number.isSafeInteger(expected)||item.total!==expected||!Number.isSafeInteger(item.undated)||item.undated<0||!Array.isArray(item.points))return {error:"History does not match the selected leaderboard count."};
 let sum=0,previous="",components=[0,0,0,0,0];const points=[];
 for(const p of item.points){if(!Array.isArray(p)||!/^\d{4}-\d{2}(?:-\d{2})?$/.test(p[0])||p[0]<=previous||!Number.isSafeInteger(p[1])||p[1]<=0)return {error:"Malformed history buckets."};if(p.length!==7||p.slice(2).some(n=>!Number.isSafeInteger(n)||n<0)||p.slice(2,5).reduce((a,b)=>a+b,0)!==p[1]||p[5]+p[6]!==p[1])return {error:"History components do not reconcile."};previous=p[0];sum+=p[1];components=p.slice(2).map((n,i)=>components[i]+n);points.push([p[0],sum,...components])}
 if(sum+item.undated!==expected)return {error:"History does not reconcile with dated and undated counts."};
 return {points,total:expected,dated:sum,undated:item.undated};
}
function resolveHistoryRoute(search,reg,summary){
 const q=new URLSearchParams(search),keys=["author","library","repo"],chosen=keys.filter(k=>q.has(k));
 if(!chosen.length)return {none:true};
 if(chosen.length!==1||[...keys,"role","period"].some(k=>q.getAll(k).length>1))return {error:"Ambiguous contribution history link."};
 const kind=chosen[0],value=q.get(kind),period=q.get("period")||"all";let role=q.get("role")||"primary";
 if(!["all","2027","30","90"].includes(period)||!["primary","fork"].includes(role)||!value||value.length>200)return {error:"Invalid contribution history link."};
 if(kind==="author"){
  const canonical=/^(?:id:[1-9]\d*|login:[A-Za-z0-9-]{1,39}(?:\[bot\])?)$/i.test(value),matches=arr(summary?.users).filter(u=>str(u.actorKey)&&(canonical?u.actorKey.toLowerCase()===value.toLowerCase():str(u.actor).toLowerCase()===value.toLowerCase()));
  if(matches.length!==1)return {error:matches.length?"Ambiguous contributor login; use the stable author key.":"Contributor identity not found in the current snapshot."};
  const u=matches[0];return {library:false,id:u.actorKey,name:u.actor,role,period};
 }
 const lower=value.toLowerCase(),matches=[...reg.values()].filter(l=>kind==="library"?l.id.toLowerCase()===lower:[l.repo,repoLink(l),...arr(l.identityAliases).map(a=>a.repo)].some(s=>repositorySlug(s)===repositorySlug(value)));
 if(matches.length!==1)return {error:matches.length?"Ambiguous repository identity.":"Repository not found in the directory."};
 const l=matches[0];if(l.catalogStatus!=="tracked")return {error:"Discovery-only repository: no tracked contribution history."};
 const actualRole=roleOf(l);if(q.has("role")&&role!==actualRole)return {error:"Repository belongs to the other leaderboard role."};
 return {library:true,id:l.id,name:l.name,role:actualRole,period};
}
function historyURL(href,route){
 const u=new URL(href);for(const k of ["author","library","repo","role","period"])u.searchParams.delete(k);
 if(route){u.searchParams.set(route.library?"library":"author",route.id);u.searchParams.set("role",route.role);u.searchParams.set("period",route.period);u.hash="leaderboards";}
 return u.href;
}
const api={attentionSeries,monthlyEndpoints,nearestHistoryPoint,registrationPoints,resolveHistoryRoute,historyURL,historySelection,normalize,counts,safeURL,catalog,applyIdentityOverlay,numericRepositoryId,repoLink,pageRows,filterCatalog,sourceLabels,graphSubset,roleOf,sortCatalog,scopedEvidence,baseBucket,coverageOf,coverageFunnel};if(typeof module!=="undefined"&&module.exports)module.exports=api;
if(!root.document)return;
const $=id=>document.getElementById(id), el=(tag,t,cls)=>{let e=document.createElement(tag);if(t!=null)e.textContent=t;if(cls)e.className=cls;return e;};
const link=(label,url)=>{const u=safeURL(url)||(/^[\w.-]+\/[\w.-]+$/.test(str(url))?safeURL("https://github.com/"+url):null);if(!u)return el("span",label);const a=el("a",label);a.href=u;return a};
const replace=(id,...children)=>$(id).replaceChildren(...children);
const text=(id,v)=>{$(id).textContent=v};
let data=normalize({},{}),selection=null,summary=null,rawLoaded=false,rawBusy=false,registry=catalog({},{}),cardPage=0,boardPages={library:0,user:0},directoryLoaded=false,discoveryLoaded=false;
function renderCoverage(evidenceLoaded){
 const f=coverageFunnel(registry,data.coverage);
 text("crawlCount",directoryLoaded?f.tracked:"—");
 text("coverageTracked",directoryLoaded?f.tracked:"—");
 text("coverageDiscovery",directoryLoaded&&discoveryLoaded?f.discoveryOnly:"—");
 for(const [id,k] of [["coverageComplete","complete"],["coveragePartial","partial"],["coverageUnavailable","unavailable"],["coverageNotRecorded","notRecorded"]])text(id,directoryLoaded&&evidenceLoaded?f[k]:"—");
 text("coverageLastComplete",directoryLoaded&&evidenceLoaded?(f.latestCompleteAt?new Date(f.latestCompleteAt).toISOString():"No complete timestamp recorded"):"Coverage data unavailable");
}
function paginate(host,p,onPage){
 const prev=el('button','← Previous'),next=el('button','Next →'),label=el('span',p.total?'Page '+(p.page+1)+' of '+p.pages+' · '+p.total+' results':'No results');
 prev.disabled=p.page===0;next.disabled=p.page+1>=p.pages;
 prev.dataset.pageDirection="previous";next.dataset.pageDirection="next";
 // Only an activated pager requests focus restoration. Redraws from filters,
 // selections and refreshed data never move focus into a pager.
 function move(n,direction){
  onPage(n);
  const updated=$(host.id);
  const enabled=updated?.querySelector('[data-page-direction="'+direction+'"]:not(:disabled)')||updated?.querySelector('button:not(:disabled)');
  enabled?.focus();
 }
 prev.addEventListener('click',()=>move(p.page-1,"previous"));next.addEventListener('click',()=>move(p.page+1,"next"));host.replaceChildren(prev,label,next);
}

function options(id,values){const s=$(id);while(s.options.length>1)s.remove(1);for(const value of [...new Set(values.filter(Boolean))].sort()){const o=el("option",value);o.value=value;s.append(o)}}
function edges(){return [...data.libs.values()].flatMap(l=>l.links.filter(e=>data.libs.has(e?.target)&&(!$("kind").value||e.kind===$("kind").value)).map(e=>({...e,from:l.id})))}
function select(id){selection=id;drawGalaxy();}
function details(id){
 const l=registry.get(id);if(!l){replace("catalogDetail");replace("detail",el("p","SELECT A STAR","eyebrow"),el("h3","Discover a library"),el("p","Inspect its published scope, source pin and recorded relationships."));return;}
 const ds=[el("p",l.domain||"Library","eyebrow"),el("h3",l.name),el("span",l.status||"Status not recorded","badge"),el("p",l.description||"No description recorded."),el("p",l.scope||"No scope supplied."),el("p","Source pin: "+(l.head||"not recorded"))];
 const ext=el("p");ext.append(link("Repository ↗",repoLink(l))," · ",link("Website ↗",l.site));if(finder?.featured(l.repo||"")){
   const inspect=el("a","Browse Lean files ↗");
   inspect.href="./search/?tab=modules&repo="+encodeURIComponent(l.repo);
   ext.append(" · ",inspect);
 }
 if(l.repo==="constantterm/gln"){
   const bridges=el("a","Explore GLₙ bridges and statement reviews ↗");
   bridges.href="./bridges/";
   ext.append(" · ",bridges);
 }
 ds.push(ext);
 if(l.role==="fork")ds.push(el("p","Fork lineage · own-repository merges do not count as upstream acceptance."),link("Parent repository ↗",l.parentRepo));const coverage=data.coverage.get(id);if(l.catalogStatus==="discovered"){ds.push(el("p","Discovery listing only. Merge history and dependencies have not been audited."),el("p","Index-reported license (not audited): "+(l.license||"unknown")+" · kind: "+(l.projectKind||"unknown")));}else{ds.push(el("p","Crawl coverage: "+(coverageOf(l,data.coverage))+(coverage?.error?" · "+coverage.error:"")));if(coverage?.lastCompleteAt)ds.push(el("p","Last complete: "+coverage.lastCompleteAt));}
 if(arr(l.discoverySources).length){
  ds.push(el("h4","Source provenance"));
  for(const p of l.discoverySources){
   ds.push(link(p.label+" source ↗",p.source),link(p.label+" cohort ↗",p.cohortURL));
   if(p.detail)ds.push(el("p",p.detail));
   if(p.head)ds.push(el("p","Source-specific pin: "+p.head),link("Exact source revision ↗",p.headURL));
   for(const item of arr(p.extraLinks))ds.push(link(item.label,item.url));
  }
 }
 if(arr(l.registrationEvidence).length){
  const results=new Set(l.registrationEvidence.map(r=>r.id));
  ds.push(el("h4","Palomar registrations"),el("p",results.size+" distinct registered result ID(s) · "+l.registrationEvidence.length+" exact observed version receipt(s). Registrations are not merge or independently audited proof counts."));
  const list=el("ul");
  for(const r of l.registrationEvidence){const row=el("li");row.append(el("p",r.title),link(r.id+" v"+r.version,r.recordURL)," · ",link("Original source "+r.commit.slice(0,8)+" ↗",r.sourceURL));list.append(row)}
  ds.push(list,link("Registered results evidence page ↗","https://svyable.github.io/LibLib/registrations/"));
  if(l.registrationIdentity)ds.push(el("p","Observed public GitHub repository ID: "+l.registrationIdentity.githubRepositoryId+" (no author-account mapping)."),link("Repository identity source ↗",l.registrationIdentity.source));
 }
 if(l.catalogStatus==="discovered"){
  const o=l.identityObservation;
  if(o){
   const lic=o.githubLicenseMetadata?.spdx_id;
   ds.push(el("h4","Observed repository identity"),el("p","Historical index name: "+l.historicalRepo),link("Observed canonical repository ↗",o.canonical),el("p","Canonical name: "+o.canonical+" · GitHub ID: "+o.githubRepositoryId),
    el("p","Observed visibility: "+o.visibility+" · archived: "+(o.archived==null?"unknown":o.archived?"yes":"no")+" · default branch: "+(o.defaultBranch||"unknown")+" · fork: "+(o.fork==null?"unknown":o.fork?"yes":"no")),
    el("p","GitHub-reported license classifier (not audited): "+(lic==="NOASSERTION"?"unclassified (NOASSERTION)":lic||"unknown")),
    el("p","Observation window (UTC): "+arr(o.observedBetweenUTC).join(" to ")+" · not live completeness or proof evidence."),link("Repository metadata source ↗",o.sourceURL));
  }else if(l.registrationIdentity)ds.push(el("p","Only public repository ID observed; branch, archive, fork and license unknown."));else ds.push(el("p","Live repository identity observation unavailable · visibility, branch, archive, fork and GitHub license unknown."));
 }
 for(const a of arr(l.identityAliases))ds.push(el("p","Additional index alias: "+a.repo),...arr(a.source).map(p=>link(p.label+" pinned alias source ↗",p.source)));
 const related=edges().filter(e=>e.from===id||e.target===id);
 ds.push(el("h4","Recorded links ("+related.length+")"));const ul=el("ul");for(const e of related){const other=data.libs.get(e.from===id?e.target:e.from);const li=el("li");li.append(link(other.name,other.repo)," · ",str(e.kind)||"link"," · ",e.targetRevision?link("consumed "+e.targetRevision.slice(0,8),"https://github.com/"+data.libs.get(e.target).repo+"/tree/"+e.targetRevision):el("span","consumed pin unknown")," · ",link("manifest",e.source));ul.append(li)}if(!related.length)ul.append(el("li","No matching recorded links."));ds.push(ul);
 const close=el("button","Clear selection");close.addEventListener("click",()=>select(null));ds.push(close);replace("detail",...ds);if($("catalogView").value!=="network"){const target=$("catalogDetail");target.replaceChildren(el("div"));const copy=el("aside");for(const node of ds.slice(0,-1))copy.append(node.cloneNode(true));const btn=el("button","Clear selection");btn.addEventListener("click",()=>select(null));copy.append(btn);target.replaceChildren(copy)}else replace("catalogDetail");
}
function drawGalaxy(){
 const query=$("search").value.toLowerCase(),domain=$("domain").value;
 const view=$("catalogView").value,mergeCounts=new Map(arr(summary?.libraries).map(x=>[x.library,x]));$("networkPanel").hidden=view!=="network";const all=sortCatalog(registry,{query,domain,status:$("catalogStatus").value,owner:$("ownerFilter").value,coverageFilter:$("coverageFilter").value,sourceFilter:$("sourceFilter").value,sort:$("catalogSort").value,coverage:data.coverage,mergeCounts});const ls=graphSubset(all,edges(),selection);
 const ids=new Set(ls.map(l=>l.id));if(selection&&!all.some(l=>l.id===selection))selection=null;
 const es=edges().filter(e=>ids.has(e.from)&&ids.has(e.target)),related=new Set(es.filter(e=>e.from===selection||e.target===selection).flatMap(e=>[e.from,e.target]));
 const graph=$("graph");graph.replaceChildren();
 const svg=(tag,attrs)=>{let e=document.createElementNS("http://www.w3.org/2000/svg",tag);for(const[k,v]of Object.entries(attrs))e.setAttribute(k,v);return e};
 const pos=new Map();
 for(let i=0;i<ls.length;i++){const a=2*Math.PI*i/Math.max(1,ls.length)-Math.PI/2;const ring=ls.length>14?(i%2?1:.58):1;pos.set(ls[i].id,[480+Math.cos(a)*340*ring,310+Math.sin(a)*220*ring]);}
 for(const e of es){const a=pos.get(e.from),b=pos.get(e.target);graph.append(svg("line",{x1:a[0],y1:a[1],x2:b[0],y2:b[1],class:"edge"+(selection&&e.from!==selection&&e.target!==selection?" dim":"")}))}
 for(const l of ls){const [x,y]=pos.get(l.id),g=svg("g",{class:"star"+(selection===l.id?" selected":related.has(l.id)?" connect":selection?" dim":""),tabindex:"0",role:"button","aria-label":"Select "+l.name,"aria-pressed":String(selection===l.id)});g.append(svg("circle",{cx:x,cy:y,r:ls.length>24?11:18}));let t=svg("text",{x,y:y+(ls.length>24?24:38),"text-anchor":"middle","font-size":ls.length>24?10:17});t.textContent=ls.length>24&&l.name.length>13?l.name.slice(0,12)+"…":l.name;g.append(t);g.addEventListener("click",()=>select(l.id));g.addEventListener("keydown",ev=>{if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();select(l.id);const next=[...graph.querySelectorAll("g")].find(n=>n.getAttribute("aria-label")==="Select "+l.name);next?.focus()}});graph.append(g)}
 if(!ls.length){const t=svg("text",{x:480,y:310,"text-anchor":"middle",fill:"#a8b8d2","font-size":"22"});t.textContent="No matching libraries";graph.append(t)}
 text("mapcount",ls.length+" stars · "+es.length+" links");text("filterStatus",all.length+" matching repositories of "+registry.size+" · map shows "+ls.length+" tracked/selected stars (at most 50).");const p=pageRows(all,cardPage);cardPage=p.page;
 const cards=p.rows.map(l=>{const a=el("article",null,selection===l.id?"active":""),b=el("button",l.name);b.addEventListener("click",()=>{select(l.id);$(view==="network"?"detail":"catalogDetail").scrollIntoView({block:"nearest",behavior:"instant"})});a.append(el("span",l.catalogStatus==="discovered"?sourceLabels(l).join(" + ")+" · not crawled":l.role==="fork"?"Fork · local history":l.domain||"Unclassified","badge"),el("h3").appendChild(b).parentElement,el("p",l.description||"Description unavailable"),el("p",repoOwner(l)+" · "+coverageOf(l,data.coverage)),link("Repository ↗",repoLink(l)));return a});if(view==="directory"&&p.rows.length){const wrap=el("div",null,"tablewrap directory"),t=el("table"),h=el("thead"),r=el("tr"),body=el("tbody");for(const k of ["Repository","Owner","Role","Domain","Sources","Coverage","Observed merges"])r.append(el("th",k));h.append(r);for(const l of p.rows){const tr=el("tr"),button=el("button",l.name);button.addEventListener("click",()=>select(l.id));const td=el("td");td.append(button,link(" ↗",repoLink(l)));tr.append(td,el("td",repoOwner(l)),el("td",roleOf(l)),el("td",l.domain||"—"),el("td",sourceLabels(l).join(", ")||"Tracked registry"),el("td",coverageOf(l,data.coverage)),el("td",observedCount(l.id,data.coverage,mergeCounts)==null?"—":String(observedCount(l.id,data.coverage,mergeCounts))+(coverageOf(l,data.coverage)==="partial"?"+":"")));body.append(tr)}t.append(h,body);wrap.append(t);replace("cards",wrap)}else replace("cards",...(cards.length?cards:[el("p","No matching entries.","empty")]));paginate($("cardPages"),p,n=>{cardPage=n;drawGalaxy();$("cardPages").scrollIntoView({block:"nearest"})});details(selection);
}
let historyCache=null,chartRequest=0,chartTrigger=null,routeRequest=0,routeBooted=false,closingFromPop=false;
const formatNum=n=>new Intl.NumberFormat().format(n);
const svgEl=(tag,attrs={},value=null)=>{const n=document.createElementNS("http://www.w3.org/2000/svg",tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(value!==null)n.textContent=value;return n};
// Render from exact cumulative UTC observations. Connecting steps hold the last
// observed count until the next recorded day, never infer prehistory.
function monthlyEndpoints(points){
 const months=new Map();for(const p of points)months.set(p[0].slice(0,7),p);return [...months.values()];
}
function nearestHistoryPoint(times,target){
 let lo=0,hi=times.length-1;while(lo<hi){const m=(lo+hi)>>1;if(times[m]<target)lo=m+1;else hi=m}
 return lo>0&&Math.abs(times[lo-1]-target)<=Math.abs(times[lo]-target)?lo-1:lo;
}
let historyVisualSerial=0;
function plotHistory(points,lines,unit='observed merges'){
 const suffix=++historyVisualSerial,fillId='historyFill'+suffix,glowId='historyGlow'+suffix;
 const shell=el("div",null,"history-plot"),svg=svgEl("svg",{viewBox:"0 0 720 320",role:"img","aria-label":"Cumulative "+unit+" by recorded UTC date",class:"history-chart"});
 const times=points.map(p=>Date.parse(p[0]+(p[0].length===7?"-01":"")+"T00:00:00Z")),min=times[0],max=times.at(-1),peak=points.at(-1)[1],left=64,right=684,top=34,bottom=272;
 const x=i=>min===max?(left+right)/2:left+(right-left)*(times[i]-min)/(max-min),y=n=>bottom-(bottom-top)*n/Math.max(1,peak);
 const defs=svgEl("defs"),gradient=svgEl("linearGradient",{id:fillId,x1:"0",x2:"0",y1:"0",y2:"1"}),glow=svgEl("filter",{id:glowId,x:"-30%",y:"-30%",width:"160%",height:"160%"});
 gradient.append(svgEl("stop",{offset:"0%","stop-color":"#4ce8ff","stop-opacity":".19"}),svgEl("stop",{offset:"100%","stop-color":"#4ce8ff","stop-opacity":"0"}));glow.append(svgEl("feGaussianBlur",{stdDeviation:"2.4",result:"blur"}));const merge=svgEl("feMerge");merge.append(svgEl("feMergeNode",{in:"blur"}),svgEl("feMergeNode",{in:"SourceGraphic"}));glow.append(merge);defs.append(gradient,glow);svg.append(defs);
 const ticks=[...new Set(Array.from({length:5},(_,i)=>Math.round(peak*i/4)))];for(const n of ticks){let yy=y(n);svg.append(svgEl("line",{x1:left,x2:right,y1:yy,y2:yy,stroke:"#26415b","stroke-dasharray":n?"3 5":"",opacity:n?0.7:1}),svgEl("text",{x:left-8,y:yy+4,"text-anchor":"end",fill:"#afc9e0","font-size":14},formatNum(n)))}
 const xIndices=[...new Set(Array.from({length:5},(_,i)=>nearestHistoryPoint(times,min+(max-min)*i/4)))];const shown=[];for(const idx of xIndices){if(!shown.length||idx===points.length-1||x(idx)-x(shown.at(-1))>=100)shown.push(idx)}
 if(shown.length>1&&x(shown.at(-1))-x(shown.at(-2))<84)shown.splice(shown.length-2,1);
 for(const idx of shown){const xx=x(idx);svg.append(svgEl("line",{x1:xx,x2:xx,y1:top,y2:bottom,stroke:"#203950","stroke-dasharray":"3 5"}),svgEl("text",{x:xx,y:bottom+25,"text-anchor":idx===0?"start":idx===points.length-1?"end":"middle",fill:"#afc9e0","font-size":13},points[idx][0]))}
 const pathFor=col=>{let d="M "+x(0)+" "+y(points[0][col]);for(let i=1;i<points.length;i++)d+=" H "+x(i)+" V "+y(points[i][col]);return d};
 if(points.length>1)svg.append(svgEl("path",{d:pathFor(1)+" V "+bottom+" H "+x(0)+" Z",fill:"url(#"+fillId+")","aria-hidden":"true","data-series":"1-fill"}));
 for(const [col,label,color] of lines.slice().reverse()){const line=svgEl("path",{d:pathFor(col),fill:"none",stroke:color,"stroke-width":col===1?3.5:2.6,"stroke-linejoin":"round","stroke-linecap":"round","data-series":col,class:"history-line",pathLength:1,filter:col===1?"url(#"+glowId+")":""});svg.append(line)}
 const cross=svgEl("line",{x1:right,x2:right,y1:top,y2:bottom,stroke:"#e5f8ff","stroke-width":1.2,"stroke-dasharray":"4 5",opacity:.85}),markers=new Map();svg.append(cross);for(const [col,label,color] of lines){const dot=svgEl("circle",{r:col===1?5:4,fill:color,stroke:"#071321","stroke-width":1.5,"data-series":col+"-point"});markers.set(col,dot);svg.append(dot)}
 const readout=el("div",null,"history-readout"),date=el("strong"),values=el("div",null,"history-readout-values"),range=el("input");range.type="range";range.min=0;range.max=points.length-1;range.step=1;range.value=points.length-1;range.setAttribute("aria-label","Explore recorded observation dates");range.disabled=points.length===1;
 const vals=lines.map(([col,label,color])=>{const cell=el("span");cell.style.color=color;values.append(cell);return [col,label,cell]});readout.append(date,values);
 function select(i){i=Math.max(0,Math.min(points.length-1,i));const p=points[i],xx=x(i);range.value=i;range.setAttribute("aria-valuetext",p[0]+": "+formatNum(p[1])+" "+unit);cross.setAttribute("x1",xx);cross.setAttribute("x2",xx);date.textContent=p[0]+" UTC";for(const [col,label,cell] of vals){cell.textContent=label+" "+formatNum(p[col]);const dot=markers.get(col);dot.setAttribute("cx",xx);dot.setAttribute("cy",y(p[col]))}}
 const pointer=e=>{const rect=svg.getBoundingClientRect(),px=(e.clientX-rect.left)*720/Math.max(1,rect.width),target=min+(max-min)*Math.max(0,Math.min(1,(px-left)/(right-left)));select(nearestHistoryPoint(times,target))};
 svg.addEventListener("pointermove",e=>{if(e.pointerType==="mouse"||e.pointerType==="pen")pointer(e)});svg.addEventListener("pointerdown",pointer);range.addEventListener("input",()=>select(Number(range.value)));select(points.length-1);
 shell.append(readout,svg,range,el("p","Hover, tap or use arrow keys on the date slider. Each step uses the exact cumulative count on a recorded date.","status"));return shell;
}

// Independent registry unit: one distinct registered result ID per matching
// original source or explicitly selected published author name. Never an account join.
function registrationPoints(snapshot,{repo=null,author=null}={}){
 if(snapshot?.schemaVersion!==1||(!repo&&!author)||repo&&author)return [];
 const selected=new Map();
 for(const e of arr(snapshot.entries)){
  if(e.status!=="registered"||!str(e.id)||!Number.isFinite(Date.parse(e.publishedAt)))continue;
  const matches=repo?repositorySlug(e.source?.repository)===repositorySlug(repo):arr(e.authors).includes(author);
  if(!matches)continue;
  const day=new Date(e.publishedAt).toISOString().slice(0,10),old=selected.get(e.id);
  if(!old||day<old)selected.set(e.id,day);
 }
 const bins=new Map();for(const day of selected.values())bins.set(day,(bins.get(day)||0)+1);
 let n=0;return [...bins].sort(([a],[b])=>a.localeCompare(b)).map(([day,count])=>[day,n+=count]);
}
let registrationCache=null;
async function attachRegistryLane(host,row,library,request){
 const panel=el("section",null,"history-registry");panel.append(el("h3","Palomar · registered results"),el("p","Independent unit: distinct registered result IDs, not merged PRs, versions, or a combined score. Bounded registry observation, not complete coverage.","status"));host.append(panel);
 try{
  if(!registrationCache){const r=await fetch("./registrations/registrations.json");if(!r.ok)throw Error("Unavailable");registrationCache=await r.json()}
  if(request!==chartRequest||!$("historyDialog").open)return;
  const snap=registrationCache,body=el("div");panel.append(el("p","Registry revision "+snap.revision+" · "+(snap.observedAtUTC||"observation date unavailable")+" · "+arr(snap.entries).length+" currently recorded result IDs.","status"),link("Registration cohort and sources ↗","https://svyable.github.io/LibLib/registrations/"));
  function render(query){const points=registrationPoints(snap,query);body.replaceChildren();if(!points.length){body.append(el("p","No matching result in this bounded cohort. This is not evidence of zero registrations.","empty"));return}body.append(el("p",formatNum(points.at(-1)[1])+" registered result IDs matched in the observed cohort.","status"),plotHistory(points,[[1,"Registered result IDs","#ffb7f5"]],"registered result IDs"));}
  if(library){const l=registry.get(row.id);if(l?.repo){panel.append(el("p","Exact original source repository: "+l.repo+". No attribution from preservation copies.","status"),body);render({repo:l.repo})}else panel.append(el("p","Original source repository unavailable.","empty"))}
  else{panel.append(el("p","No verified registry-to-GitHub contributor account link is present. Explore a published name independently; this is not attribution to the displayed GitHub account.","status"));const selector=el("select");selector.setAttribute("aria-label","Independent published registry author name");let none=el("option","Select published name");none.value="";selector.append(none);for(const name of [...new Set(arr(snap.entries).flatMap(e=>arr(e.authors)))].sort()){const op=el("option",name);op.value=name;selector.append(op)}const label=el("label","Published attribution (not account-linked) ");label.append(selector);panel.append(label,body);selector.addEventListener("change",()=>{if(selector.value)render({author:selector.value});else body.replaceChildren()})}
 }catch{if(request===chartRequest&&$("historyDialog").open)panel.append(el("p","Registry cohort unavailable; no registered-result count inferred.","empty"))}
}

// Public attention is a separate point-in-time lane. Numeric identity, not display name,
// joins accounts; repository keys must match the registered original repository or known ID.
function attentionSeries(snapshot,{kind,key,repo=null,githubId=null}={}){
 const nat=x=>Number.isSafeInteger(x)&&x>=0,id=x=>typeof x==="string"&&/^[1-9]\d*$/.test(x);
 if(snapshot?.schemaVersion!==1||!Array.isArray(snapshot.days)||!["repo","user"].includes(kind)||typeof key!=="string")return {error:"Attention snapshot is unavailable."};
 if(kind==="user"){if(!/^id:[1-9]\d*$/.test(key))return {error:"No verified numeric GitHub contributor identity."};githubId=key.slice(3)}
 const fields=kind==="repo"?["stars","forks"]:["followers","following"],days=new Map(),matches=[];
 for(const day of snapshot.days){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day?.day||"")||!Number.isFinite(Date.parse(day.day))||new Date(day.day).toISOString().slice(0,10)!==day.day||days.has(day.day)||!Array.isArray(day.rows))return {error:"Attention snapshot has conflicting day evidence."};
  const rows=day.rows.filter(r=>r.kind===kind&&r.key===key);
  if(rows.length>1)return {error:"Duplicate attention identity on the same date."};
  const row=rows[0];if(row?.status==="observed"){
   if(!id(row.githubId)||Object.keys(row.metrics||{}).sort().join(",")!==fields.slice().sort().join(",")||!fields.every(f=>nat(row.metrics[f]))||!Number.isFinite(Date.parse(row.observedAt))||row.observedAt.slice(0,10)!==day.day)return {error:"Invalid observed attention counter."};
   if(kind==="repo"&&!(githubId&&row.githubId===githubId)&&repositorySlug(row.requested)!==repositorySlug(repo))return {error:"Repository identity does not match the current registry."};
   if(githubId&&row.githubId!==githubId)return {error:"Attention identity changed; no mixed data shown."};
   matches.push(row);if(!githubId)githubId=row.githubId;
  }
  days.set(day.day,row||null);
 }
 if(!matches.length)return {error:"No observed public attention counters in this bounded cohort. Missing is not zero."};
 if(!matches.every(r=>r.githubId===githubId))return {error:"Attention identity changed; no mixed data shown."};
 const sorted=[...days.keys()].sort(),points=[];
 for(let t=Date.parse(sorted[0]);t<=Date.parse(sorted.at(-1));t+=86400000){const day=new Date(t).toISOString().slice(0,10),r=days.get(day);
  points.push({day,observedAt:r?.status==="observed"?r.observedAt:null,values:r?.status==="observed"?r.metrics:null,status:r?.status==="observed"?"observed":r?.status||"not-observed"});
 }
 return {githubId,fields,points,known:matches.length,name:matches.at(-1).name};
}
function plotAttention(series){
 const {points,fields}=series,colors=["#ffce75","#74e0e7"],labels=fields.map(f=>f[0].toUpperCase()+f.slice(1));
 const svg=svgEl("svg",{viewBox:"0 0 720 280",role:"img","aria-label":"Daily point-in-time "+labels.join(" and ")+" observations; missing dates are not connected",class:"history-chart"});
 const left=64,right=680,top=24,bottom=232,peak=points.reduce((max,p)=>p.values?Math.max(max,...fields.map(f=>p.values[f])):max,0),x=i=>points.length===1?(left+right)/2:left+(right-left)*i/(points.length-1),y=n=>bottom-(bottom-top)*n/Math.max(1,peak);
 for(const n of [...new Set([0,Math.round(peak/2),peak])])svg.append(svgEl("line",{x1:left,x2:right,y1:y(n),y2:y(n),stroke:"#26415b","stroke-dasharray":n?"3 5":""}),svgEl("text",{x:left-8,y:y(n)+4,"text-anchor":"end",fill:"#afc9e0","font-size":14},formatNum(n)));
 const endpointIndices=points.length===1?[0]:[0,points.length-1];for(const i of endpointIndices)svg.append(svgEl("text",{x:x(i),y:bottom+25,"text-anchor":points.length===1?"middle":i===0?"start":"end",fill:"#afc9e0","font-size":14},points[i].day));
 for(const [j,f] of fields.entries()){
  let d="",segments=0,previous=false;
  for(const [i,p] of points.entries()){
   if(!p.values){previous=false;continue}
   if(!previous){d+=" M "+x(i)+" "+y(p.values[f]);segments++}else d+=" L "+x(i)+" "+y(p.values[f]);
   previous=true;
  }
  if(series.known>1)svg.append(svgEl("path",{d,fill:"none",stroke:colors[j],"stroke-width":2.5,"stroke-linecap":"round","data-attention-series":f,"data-segments":segments}));
  for(const [i,p] of points.entries())if(p.values){
   const dot=j===0?svgEl("circle",{cx:x(i),cy:y(p.values[f]),r:6,fill:colors[j],stroke:"#071321","stroke-width":1.5}):svgEl("rect",{x:x(i)-4,y:y(p.values[f])-4,width:8,height:8,fill:colors[j],stroke:"#071321","stroke-width":1.5});
   dot.setAttribute("data-attention-point",f);dot.append(svgEl("title",{},p.day+" "+labels[j]+" "+formatNum(p.values[f])));svg.append(dot);
  }
 }
 const shell=el("div",null,"history-plot"),readout=el("div",null,"history-readout"),date=el("strong"),values=el("div",null,"history-readout-values"),range=el("input");
 range.type="range";range.min=0;range.max=points.length-1;range.step=1;range.disabled=points.length===1;range.setAttribute("aria-label","Explore daily attention observations");
 const vals=fields.map((f,j)=>{const a=el("span");a.style.color=colors[j];values.append(a);return [f,a]});
 function select(i){const p=points[Math.max(0,Math.min(points.length-1,i))];range.value=i;date.textContent=p.day+" UTC";for(const [j,[f,cell]] of vals.entries())cell.textContent=labels[j]+": "+(p.values?formatNum(p.values[f]):"not observed");range.setAttribute("aria-valuetext",p.day+(p.values?": "+fields.map(f=>f+" "+p.values[f]).join(", "):": not observed"))}
 const cross=svgEl("line",{x1:right,x2:right,y1:top,y2:bottom,stroke:"#e5f8ff","stroke-dasharray":"4 5",opacity:.7,"aria-hidden":"true"});svg.append(cross);
 function show(i){i=Math.max(0,Math.min(points.length-1,i));select(i);cross.setAttribute("x1",x(i));cross.setAttribute("x2",x(i))}
 range.addEventListener("input",()=>show(Number(range.value)));svg.addEventListener("pointerdown",e=>{const rect=svg.getBoundingClientRect();show(Math.round((e.clientX-rect.left)*720/Math.max(1,rect.width)/(right-left)*(points.length-1)-left/(right-left)*(points.length-1)))});
 readout.append(date,values);show(points.length-1);shell.append(readout,svg,range);return shell;
}
let attentionCache=null;
async function attachAttentionLane(row,library,request){
 const panel=$("socialHistory");panel.replaceChildren(el("h3","GitHub · public attention"),el("p","Separate UTC daily counter observations; they may rise or fall. Not cumulative merges, not an impact score, and not limited to the selected merge period.","status"));
 try{
  if(!attentionCache){const r=await fetch("./social/signals.json",{cache:"no-store"});if(!r.ok)throw Error("Unavailable");attentionCache=await r.json()}
  if(request!==chartRequest||!$("historyDialog").open)return;
  const l=library?registry.get(row.id):null,selector=library?{kind:"repo",key:row.id,repo:l?.repo,githubId:l?numericRepositoryId(l):null}:{kind:"user",key:row.id};
  const series=attentionSeries(attentionCache,selector);
  const latest=arr(attentionCache.days).slice().sort((a,b)=>String(a.day).localeCompare(String(b.day))).at(-1);
  if(latest&&Array.isArray(latest.rows)){const coverage=k=>{const rows=latest.rows.filter(r=>r.kind===k);return rows.filter(r=>r.status==="observed").length+"/"+rows.length};panel.append(el("p","Latest archive day "+latest.day+" · "+coverage("repo")+" tracked repos measured · "+coverage("user")+" selected accounts measured. "+(latest.day<new Date().toISOString().slice(0,10)?"Current UTC day not yet observed. ":"")+"Bounded observation, not full coverage.","status"))}
  if(series.error){panel.append(el("p",series.error,"empty"));return}
  const last=series.points.filter(p=>p.values).at(-1),first=series.points.find(p=>p.values);
  panel.append(el("p",series.known+" measured UTC date"+(series.known===1?"":"s")+" · First observation "+first.day+" · Latest exact observation "+last.observedAt+" · GitHub ID "+series.githubId+".","status"),
   plotAttention(series),el("p",library?"Repository stars and forks are public GitHub counters; a fork has its own identity.":"Followers and following are public account counters; GitHub does not expose an account stars-received metric.","status"));
  const details=el("details"),heading=el("summary","View exact attention observations"),wrap=el("div",null,"tablewrap"),table=el("table"),thead=el("thead"),head=el("tr"),body=el("tbody");
  head.append(...["UTC day",...series.fields,"Status"].map(f=>el("th",f)));thead.append(head);
  for(const p of series.points){const tr=el("tr");tr.append(el("td",p.day),...series.fields.map(f=>el("td",p.values?formatNum(p.values[f]):"—")),el("td",p.status));body.append(tr)}
  table.append(thead,body);wrap.append(table);details.append(heading,wrap);panel.append(details);
  panel.append(link("Raw observed snapshot ↗","https://svyable.github.io/LibLib/social/signals.json"));
 }catch{if(request===chartRequest&&$("historyDialog").open)panel.append(el("p","Attention observation data unavailable; no zero counts inferred.","empty"))}
}

function attachExtendedEvidence(row,library,role,request){
 const host=$("extendedEvidence"), l=library?registry.get(row.id):null, current=()=>request===chartRequest&&$("historyDialog").open;
 host.replaceChildren(el("p","Loading independent evidence layers…","status"));
 const selector={library,key:row.id,repo:l?.repo??null,githubId:l?numericRepositoryId(l):null,role};
 import("./evidence-lanes.mjs?v=ba012f51f751").then(m=>{if(current())return m.renderExtended(host,selector,current)}).catch(()=>{if(current())host.replaceChildren(el("p","Independent evidence layers unavailable; no zero or role inferred.","empty"))});
}
function sameHistorySnapshot(a,b){return !!a?.historyStamp&&a.historyStamp===b?.historyStamp&&a.observedAt===b?.observedAt&&b.schemaVersion===1}
async function fetchSnapshotJSON(path,query){const r=await fetch("./"+path+"?"+query,{cache:"no-store"});if(!r.ok)throw Error("Unavailable");return r.json()}
// A login alone can be reassigned. Use only an observed numeric GitHub user ID.
function appendProfile(host,key,name,expanded=false){
 const m=/^id:([1-9]\d*)$/.exec(key);
 if(!m||typeof name!=="string"||!Number.isSafeInteger(Number(m[1]))||!/^[-a-z0-9]{1,39}$/i.test(name))return;
 const id=Number(m[1]),a=el("a",expanded?"Contributor profile →":"Profile","profile-link");
 a.href="./profiles/?id="+id;
 a.setAttribute("aria-label","Profile for "+name);
 if(!expanded){host.append(a);return}
 // Keep async matches in their own node when the dialog switches to another account.
 const links=el("div",null,"profile-links");
 links.append(a,link("GitHub ↗","https://github.com/"+name));
 host.append(links);
 import("./profiles/links.mjs").then(({enhance})=>enhance(links,id)).catch(()=>{});
}
function historyDialog(row,library,trigger,fromRoute=false){
 const role=$("boardRole").value,period=$("period").value,request=++chartRequest,d=$("historyDialog"),host=$("historyContent");let source=rawLoaded?data:summary,expected=row.merge;
 replace("historyProfile");
 if(!library)appendProfile($("historyProfile"),row.id,row.name,true);
 const href=historyURL(location.href,{library,id:row.id,role,period});if(href!==location.href){if(fromRoute)history.replaceState(history.state,'',href);else history.pushState({...history.state,liblibChart:true},'',href)}$("historyShare").href=href;$("historyShare").hidden=false;$("historyCopy").hidden=false;text("historyCopy","Copy link");
 closingFromPop=false;chartTrigger=trigger;text("historyTitle",row.name);text("historySubtitle",(library?"Library":"Contributor")+" · "+(role==="fork"?"Fork local":"Primary repositories")+" · "+({all:"All observed time","2027":"2027","30":"Last 30 days","90":"Last 90 days"}[period]||period));host.replaceChildren(el("p","Loading exact snapshot…","status"));if(!d.open)d.showModal();$("historyClose").focus();attachAttentionLane(row,library,request);attachExtendedEvidence(row,library,role,request);
 (async()=>{try{
  let hist=historyCache;
  if(!sameHistorySnapshot(source,hist))hist=await fetchSnapshotJSON("history.json","snapshot="+encodeURIComponent(source?.historyStamp||"unknown"));
  if(request!==chartRequest||!d.open)return;
  const key=library?"library:"+row.id:"author:"+role+":"+row.id;
  if(!sameHistorySnapshot(source,hist)){
   if(rawLoaded||period!=="all"){host.replaceChildren(el("p","Receipts and history are from different snapshots. Reload the page and select this range again; no mixed counts are shown.","empty"));return}
   // One bounded coherent-pair refresh, not a full receipt download.
   const nonce="refresh="+Date.now()+"-"+request;
   const [freshSummary,freshHistory]=await Promise.all([fetchSnapshotJSON("leaderboard.json",nonce),fetchSnapshotJSON("history.json",nonce)]);
   if(request!==chartRequest||!d.open)return;
   if(!sameHistorySnapshot(freshSummary,freshHistory)){host.replaceChildren(el("p","Contribution history is unavailable for this exact leaderboard snapshot. Try again after deployment settles.","empty"));return}
   const refreshedRow=library?arr(freshSummary.libraries).find(x=>x.library===row.id):arr(freshSummary.users).find(x=>x.actorKey===row.id);
   const refreshedCount=library?refreshedRow?.count:refreshedRow?.[role+"Count"];
   const checked=historySelection(freshHistory,freshSummary.historyStamp,freshSummary.observedAt,key,period,refreshedCount);
   if(checked.error){host.replaceChildren(el("p",checked.error,"empty"));return}
   if(rawLoaded){host.replaceChildren(el("p","Full receipts changed during refresh. Reload the page to select a coherent snapshot.","empty"));return}
   const restore=!!chartTrigger;summary=freshSummary;source=summary;hist=freshHistory;expected=refreshedCount;data=normalize({libraries:[...data.libs.values()]},summary);renderCoverage(true);drawGalaxy();drawBoards();
   if(restore)chartTrigger=[...document.querySelectorAll("button.history-name")].find(b=>b.dataset.historyId===row.id&&b.dataset.historyKind===(library?"library":"author"))||null;
   text("reuseCount",summary?.totals?.records??"—");text("peopleCount",summary?.totals?.users??"—");const status=$("dataStatus");status.textContent=status.textContent.replace(/^Observed [^·]+·/,"Observed "+summary.observedAt+" ·");
   if(!library&&refreshedRow?.actor&&refreshedRow.actor!==row.name){
    text("historyTitle",refreshedRow.actor);
    replace("historyProfile");
    appendProfile($("historyProfile"),row.id,refreshedRow.actor,true);
   }
  }
  historyCache=hist;
  const selection=historySelection(hist,source?.historyStamp,source?.observedAt,key,period,expected);
  if(selection.error){host.replaceChildren(el("p",selection.error,"empty"));return}
  const stamp=el("p","Snapshot "+source.observedAt+" · "+(selection.points.every(p=>p[0].length===10)?"UTC daily":"UTC monthly (older snapshot)")+" buckets · "+(library?(data.coverage.get(row.id)?.status||"unknown")+" library coverage":"Observed across selected scope; coverage varies"),"status");
  const metrics=el("div",null,"history-metrics");for(const [label,value] of [["Dated merges",selection.dated],["Undated",selection.undated],["Leaderboard total",selection.total]]){const cell=el("div");cell.append(el("strong",formatNum(value)),el("span",label));metrics.append(cell)}
  host.replaceChildren(metrics,stamp,el("p","Cumulative observed confirmed merged PRs. Not stars, proof quality, or comprehensive historic activity. No invented pre-observation zero.","status"));
  if(!selection.points.length){host.append(el("p",selection.undated?"No dated merges; undated observed evidence is reported above.":library&&data.coverage.get(row.id)?.status!=="complete"?"No observations available for this library and range; coverage is incomplete.":"No observed receipts in this selected scope and range.","empty"));attachRegistryLane(host,row,library,request);return}
  const selector=el("select");selector.id="historyPartition";for(const [value,label] of [["branch","Branch destinations"],["evidence","Evidence path"]]){const op=el("option",label);op.value=value;selector.append(op)}const control=el("label","Chart components ");control.append(selector);const resolution=el("select");resolution.id="historyResolution";const daily=selection.points.every(p=>p[0].length===10);for(const [value,label] of [["day","Daily observations"],["month","Monthly endpoints"]]){const op=el("option",label);op.value=value;op.disabled=value==="day"&&!daily;resolution.append(op)}resolution.value=daily?"day":"month";const units=el("label","Date resolution ");units.append(resolution);const controls=el("div",null,"history-controls");controls.append(control,units);const pane=el("div");host.append(controls,pane);
  function partition(){const lines=selector.value==="evidence"?[[1,"Total","#62e6ea"],[5,"Native merges","#9cf7ac"],[6,"Canonical history","#eab7ff"]]:[[1,"Total","#62e6ea"],[2,"Default branch","#9cf7ac"],[3,"Other branch","#eab7ff"],[4,"Unknown base","#ffce75"]];const shown=resolution.value==='month'?monthlyEndpoints(selection.points):selection.points;const plot=plotHistory(shown,lines),legend=el("div",null,"history-legend");for(const [col,label,color] of lines){const l=el("label"),input=el("input");input.type="checkbox";input.checked=true;input.addEventListener("change",()=>{for(const path of plot.querySelectorAll('[data-series="'+col+'"],[data-series="'+col+'-point"],[data-series="'+col+'-fill"]'))path.style.visibility=input.checked?"visible":"hidden"});const swatch=el("span","●");swatch.style.color=color;l.append(input,swatch,label+" "+formatNum(selection.points.at(-1)[col]));legend.append(l)}pane.replaceChildren(legend,plot)}
  selector.addEventListener("change",partition);resolution.addEventListener("change",partition);partition();host.append(el("p","Each selected component partition sums to dated total; partitions overlap each other and are never added together. Proof, review and reuse are not recorded by current ingestion.","status"));const details=el("details"),heading=el("summary","View exact date-bucket table"),wrap=el("div",null,"tablewrap"),table=el("table"),thead=el("thead"),tr=el("tr"),tbody=el("tbody");tr.append(...["Date bucket","Total","Default branch","Other branch","Unknown base","Native merges","Canonical history"].map(t=>el("th",t)));thead.append(tr);
  for(const [date,...values] of selection.points){const row=el("tr");row.append(el("td",date),...values.map(n=>el("td",formatNum(n))));tbody.append(row)}table.append(thead,tbody);wrap.append(table);details.append(heading,wrap);host.append(details);attachRegistryLane(host,row,library,request);
 }catch{if(request===chartRequest&&d.open)host.replaceChildren(el("p","Contribution history is unavailable. Missing data is not zero activity.","empty"))}})();
}
$("historyClose").addEventListener("click",()=>$("historyDialog").close());
$("historyDialog").addEventListener("close",()=>{if($("historyDialog").open)return;chartRequest++;routeRequest++;if(!closingFromPop){history.replaceState(history.state,"",historyURL(location.href,null))}closingFromPop=false;if(chartTrigger?.isConnected&&(document.activeElement===document.body||$("historyDialog").contains(document.activeElement)))chartTrigger.focus();chartTrigger=null;});

$("historyCopy").addEventListener("click",async()=>{try{await navigator.clipboard.writeText($("historyShare").href);text("historyCopy","Copied")}catch{text("historyCopy","Use share link")}});
function routeError(message){
 replace("historyProfile");
 $("socialHistory").replaceChildren();$("extendedEvidence").replaceChildren();chartRequest++;chartTrigger=null;text("historyTitle","Contribution history");text("historySubtitle","Link unavailable");$("historyShare").hidden=true;$("historyCopy").hidden=true;$("historyContent").replaceChildren(el("p",message,"empty"));if(!$("historyDialog").open)$("historyDialog").showModal();$("historyClose").focus();
}
async function openRoute(){
 const token=++routeRequest,r=resolveHistoryRoute(location.search,registry,summary);
 if(r.none){if($("historyDialog").open){closingFromPop=true;$("historyDialog").close()}return}
 if(r.error){routeError(r.error);return}
 $("boardRole").value=r.role;$("period").value=r.period;$("metric").value="merge";
 if(r.period!=="all"&&!rawLoaded){await loadRaw();if(token!==routeRequest)return;if(!rawLoaded){routeError("Full receipts unavailable for this range.");return}}
 drawBoards();
 let merge;
 if(rawLoaded){const scoped=counts(scopedEvidence(data,r.role),r.period,"merge");const row=(r.library?scoped.libraries:scoped.users).find(u=>u.id===r.id);merge=row?.merge??(r.library?undefined:0)}
 else if(r.library){merge=arr(summary?.libraries).find(u=>u.library===r.id)?.count}
 else{const u=arr(summary?.users).find(u=>u.actorKey===r.id);merge=r.role==="fork"?u?.forkCount:u?.primaryCount}
 if(!Number.isSafeInteger(merge)){routeError("Leaderboard row is unavailable for this exact snapshot.");return}
 historyDialog({id:r.id,name:r.name,merge},r.library,null,true);
}
window.addEventListener("popstate",()=>{if(routeBooted)openRoute()});

function drawBoards(){
 const metric=$("metric").value,period=$("period").value,q=$("evidenceSearch").value.toLowerCase(),role=$("boardRole").value,scoped=scopedEvidence(data,role);const forks=[...data.libs.values()].some(l=>roleOf(l)==="fork");let result=counts(scoped,period,metric);text("lineageNote",role==="fork"?"Fork-local merge history. Default-branch and other-branch landings are shown separately where evidence exists.":"Primary repositories only. Merge count is activity, not scientific acceptance.");
 if(summary&&!rawLoaded&&metric==="merge"&&period==="all"){const row=(id,name,count)=>({id,name,merge:count});const m=new Map(arr(summary.libraries).map(x=>[x.library,x]));result={libraries:[...scoped.libs.values()].map(l=>({...row(l.id,l.name,m.get(l.id)?.count||0),native:m.get(l.id)?.nativeCount??null,canonical:m.get(l.id)?.canonicalCount??null,defaultCount:m.get(l.id)?.defaultCount??null,otherBranchCount:m.get(l.id)?.otherBranchCount??null,unknownBaseCount:m.get(l.id)?.unknownBaseCount??null})).sort((a,b)=>b.merge-a.merge||a.name.localeCompare(b.name)),users:arr(summary.users).map(u=>({...row(u.actorKey||'login:'+u.actor.toLowerCase(),u.actor,forks?(role==="fork"?u.forkCount:u.primaryCount):u.count),defaultCount:role==="fork"?u.forkDefaultCount:u.primaryDefaultCount,otherBranchCount:role==="fork"?u.forkOtherBranchCount:u.primaryOtherBranchCount,unknownBaseCount:role==="fork"?u.forkUnknownBaseCount:u.primaryUnknownBaseCount})).filter(u=>Number.isFinite(u.merge)).sort((a,b)=>b.merge-a.merge||a.name.localeCompare(b.name)),matched:[]};}
 if(!rawLoaded&&(metric!=="merge"||period!=="all"||!summary)){replace("libraryBoard",el("p","Load full receipts for this filter.","empty"));replace("userBoard",el("p","Load full receipts for this filter.","empty"));const b=el("button",rawBusy?"Loading…":"Load full receipts");b.disabled=rawBusy;b.addEventListener("click",loadRaw);replace("ledger",b);return;}
 const cols=["merge"];
 const labels={merge:"Merges",proof:"Proofs",review:"Reviews",reuse:"Reuse"};
 const covers=[...scoped.libs.keys()].map(id=>data.coverage.get(id)?.status||"unknown");
 const complete=covers.length&&covers.every(x=>x==="complete");
 function table(rows,library){
  const w=el("div",null,"tablewrap"),t=el("table"),head=el("thead"),hr=el("tr"),body=el("tbody");
  for(const c of [library?"Library":"Author",...cols,...(library?["Native","Canonical history","Coverage"]:[]),"Default branch","Other branch","Unknown base"])hr.append(el("th",labels[c]||c));head.append(hr);
  const filtered=rows.filter(r=>r.name.toLowerCase().includes(q)||r.id.toLowerCase().includes(q)||
    (library&&q&&finder?.matches(scoped.libs.get(r.id)?.repo||"",q)));
  const key=library?"library":"user",p=pageRows(filtered,boardPages[key],25);boardPages[key]=p.page;for(const row of p.rows){const tr=el("tr");const nameCell=el("td"),button=el("button",row.name+(row.name.endsWith("[bot]")?" · automated account":""),"history-name");button.setAttribute("aria-label","Contribution history for "+row.name);button.dataset.historyId=row.id;button.dataset.historyKind=library?"library":"author";button.addEventListener("click",()=>historyDialog(row,library,button));nameCell.append(button);if(!library)appendProfile(nameCell,row.id,row.name);tr.append(nameCell);for(const c of cols){const coverage=library?data.coverage.get(row.id)?.status:null;let value=row[c];tr.append(el("td",c==="merge"&&library&&coverage!=="complete"?(value?value+"+": "—"):(value==null?"—":String(value)),c===metric?"selectedMetric":""))}if(library)tr.append(el("td",row.native==null?"—":String(row.native)),el("td",row.canonical==null?"—":String(row.canonical)),el("td",(data.coverage.get(row.id)?.status||"unknown")+(data.coverage.get(row.id)?.error?" · "+data.coverage.get(row.id).error:"")));tr.append(el("td",row.defaultCount==null?"—":String(row.defaultCount)),el("td",row.otherBranchCount==null?"—":String(row.otherBranchCount)),el("td",row.unknownBaseCount==null?"—":String(row.unknownBaseCount)));body.append(tr)}
  t.append(head,body);w.append(t);const pager=el("div",null,"pagination");const id="pages-"+key;pager.id=id;const box=el("div");box.append(w,pager);if(filtered.length)paginate(pager,p,n=>{boardPages[key]=n;drawBoards()});return filtered.length?box:el("p","No matching confirmed evidence.","empty");
 }
 replace("libraryBoard",table(result.libraries,true));replace("userBoard",...(!rawLoaded&&forks&&!arr(summary?.users).some(u=>Number.isFinite(role==="fork"?u.forkCount:u.primaryCount))?[el("p","Role-separated author counts are not supplied in the compact snapshot. Load receipts for this ranking.","empty")]:[table(result.users,false)]),el("p",complete?"All indexed libraries report complete merge coverage.":"Partial coverage: contributor totals are observed counts only.","status"));
 const confirmed=new Set(result.matched.map(r=>r.kind+":"+r.id));
 if(!rawLoaded){const loadButton=el("button",rawBusy?"Loading full receipt ledger…":"Load full receipt ledger");loadButton.disabled=rawBusy;loadButton.addEventListener("click",loadRaw);replace("ledger",el("p","The compact all-time leaderboard is loaded separately to save bandwidth. Load individual evidence on demand."),loadButton);return;}
 const rows=scoped.records.filter(r=>(confirmed.has(r.kind+":"+r.id)||($("pending").checked&&r.status==="pending"))&&[r.actor,r.library,r.artifact,r.kind].join(" ").toLowerCase().includes(q));
 const nodes=rows.slice(0,100).map(r=>{let a=el("article",null,"receipt"),s=el("div");s.append(link(r.artifact||r.id,r.url),el("small",r.library+" · "+r.actor+" · "+r.kind+(r.mergeEvidence?" · "+r.mergeEvidence:"")+(r.mergedAt?" · "+r.mergedAt.slice(0,10):"")));if(r.status==="confirmed")appendProfile(s,"id:"+r.actorId,r.actor);if(r.commitUrl)s.append(link("Canonical commit ↗",r.commitUrl));a.append(s,el("span",r.status,"badge"));return a});replace("ledger",el("p",rows.length+" matching receipt(s) · showing at most 100; full data in receipts JSON."),...(nodes.length?nodes:[el("p","No matching evidence.","empty")]));
}
async function loadRaw(){if(rawLoaded||rawBusy)return;rawBusy=true;drawBoards();try{const r=await fetch("./receipts.json");if(!r.ok)throw Error(r.status);const rec=await r.json();if(rec.schemaVersion!==1)throw Error("Unexpected schema");data=normalize({libraries:[...data.libs.values()]},rec);rawLoaded=true;rawBusy=false;renderCoverage(true);drawGalaxy();drawBoards()}catch{rawBusy=false;drawBoards();$("ledger").prepend(el("p","Full evidence could not be loaded. Try again; missing data is not zero activity.","empty"))}}
 async function boot(){
 finder=await import("./search/order.mjs").catch(()=>null);
 const discoveryFeeds=[{path:"recon/reservoir-cohort-500.json",label:"Reservoir"},{path:"recon/agda-cohort.json",label:"Agda"},{path:"recon/rocq-cohort.json",label:"Rocq OPAM"},{path:"recon/lean-source-cohort.json",label:"Lean source cohort",adapter:"leanSourceFeed"},{path:"recon/lean-source-batch2.json",label:"Lean source continuation",adapter:"leanSourceFeed"},{path:"registrations/registrations.json",label:"Palomar",adapter:"registrationFeed"}];
 const adapters=await import("./discovery-feeds.mjs?v=e1b40cebe823").catch(()=>null);
 const loaded=await Promise.allSettled(["registry.json","leaderboard.json",...discoveryFeeds.map(d=>d.path),"recon/identity-observations.json"].map(async f=>{let r=await fetch("./"+f+(f==="leaderboard.json"?"?view="+Date.now():""),f==="leaderboard.json"?{cache:"no-store"}:undefined);if(!r.ok)throw Error(r.status);const data=await r.json(),descriptor=discoveryFeeds.find(d=>d.path===f);if(descriptor?.adapter){if(!adapters)throw Error("Discovery adapter unavailable");return adapters[descriptor.adapter](data)}return data}));
 const good=loaded.map(x=>x.status==="fulfilled"&&x.value?.schemaVersion===1);
 summary=good[1]?loaded[1].value:null;const reg=good[0]?loaded[0].value:{};const overlayIndex=2+discoveryFeeds.length;registry=applyIdentityOverlay(catalog(reg,...discoveryFeeds.map((_,i)=>good[i+2]?loaded[i+2].value:{})),good[overlayIndex]?loaded[overlayIndex].value:{},good[2]?loaded[2].value?.extension?.trackedIdentities:[]);data=normalize(reg,summary||{});directoryLoaded=good[0];discoveryLoaded=discoveryFeeds.every((_,i)=>good[i+2]);
 const total=counts(data);
 text("libCount",good[0]&&discoveryLoaded?registry.size:"—");renderCoverage(good[1]);text("lineageStatus",good[0]?[...registry.values()].filter(l=>roleOf(l)==="primary").length+" primary · "+[...registry.values()].filter(l=>roleOf(l)==="fork").length+" registered forks · "+[...registry.values()].filter(l=>roleOf(l)==="discovered").length+" discovery-only"+(!discoveryLoaded?" (partial discovery feeds)":""): "Lineage not loaded");text("reuseCount",good[0]&&good[1]?(summary?.totals?.records??"—"):"—");text("peopleCount",good[0]&&good[1]?(summary?.totals?.users??"—"):"—");
 text("dataStatus",good[0]&&good[1]?"Observed "+(data.observedAt||"date unavailable")+" · "+"coverage status counts shown above; observed merged PRs are not a completeness claim"+discoveryFeeds.map((d,i)=>good[i+2]?"":" · "+d.label+" discovery unavailable").join("")+(!good[overlayIndex]?" · Identity observations unavailable":""):"Some public data could not be loaded. Missing data is not zero activity; open JSON links or retry online.");
 text("scope",(data.scope||"Coverage is limited to indexed records.")+" Absence of a receipt does not establish absence of activity.");
 options("domain",[...registry.values()].map(l=>l.domain));options("sourceFilter",[...registry.values()].flatMap(sourceLabels));options("kind",edges().map(e=>e.kind));if([...$("kind").options].some(o=>o.value==="direct Lake dependency"))$("kind").value="direct Lake dependency";drawGalaxy();drawBoards();routeBooted=true;await openRoute();
}
for(const id of ["search","domain","kind","catalogStatus","ownerFilter","coverageFilter","sourceFilter","catalogSort","catalogView"])$(id).addEventListener("input",()=>{cardPage=0;drawGalaxy()});
for(const id of ["metric","period","evidenceSearch","pending","boardRole"])$(id).addEventListener("input",()=>{boardPages={library:0,user:0};if(!rawLoaded&&($("metric").value!=="merge"||$("period").value!=="all"||$("pending").checked))loadRaw();else drawBoards()});
$("reset").addEventListener("click",()=>{$("search").value="";$("domain").value="";$("kind").value="";$("catalogStatus").value="";$("ownerFilter").value="";$("coverageFilter").value="";$("sourceFilter").value="";$("catalogSort").value="balanced";$("catalogView").value="network";cardPage=0;select(null)});
boot();
})(typeof globalThis!=="undefined"?globalThis:this);