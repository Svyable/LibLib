// SPDX-License-Identifier: 0BSD
// Universal contribution pilot: exact asserted units; deliberately no ranking or live ingestion.
export const kinds=Object.freeze(["discovery","reproduction","tool","formal-proof","correction","exoneration","reuse","explanation","data-curation"]);
export const roles=Object.freeze(["originator","reproducer","tool-builder","formalizer","corrector","exonerator","reuser","reviewer","explainer","curator"]);
export const resolutions=Object.freeze(["unknown","unresolved","supported","corrected","withdrawn","cleared"]);
export const methods=Object.freeze(["source-review","reproduction","kernel-replay","field-validation"]);
const claimStates=["unknown","asserted","supported"];
const namespace=/^[a-z][a-z0-9-]*$/;
const keyPattern=/^[a-z][a-z0-9-]*:[^\s:]+$/;
const idPattern=/^[a-z0-9][a-z0-9-]*$/;
const text=x=>typeof x==="string"&&x.trim().length>0;
const fail=m=>{throw new TypeError(m)};
const require=(p,m)=>{if(!p)fail(m)};
const list=(x,label)=>{require(Array.isArray(x),label+" must be an array");return x};
const unique=(xs,label,key=x=>x)=>{
  const seen=new Set();for(const x of xs){const k=key(x);require(!seen.has(k),"Duplicate "+label+": "+k);seen.add(k)}
};
const tuple=(...parts)=>JSON.stringify(parts);
const index=(xs,key,label)=>{unique(xs,label,key);return new Map(xs.map(x=>[key(x),x]))};
const shape=(obj,keys,label)=>require(obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k)), 'Invalid '+label+' fields');
const exact=(a,b)=>a&&typeof a==="object"&&Object.keys(a).length===Object.keys(b).length&&Object.entries(b).every(([k,v])=>a[k]===v);
const fixtureURL=s=>{try{const u=new URL(s);return u.protocol==="https:"&&u.hostname==="example.invalid"&&!u.username&&!u.password;}catch{return false}};

/** Version 1 deliberately accepts synthetic fixtures only. Source assertions
 * are schema-checked, not authenticated by this program. Future production
 * ingestion needs reviewed adapters, identity consent and independent evidence.
 */
export function validateLedger(data) {
  require(data&&data.schemaVersion===1&&data.mode==="synthetic","Only version-1 synthetic fixture ledgers are accepted");
  shape(data,["schemaVersion","mode","snapshotId","observedAt","label","accounts","sources","identityLinks","contributions","reuse"],"ledger");
  require(text(data.label)&&typeof data.snapshotId==="string"&&idPattern.test(data.snapshotId)&&(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/).test(data.observedAt),"Dataset snapshot and observation time required");
  const accounts=index(list(data.accounts,"accounts"),a=>a.key,"account key");
  for(const a of accounts.values()){shape(a,["key","label"],"account");require(typeof a.key==="string"&&keyPattern.test(a.key)&&text(a.label),"Invalid exact account key or label");}
  const sources=index(list(data.sources,"sources"),s=>s.id,"source alias");
  unique([...sources.values()],"source record version",s=>tuple(s.namespace,s.recordId,s.version));
  for(const s of sources.values()){
    shape(s,["id","namespace","recordId","version","digest","url","observedAt","assertion"],"source");
    require(typeof s.id==="string"&&typeof s.namespace==="string"&&idPattern.test(s.id)&&namespace.test(s.namespace)&&text(s.recordId)&&text(s.version),"Missing source identity");
    require(typeof s.digest==="string"&&typeof s.url==="string"&&/^[a-f0-9]{64}$/.test(s.digest)&&fixtureURL(s.url),"Synthetic immutable source locator and SHA-256 required");
    require(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(s.observedAt)&&Number.isFinite(Date.parse(s.observedAt))&&new Date(s.observedAt).toISOString().replace(".000Z","Z")===s.observedAt,"Invalid source observation time");
    const fields={representation:["contribution","relation"],equivalence:["contribution","primary","representation"],credit:["contribution","account","role"],identity:["a","b","consentA","consentB"],check:["contribution","by","method","independence"],resolution:["contribution","value"],reuse:["from","to"]};
    require(s.assertion&&Object.hasOwn(fields,s.assertion.kind),"Source assertion required");
    shape(s.assertion,["kind",...fields[s.assertion.kind]],"source assertion");
    require(Object.values(s.assertion).every(text),"Source assertion fields must be nonempty strings");
  }
  const contributions=index(list(data.contributions,"contributions"),c=>c.id,"canonical contribution");
  const account=k=>require(accounts.has(k),"Unknown account "+k);
  const work=k=>require(contributions.has(k),"Unknown contribution "+k);
  function evidence(id,assertion) {
    const s=sources.get(id);
    require(s&&exact(s.assertion,assertion),"Evidence does not bind the exact asserted relationship: "+id);
    return s;
  }
  const identityLinks=list(data.identityLinks,"identityLinks");
  unique(identityLinks,"identity link",l=>tuple(...[l.a,l.b].sort()));
  for(const l of identityLinks){
    shape(l,["a","b","consentA","consentB","verification","evidence"],"identity link");
    require(["voluntary","unknown"].includes(l.consentA)&&["voluntary","unknown"].includes(l.consentB),"Invalid consent status");
    account(l.a);account(l.b);require(l.a!==l.b&&l.a.split(":")[0]!==l.b.split(":")[0],"Cross-namespace distinct account links only");
    require(["verified","pending"].includes(l.verification),"Unknown identity-link state");
    if(l.verification==="verified"){
      require(l.consentA==="voluntary"&&l.consentB==="voluntary","Both accounts must voluntarily support a verified link");
      evidence(l.evidence,{kind:"identity",a:l.a,b:l.b,consentA:"voluntary",consentB:"voluntary"});
    } else require(l.evidence===null,"Pending links cannot claim verified evidence");
  }
  const owners=new Map();
  for(const c of contributions.values()){
    shape(c,["id","kind","title","summary","provenance","resolution","resolutionEvidence","representations","credits","checks"],"contribution");
    require(typeof c.id==="string"&&idPattern.test(c.id)&&kinds.includes(c.kind)&&text(c.title)&&text(c.summary),"Invalid contribution");
    require(["pinned","missing","unknown"].includes(c.provenance)&&resolutions.includes(c.resolution),"Unknown provenance or resolution state");
    const reps=list(c.representations,"representations");
    unique(reps,"representation on contribution",r=>r.source);
    require(c.provenance==="pinned"?reps.filter(r=>r.relation==="primary").length===1:reps.length===0,"Pinned contribution requires exactly one primary; missing/unavailable has no representation");
    const primary=reps.find(r=>r.relation==="primary");
    let primarySource;
    if(primary)primarySource=evidence(primary.source,{kind:"representation",contribution:c.id,relation:"primary"});
    for(const r of reps){
      shape(r,["source","relation","equivalence"],"representation");
      require(["primary","version","crosspost"].includes(r.relation),"Invalid representation relation");
      const s=evidence(r.source,{kind:"representation",contribution:c.id,relation:r.relation});
      const key=tuple(s.namespace,s.recordId);
      require(!owners.has(key)||owners.get(key)===c.id,"Exact source record assigned to more than one canonical contribution");
      owners.set(key,c.id);
      if(r.relation==="version"){
        require(s.namespace===primarySource.namespace&&s.recordId===primarySource.recordId,"Version must retain canonical source record identity");
        require(r.equivalence===null,"Same-record version needs no crosspost link");
      } else if(r.relation==="crosspost"){
        require(s.namespace!==primarySource.namespace||s.recordId!==primarySource.recordId,"Same-record observations are versions, not crossposts");
        evidence(r.equivalence,{kind:"equivalence",contribution:c.id,primary:primary.source,representation:r.source});
      } else require(r.equivalence===null,"Primary cannot have crosspost equivalence");
    }
    for(const p of list(c.credits,"credits")){
      shape(p,["account","role","state","evidence"],"credit");
      account(p.account);require(roles.includes(p.role)&&claimStates.includes(p.state),"Invalid credit role or status");
      if(p.state==="supported") {
        require(c.provenance==="pinned","Supported credit requires a pinned canonical contribution");
        evidence(p.evidence,{kind:"credit",contribution:c.id,account:p.account,role:p.role});
      } else require(p.evidence===null,"Unverified credit must not carry supported evidence");
    }
    for(const check of list(c.checks,"checks")){
      shape(check,["by","method","independence","state","evidence"],"check");
      account(check.by);require(methods.includes(check.method)&&claimStates.includes(check.state),"Invalid check");
      require(["supported","unknown"].includes(check.independence),"Unknown independence status");
      if(check.state==="supported"){
        require(c.provenance==="pinned","Supported checks require pinned contribution provenance");
        evidence(check.evidence,{kind:"check",contribution:c.id,by:check.by,method:check.method,independence:check.independence});
      } else require(check.evidence===null&&check.independence==="unknown","Unverified checks cannot claim independence");
    }
    if(["unknown","unresolved"].includes(c.resolution))require(c.resolutionEvidence===null,"Unresolved or unknown resolution needs no verified disposition");
    else evidence(c.resolutionEvidence,{kind:"resolution",contribution:c.id,value:c.resolution});
  }
  const uses=list(data.reuse,"reuse");
  for(const u of uses){
    shape(u,["from","to","state","evidence"],"reuse");
    work(u.from);work(u.to);require(u.from!==u.to&&claimStates.includes(u.state),"Invalid self-reuse or reuse claim");
    if(u.state==="supported"){
      require(contributions.get(u.from).provenance==="pinned"&&contributions.get(u.to).provenance==="pinned","Supported reuse requires pinned endpoints");
      evidence(u.evidence,{kind:"reuse",from:u.from,to:u.to});
    } else require(u.evidence===null,"Unverified reuse cannot carry supported evidence");
  }
  return data;
}

/** Groups only explicitly verified, voluntary cross-namespace links.
 * Never infer people from a display name, shared identifier text or proximity.
 */
export function identityGroups(data){
  validateLedger(data);return groupIdentities(data);
}
function groupIdentities(data){
  const parent=new Map(data.accounts.map(a=>[a.key,a.key]));
  function find(k){let p=k;while(parent.get(p)!==p)p=parent.get(p);return p}
  for(const l of data.identityLinks.filter(x=>x.verification==="verified")){
    const a=find(l.a),b=find(l.b);if(a!==b){const [lo,hi]=[a,b].sort();parent.set(hi,lo)}
  }
  const byKey=new Map(data.accounts.map(a=>[a.key,find(a.key)]));
  const groups=new Map();
  for(const a of data.accounts){const k=byKey.get(a.key);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(a.key)}
  for(const g of groups.values())g.sort();
  return {byKey,groups};
}

/** Unique supported downstream contribution IDs, excluding the root. No
 * multiplication by paths, crossposts or cycles. No unverified edges. */
function reuseAdjacency(data){
  const adj=new Map();
  for(const u of data.reuse.filter(u=>u.state==="supported")){
    if(!adj.has(u.from))adj.set(u.from,new Set());adj.get(u.from).add(u.to);
  }
  return adj;
}
function reachable(adj,root){
  const seen=new Set([root]),queue=[root];
  for(let i=0;i<queue.length;i++)for(const v of adj.get(queue[i])??[]){
    if(!seen.has(v)){seen.add(v);queue.push(v)}
  }
  seen.delete(root);return [...seen].sort();
}
export function downstream(data,root){
  validateLedger(data);require(data.contributions.some(c=>c.id===root),"Unknown contribution");
  return reachable(reuseAdjacency(data),root);
}

/** Evidence facets remain separate. Count each role once per canonical work
 * and verified identity group; preserve the individual source assertions.
 * A source-supported independent check must be affirmatively documented
 * and not belong to any supported participant group on the target work.
 * Distinct account keys alone never establish independence.
 */
export function projectLedger(data){
  validateLedger(data);
  const {byKey,groups}=groupIdentities(data),adj=reuseAdjacency(data);
  const rows=data.contributions.map(c=>{
    const creditMap=new Map();
    for(const p of c.credits){
      const group=byKey.get(p.account),key=tuple(group,p.role);
      if(!creditMap.has(key))creditMap.set(key,{group,role:p.role,state:"unknown",accounts:new Set(),evidence:new Set()});
      const r=creditMap.get(key);r.accounts.add(p.account);
      if(claimStates.indexOf(p.state)>claimStates.indexOf(r.state))r.state=p.state;
      if(p.evidence)r.evidence.add(p.evidence);
    }
    const credits=[...creditMap.values()].map(p=>({...p,accounts:[...p.accounts].sort(),evidence:[...p.evidence].sort()}));
    credits.sort((a,b)=>tuple(a.group,a.role).localeCompare(tuple(b.group,b.role)));
    const participants=new Set(credits.filter(p=>p.state==="supported").map(p=>p.group));
    const seenChecks=new Map();
    for(const check of c.checks){
      const group=byKey.get(check.by),key=tuple(group,check.method);
      const independence=participants.has(group)?"self":check.state==="supported"&&check.independence==="supported"&&participants.size>0?"independent-supported":"unknown";
      if(!seenChecks.has(key))seenChecks.set(key,{group,method:check.method,state:"unknown",independence,evidence:new Set()});
      const row=seenChecks.get(key);
      if(claimStates.indexOf(check.state)>claimStates.indexOf(row.state))row.state=check.state;
      if(independence==="self"||independence==="independent-supported"&&row.independence==="unknown")row.independence=independence;
      if(check.evidence)row.evidence.add(check.evidence);
    }
    const checks=[...seenChecks.values()].map(q=>({...q,evidence:[...q.evidence].sort()}));
    checks.sort((a,b)=>tuple(a.group,a.method).localeCompare(tuple(b.group,b.method)));
    const evidenceKinds=[c.provenance==="unknown"?"unknown":c.provenance!=="pinned"?"unverified":"source-documented",
      ...methods.filter(method=>checks.some(q=>q.state==="supported"&&q.method===method))];
    return {...c,credits,checks,evidenceKinds,downstreamIds:reachable(adj,c.id)};
  });
  return {mode:data.mode,snapshotId:data.snapshotId,observedAt:data.observedAt,rows,groups,summary:{
    canonicalContributions:rows.length,
    pinnedContributions:rows.filter(c=>c.provenance==="pinned").length,
    representations:rows.reduce((n,c)=>n+c.representations.length,0),
    supportedRoleCredits:rows.reduce((n,c)=>n+c.credits.filter(p=>p.state==="supported").length,0),
    independentSupportedChecks:rows.reduce((n,c)=>n+c.checks.filter(p=>p.state==="supported"&&p.independence==="independent-supported").length,0),
    identityGroups:groups.size,
    supportedReuseEdges:new Set(data.reuse.filter(x=>x.state==="supported").map(x=>tuple(x.from,x.to))).size
  }};
}
export function filterRows(rows,{text:query="",kind="",role="",provenance="",resolution="",evidenceStrength=""}={}){
  const q=query.trim().toLowerCase();
  return rows.filter(c=>(!q||[c.id,c.title,c.summary,...c.credits.flatMap(p=>[p.group,...p.accounts])].some(x=>x.toLowerCase().includes(q)))&&
    (!kind||c.kind===kind)&&(!role||c.credits.some(p=>p.role===role&&p.state==="supported"))&&
    (!provenance||c.provenance===provenance)&&(!resolution||c.resolution===resolution)&&(!evidenceStrength||c.evidenceKinds.includes(evidenceStrength)));
}
