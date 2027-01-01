// SPDX-License-Identifier: 0BSD
// Bounded evidence graph; graph relations, not mathematical points.
export const kinds=Object.freeze({
 "authored-pr":"PR authorship",
 "pr-opened":"PR opened",
 "pr-closed":"PR closed",
 "pr-merged":"PR merged (event actor)",
 "issue-opened":"Issue opened",
 "issue-closed":"Issue closed",
 "review":"Substantive review",
 "substantive-comment":"Substantive comment",
 "review-adoption":"Review adopted",
 "cited-discussion":"Cited discussion",
 "definition-source":"Pinned declaration",
 "native-use":"Observed native proof use",
 "source-invocation":"Actual source invocation · same-author",
 "interface-mirror":"Same-statement interface · no source invocation",
 "proposed-transfer":"Proposed transfer · not adopted",
 "upstream-merge":"Upstream merge receipt",
 "ownership":"Repository ownership · no credit",
 "fork-lineage":"Fork baseline/delta · no credit",
 "branch-delta":"Nondefault branch candidate · unverified",
 "commit-actor":"Source commit actor"
});
export const lanes=Object.freeze({
 "authored-pr":"activity","pr-opened":"activity","pr-closed":"activity","pr-merged":"activity",
 "issue-opened":"activity","issue-closed":"activity","review":"collaboration","substantive-comment":"collaboration",
 "review-adoption":"collaboration","cited-discussion":"collaboration","definition-source":"mathematics",
 "native-use":"mathematics","source-invocation":"mathematics","interface-mirror":"mathematics","proposed-transfer":"mathematics","upstream-merge":"activity","ownership":"lineage","fork-lineage":"lineage","branch-delta":"lineage","commit-actor":"activity"
});
const must=(b,m)=>{if(!b)throw Error(m)};
const text=x=>typeof x==="string"&&x.length>0;
const sha=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
const time=x=>x===null||typeof x==="string"&&Number.isFinite(Date.parse(x));
const count=x=>Number.isSafeInteger(x)&&x>=0;
const distinct=xs=>new Set(xs).size===xs.length;
const validURL=x=>{try{const u=new URL(x);return u.protocol==="https:"&&!u.username&&!u.password&&["github.com","api.github.com","gigalean.org","svyable.github.io"].includes(u.hostname)}catch{return false}};
const nodeTypes=["actor","work","decl","repo"];
const eventKinds=["pr-opened","pr-closed","pr-merged","issue-opened","issue-closed","review","substantive-comment","commit-actor"];
function nodesOf(data){return new Map(data.nodes.map(n=>[n.id,n]))}
export function validateGraph(data){
 must(data?.schemaVersion===1&&sha(data.sourceRevision)&&text(data.scope),"Invalid graph snapshot");
 must(Array.isArray(data.nodes)&&Array.isArray(data.edges)&&Array.isArray(data.subjects),"Missing graph collections");
 must(distinct(data.nodes.map(n=>n.id))&&distinct(data.edges.map(e=>e.id)),"Duplicate node or edge identifier");
 const nodes=nodesOf(data),lookup=(id,type)=>{const n=nodes.get(id);must(n&&n.type===type,"Invalid "+type+" reference: "+id);return n};
 for(const n of nodes.values()){
  must(text(n.id)&&text(n.label)&&nodeTypes.includes(n.type),"Invalid node");
  if(n.type==="actor"){
   must(Number.isSafeInteger(n.githubId)&&n.githubId>0&&n.id==="gh:"+n.githubId&&n.url==="https://github.com/"+n.login,"Invalid actor ID");
   if(n.profile){
    const p=n.profile;
    for(const k of ["gigaFiles","gigaDeclarations","gigaRepos","gigaPapers","gigaFileRank","gigaDeclRank"])must(count(p[k]),"Invalid owner footprint");
    for(const k of ["primaryMerges","forkMerges","primaryRank"])must(p[k]===null||count(p[k]),"Invalid observed activity");
    if(!p.profileMatched)must(p.primaryMerges===null&&p.forkMerges===null&&p.primaryRank===null,"Unmatched profile must not infer activity");
   }
  }
  if(n.type==="repo")must(n.id==="repo:"+n.slug.toLowerCase()&&n.url==="https://github.com/"+n.slug,"Invalid repository identity");
  if(n.type==="work"){
   const repo=lookup(n.repo,"repo");lookup(n.author,"actor");
   must(["pr","issue","branch-candidate"].includes(n.objectKind),"Invalid work identity");
   if(n.objectKind==="branch-candidate")must(n.number===null&&sha(n.head)&&n.url==="https://github.com/"+repo.slug+"/commit/"+n.head&&["candidate-unverified","candidate-focused-verified"].includes(n.status)&&n.mergeCommit===null,"Branch candidate must not imply PR or proof receipt");
   else {must(Number.isSafeInteger(n.number)&&n.number>0&&n.url==="https://github.com/"+repo.slug+(n.objectKind==="pr"?"/pull/":"/issues/")+n.number,"Work URL mismatch");
   must(n.objectKind==="pr"?sha(n.head):n.head===null,"Work source pin missing or wrong type");}
   must(n.ci===null||validURL(n.ci),"Invalid CI link");
   if(n.objectKind==="branch-candidate"){if(n.status==="candidate-unverified")must(n.ci===null&&!n.verification,"Unverified candidate cannot claim proof receipt");else must(validURL(n.ci)&&sha(n.verification?.head)&&sha(n.verification?.sourceBlob)&&n.verification.sourcePath.endsWith(".lean")&&text(n.verification.scope),"Focused source receipt incomplete")}
   must(n.mergeCommit===null||sha(n.mergeCommit),"Invalid merge pin");
  }
  if(n.type==="decl"){
   const p=lookup(n.provider,"work");lookup(n.repo,"repo");
   const s=n.source;
   must(p.objectKind==="pr"&&p.repo===n.repo&&sha(s.revision)&&sha(s.blob)&&Number.isSafeInteger(s.line)&&s.line>0&&s.path.endsWith(".lean"),"Invalid declaration source");
   must(s.url===`https://github.com/${s.repository}/blob/${s.revision}/${s.path}#L${s.line}`,"Unpinned declaration link");
  }
 }
 for(const id of data.subjects)lookup(id,"actor");
 const native=new Set(),definitions=new Set(),authored=new Set(),landed=new Set();
 for(const e of data.edges){
  must(Object.hasOwn(kinds,e.kind)&&text(e.id)&&text(e.label)&&text(e.detail)&&text(e.status),"Invalid edge");
  must(Array.isArray(e.nodes)&&e.nodes.length>=2&&distinct(e.nodes)&&e.nodes.every(id=>nodes.has(id)),"Invalid edge endpoints");
  must(Array.isArray(e.sources)&&e.sources.length>0&&e.sources.every(s=>text(s.label)&&validURL(s.url)),"Missing exact public evidence");
  const byType=t=>e.nodes.filter(id=>nodes.get(id).type===t).map(id=>nodes.get(id));
  const people=byType("actor"),works=byType("work"),repos=byType("repo"),decls=byType("decl");
  function dedup(set,key,msg){must(!set.has(key),msg);set.add(key)}
  if(e.kind==="authored-pr"){
   must(people.length===1&&works.length===1&&repos.length===1&&!decls.length&&works[0].objectKind==="pr"&&works[0].author===people[0].id&&works[0].repo===repos[0].id,"PR authorship cannot come from ownership");
   dedup(authored,works[0].id,"Duplicate PR authorship");
  }
  if(eventKinds.includes(e.kind)){
   const a=lookup(e.eventActor,"actor"),w=lookup(e.work,"work");
   must(people.length===1&&works.length===1&&repos.length===1&&!decls.length&&e.nodes.includes(a.id)&&e.nodes.includes(w.id)&&w.repo===repos[0].id&&time(e.at),"Event actor/work mismatch");
   if(e.kind.endsWith("-opened"))must(w.author===a.id,"Opening actor differs from source-local author");
   if(e.kind.startsWith("pr-")||["review","substantive-comment"].includes(e.kind))must(w.objectKind==="pr","PR event must target a PR");
   if(e.kind.startsWith("issue-"))must(w.objectKind==="issue","Issue event cannot target a PR");
   if(e.kind==="commit-actor")must(w.objectKind==="branch-candidate"&&e.status==="documented-commit"&&e.sources.some(s=>/\/commit\/[a-f0-9]{40}$/.test(s.url)),"Commit actor is not proof credit");
   if(e.kind==="pr-merged"){must(w.status==="merged-at-observation"&&sha(w.mergeCommit),"Merged event lacks observed merge");dedup(landed,w.id,"Duplicate merge receipt")}
  }
  if(e.kind==="definition-source"){
   must(works.length===1&&decls.length===1&&repos.length===1&&!people.length&&decls[0].provider===works[0].id&&decls[0].repo===repos[0].id,"Definition must bind exact provider source");
   dedup(definitions,decls[0].id,"Duplicate definition source");
  }
  if(e.kind==="native-use"){
   const p=lookup(e.provider,"work"),c=lookup(e.client,"work"),d=lookup(e.declaration,"decl");
   must(p.id!==c.id&&d.provider===p.id&&p.repo===c.repo&&d.repo===p.repo&&e.nodes.includes(p.id)&&e.nodes.includes(c.id)&&e.nodes.includes(d.id)&&e.nodes.includes(p.repo)&&!people.length&&e.sources.length>=3,"Native reuse needs distinct works and exact definition/client sources");
   dedup(native,[p.id,d.id,c.id].join("|"),"Duplicate native-use triple");
  }
  if(e.kind==="upstream-merge"){
   must(works.length===1&&repos.length===1&&!people.length&&!decls.length&&works[0].status==="merged-at-observation"&&sha(works[0].mergeCommit)&&works[0].repo===repos[0].id,"No merge from draft or owner inventory");
   dedup(landed,works[0].id,"Duplicate merge receipt");
  }
  if(e.kind==="ownership")must(people.length===1&&repos.length===1&&!works.length&&!decls.length,"Ownership must not link a work or declaration");
  if(e.kind==="fork-lineage"){
   const f=lookup(e.fork,"repo"),u=lookup(e.upstream,"repo"),c=e.comparison;
   must(people.length===1&&repos.length===2&&!works.length&&!decls.length&&e.nodes.includes(f.id)&&e.nodes.includes(u.id)&&f.role==="fork"&&f.id!==u.id&&sha(c.base)&&sha(c.head),"Invalid fork baseline");
   for(const k of ["ahead","behind","changedFiles","changedLeanFiles"])must(count(c[k]),"Unknown fork delta cannot become zero");
   must(c.changedLeanFiles<=c.changedFiles&&e.sources.some(s=>s.url===`https://github.com/${u.slug}/compare/${c.base}...${c.head}`),"Invalid pinned comparison");
  }
  if(e.kind==="branch-delta")must(works.length===1&&works[0].objectKind==="branch-candidate"&&repos.length===1&&repos[0].id===works[0].repo&&!people.length&&!decls.length&&e.status===works[0].status,"Branch source candidate status must match actual verification scope");
  if(["review-adoption","cited-discussion"].includes(e.kind)){
   const p=lookup(e.provider,"work"),c=lookup(e.client,"work");
   must(works.length===2&&repos.length===1&&!decls.length&&p.id!==c.id&&e.nodes.includes(p.id)&&e.nodes.includes(c.id)&&e.sources.length>=2,"Collaboration relation must bind two works");
  }
  if(["source-invocation","interface-mirror","proposed-transfer"].includes(e.kind)){
   const p=lookup(e.provider,"work"),c=lookup(e.client,"work");
   must(works.length===2&&repos.length>=1&&repos.length<=2&&!decls.length&&p.id!==c.id&&e.nodes.includes(p.id)&&e.nodes.includes(c.id)&&e.sources.length>=2,"Transfer relation must bind two distinct works with exact evidence");
   must(p.repo!==c.repo||e.nodes.filter(id=>nodes.get(id).type==="repo").length===1,"Transfer relation repository endpoints mismatch");
  }
 }
 return data;
}

/** Subjects include direct event actors and explicitly authored work endpoints.
 * They never derive from a repository owner's affiliation. */
export function edgeSubjects(e,nodes){
 const out=new Set();
 for(const id of e.nodes){
  const n=nodes.get(id);
  if(n.type==="actor")out.add(id);
  if(n.type==="work")out.add(n.author);
 }
 return [...out].sort();
}
export function selectGraph(data,{subject="",relation="",lane="",focus=""}={}){
 validateGraph(data);const nodes=nodesOf(data);
 if(subject)must(nodes.get(subject)?.type==="actor","Unknown subject");
 if(relation)must(Object.hasOwn(kinds,relation),"Unknown relation");
 if(lane)must(Object.values(lanes).includes(lane),"Unknown lane");
 const edges=data.edges.filter(e=>(!subject||edgeSubjects(e,nodes).includes(subject))&&(!relation||e.kind===relation)&&(!lane||lanes[e.kind]===lane)&&(!focus||e.nodes.includes(focus)));
 const seen=new Set(edges.flatMap(e=>e.nodes));
 return {nodes:data.nodes.filter(n=>seen.has(n.id)),edges,byType:Object.fromEntries(Object.keys(kinds).map(k=>[k,edges.filter(e=>e.kind===k).length]))};
}
/** Only explicit eventActor is action attribution. Authorship is separately
 * attached to a PR. No inferred actor credit for repository inventory or fork deltas. */
export function edgeAttribution(e,nodes){
 if(eventKinds.includes(e.kind))return {kind:"event",actor:e.eventActor,work:e.work};
 if(e.kind==="authored-pr"){const w=e.nodes.map(id=>nodes.get(id)).find(n=>n.type==="work");return {kind:"pr-author",actor:w.author,work:w.id}}
 return null;
}
export function graphMap(data){validateGraph(data);return nodesOf(data)}
