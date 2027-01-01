// SPDX-License-Identifier: 0BSD
// Private, ephemeral candidate observations and explicit outbound links.
// No fetch, background job, persistence, provider content republication, or ranking.
const SAFE=/^[\w.-]+\/[\w.-]+$/, SHA=/^[a-f0-9]{40}$/;
const plain=(s,max)=>typeof s==="string"&&s.length>0&&s.length<=max&&!/[\u0000-\u001f\u007f]/u.test(s);
const known=Object.freeze({
 loogle:{label:"Loogle",mode:"structural",site:"https://loogle.lean-lang.org/",api:"https://loogle.lean-lang.org/json",terms:"https://lean-lang.org/terms/",privacy:"https://lean-lang.org/privacy/"},
 leanexplore:{label:"LeanExplore",mode:"semantic",site:"https://www.leanexplore.com/",api:"https://www.leanexplore.com/api/v2/search",docs:"https://github.com/lean-explore/lean-explore/blob/9a1e3b09bedf47ccd66776b317ce2a12e0c13114/docs/api-client.md"},
});
const require=(ok,message)=>{if(!ok)throw Error(message)};
const timestamp=s=>typeof s==="string"&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(s)&&Number.isFinite(Date.parse(s));
const nonneg=n=>Number.isSafeInteger(n)&&n>=0;
export function providerPlan(provider,query,{publicQuery=false,packages=[]}={}){
 require(Object.hasOwn(known,provider),"Unknown provider");
 require(publicQuery===true,"Explicit permission for this public outbound query required");
 require(typeof query==="string","Query required");
 query=query.trim();
 require(plain(query,500),"Query must be 1–500 characters, no control characters");
 require(Array.isArray(packages)&&packages.length<=4&&packages.every(p=>typeof p==="string"&&/^[A-Za-z][A-Za-z0-9_]*$/.test(p)),"Invalid package filter");
 require(provider!=="loogle"||packages.length===0,"Loogle package filter unsupported");
 const meta=known[provider],api=new URL(meta.api),site=new URL(meta.site);
 api.searchParams.set("q",query);
 if(provider==="loogle")site.searchParams.set("q",query);
 else{api.searchParams.set("limit","5");if(packages.length)api.searchParams.set("packages",[...new Set(packages)].join(","))}
 return Object.freeze({provider,mode:meta.mode,query,packages:Object.freeze([...new Set(packages)]),site:site.href,
  api:api.href,external:true,access:"direct-user-link",publication:"not-authorized",
  notice:"External provider; public queries only. Returned matches are discovery leads, not proof or absence evidence."});
}
// Parse a source locator only if it is a GitHub blob URL with safe path and a full
// provider-reported revision. A branch/tag link has no proven pin.
export function reportedLocator(raw){
 if(typeof raw!=="string"||raw.length>2048)return null;
 try{
  const u=new URL(raw);
  if(u.origin!=="https://github.com"||u.username||u.password||u.search||!/^$|^#L[1-9]\d*(?:-L[1-9]\d*)?$/.test(u.hash))return null;
  const parts=u.pathname.split("/").slice(1).map(decodeURIComponent);
  if(parts.length<5||parts[2]!=="blob"||!SAFE.test(parts.slice(0,2).join("/"))||!parts.slice(3).every(p=>plain(p,400)&&p!=="."&&p!==".."&&!/[\/\\]/.test(p)))return null;
  if(!parts.at(-1).endsWith(".lean"))return null;
  // Only a full SHA fixes where the revision/path boundary is. Never guess a
  // repo's active commit from a mutable link or identify a slash-containing branch.
  if(!SHA.test(parts[3]))return {url:u.href,repo:parts.slice(0,2).join("/"),revision:null,path:null,line:null,pinStatus:"unknown"};
  return {url:u.href,repo:parts.slice(0,2).join("/"),revision:parts[3],path:parts.slice(4).join("/"),line:u.hash||null,pinStatus:"provider-reported-only"};
 }catch{return null}
}
const envelope=(plan,observedAt,status,extra={})=>({provider:plan.provider,mode:plan.mode,query:plan.query,observedAt,status,
 coverage:"bounded-search-only",absenceEvidence:false,verification:"none",publication:"not-authorized",
 providerTotal:null,totalMeaning:"unknown",truncated:null,omitted:0,hits:[],...extra});
export function responseStatus(plan,{httpStatus=null,observedAt,failure=null,retryAfter=null}={}){
 require(timestamp(observedAt),"Exact observation timestamp required");
 require(Object.hasOwn(known,plan?.provider),"Unknown provider");
 const status=httpStatus===429?"rate-limited":httpStatus===401||httpStatus===403?"restricted":failure==="timeout"?"timeout":"unavailable";
 return envelope(plan,observedAt,status,{httpStatus:nonneg(httpStatus)?httpStatus:null,
  retryAfter:plain(retryAfter,128)?retryAfter:null});
}
// Use with synthetic fixtures or a permitted private, one-off response. A public
// site only calls providerPlan to offer user-activated outbound links.
export function normalizeObservation(plan,data,{observedAt,httpStatus=200,cap=5}={}){
 require(timestamp(observedAt),"Exact observation timestamp required");
 require(Object.hasOwn(known,plan?.provider),"Unknown provider");
 require(Number.isSafeInteger(cap)&&cap>=1&&cap<=20,"Local cap 1–20");
 if(httpStatus!==200)return responseStatus(plan,{httpStatus,observedAt});
 const loogle=plan.provider==="loogle";
 if(!data||typeof data!=="object"||Array.isArray(data))return envelope(plan,observedAt,"invalid-response");
 if(loogle&&typeof data.error==="string")return envelope(plan,observedAt,"query-error");
 const rows=loogle?data.hits:data.results;
 if(!Array.isArray(rows)||rows.length>200||(!loogle&&data.query!==undefined&&data.query!==plan.query))
  return envelope(plan,observedAt,"invalid-response");
 if(loogle&&(!nonneg(data.count)||data.count<rows.length))return envelope(plan,observedAt,"invalid-response");
 if(!loogle&&data.count!==undefined&&(!nonneg(data.count)||data.count!==rows.length))return envelope(plan,observedAt,"invalid-response");
 // Loogle count = matched corpus count for this query. LeanExplore count =
 // returned result count, not the number of matching declarations.
 const providerTotal=loogle?data.count:null;
 const hits=[],seen=new Set();let omitted=0,duplicates=0;
 for(let i=0;i<rows.length;i++){
  const r=rows[i];
  if(!r||!plain(r.name,1024)||(r.module!==null&&!plain(r.module,1024))||(!loogle&&(!plain(r.module,1024)||!nonneg(r.id)||r.id===0))){omitted++;continue}
  const locator=loogle?null:reportedLocator(r.source_link);
  // Do not convert a provider's declaration id into a global identity; unknown
  // revision never authorizes cross-provider identity merging.
  const providerSubject=JSON.stringify([plan.provider,r.name,r.module??null,loogle?null:r.id,locator?.url??null]);
  if(seen.has(providerSubject)){duplicates++;continue}
  seen.add(providerSubject);
  if(hits.length>=cap){omitted++;continue}
  const sourceSubject=locator?.revision?JSON.stringify([locator.repo.toLowerCase(),locator.revision,locator.path,locator.line,r.name]):null;
  hits.push({provider:plan.provider,providerSubject,sourceSubject,name:r.name,module:r.module??null,
   providerId:loogle?null:r.id,locator,sourceVersion:locator?.revision??null,
   versionStatus:locator?.pinStatus??"unknown",rank:i+1,query:plan.query,observedAt,verification:"none"});
 }
 const truncated=loogle?providerTotal>rows.length||omitted>0:rows.length>=5||omitted>0;
 const status=hits.length?"matches":rows.length||providerTotal?"partial-or-unusable":"no-matches";
 return envelope(plan,observedAt,status,{providerTotal,totalMeaning:loogle?"provider-query-match-count":"unknown",
  returnedCount:rows.length,truncated,omitted,duplicates,hits});
}
// Group only a shared *reported locator*, not verified semantic equivalence.
// Unpinned results retain provider-scoped identity. No ranked cross-provider score.
export function groupObservations(observations){
 const groups=new Map(),seen=new Set();
 for(const o of observations)for(const h of o.hits){
  const key=h.sourceSubject?"reported-locator:"+h.sourceSubject:"provider-subject:"+h.providerSubject;
  const fact=JSON.stringify([key,h.providerSubject,h.observedAt,h.query,h.rank]);
  if(seen.has(fact))continue;seen.add(fact);
  if(!groups.has(key))groups.set(key,{key,relationship:h.sourceSubject?"shared-provider-reported-locator":"provider-scoped-only",observations:[]});
  groups.get(key).observations.push(h);
 }
 return [...groups.values()];
}
