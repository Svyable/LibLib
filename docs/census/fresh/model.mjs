// SPDX-License-Identifier: 0BSD
import {originalReach} from '../../reuse/removal.mjs';
import {summarize as summarizeSurge} from '../surge/model.mjs';

const sha40=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
const sha64=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const id=x=>typeof x==='string'&&/^[1-9]\d*$/.test(x);
const repo=x=>typeof x==='string'&&/^[\w.-]+\/[\w.-]+$/.test(x);
const yearDate=x=>typeof x==='string'&&/Z$/.test(x)&&Date.parse(x)>=Date.UTC(2026,0,1)&&Date.parse(x)<Date.UTC(2027,0,1);
const need=(ok,msg)=>{if(!ok)throw Error(msg)};
const key=(...xs)=>JSON.stringify(xs);
const uniq=xs=>[...new Set(xs)];
const url=x=>typeof x==='string'&&/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\//.test(x);

// The source delta is only a candidate filter. All path/blob comparisons
// cover the reviewed base inventory, not every existing repository.
export function sourceKind(baseFiles, file) {
  if(baseFiles.some(b=>b.path===file.path&&b.blob===file.blob))return 'unchanged-path';
  if(baseFiles.some(b=>b.blob===file.blob))return 'inherited-or-moved-blob';
  return baseFiles.some(b=>b.path===file.path)?'changed-source-candidate':'new-source-candidate';
}

const fingerprintAlgorithm='lean-elaborated-expr-sha256-v1';
// A future compiler receipt must bind canonical elaborated type and proof
// digests. Source text, tokens, names, CI success alone cannot supply them.
export function candidateKey(c) {
  return key(c.repo,c.repoId,c.base,c.head,c.path,c.blob,c.declaration,c.statementSHA256,
    c.proofSHA256,c.algorithm,c.toolchain,c.manifestSHA256,c.lineageSHA256,
    c.publication?.at,c.publication?.url,c.actor?.id);
}

function validCandidate(c) {
  return repo(c?.repo)&&id(c.repoId)&&sha40(c.base)&&sha40(c.head)&&c.base!==c.head
    &&typeof c.path==='string'&&c.path.endsWith('.lean')&&!c.path.split('/').includes('..')
    &&sha40(c.blob)&&typeof c.declaration==='string'&&c.declaration.length>0
    &&[c.statementSHA256,c.proofSHA256,c.manifestSHA256,c.lineageSHA256].every(sha64)
    &&c.algorithm===fingerprintAlgorithm&&typeof c.toolchain==='string'&&c.toolchain.startsWith('leanprover/lean4:')
    &&c.publication?.kind==='verified-public-integration'&&yearDate(c.publication.at)
    &&url(c.publication.url);
}
/** The trust argument is a separately reviewed immutable receipt list
 * (empty in this pilot), not a client-supplied boolean or proof checker. */
export function freshDisposition(c, reviewedReceipts=[]) {
  if(!validCandidate(c))return 'incomplete-or-out-of-window';
  const r=reviewedReceipts.find(r=>r.key===candidateKey(c));
  if(!r||r.head!==c.head||r.blob!==c.blob||r.toolchain!==c.toolchain
    ||r.manifestSHA256!==c.manifestSHA256||r.lineageSHA256!==c.lineageSHA256
    ||!url(r.build)||!url(r.replay)||!url(r.axiomAudit)||r.standardOnly!==true)
    return 'no-exact-reviewed-proof-receipt';
  if(r.history!=='complete'||r.inventory!=='complete'||r.originReview!=='complete-bounded'
    ||!Array.isArray(r.baseDeclarations)||!Array.isArray(r.originDeclarations)
    ||!Array.isArray(r.baseFiles))return 'incomplete-lineage';
  const validDecl=x=>typeof x?.declaration==='string'&&sha64(x.statementSHA256)&&sha64(x.proofSHA256);
  if(![...r.baseDeclarations,...r.originDeclarations].every(validDecl)
    ||!r.baseFiles.every(f=>typeof f.path==='string'&&sha40(f.blob)))return 'incomplete-lineage';
  const sk=sourceKind(r.baseFiles,c);
  if(sk==='unchanged-path'||sk==='inherited-or-moved-blob')return 'inherited';
  const matches=[...r.baseDeclarations,...r.originDeclarations].filter(d=>d.statementSHA256===c.statementSHA256);
  if(matches.some(d=>d.proofSHA256===c.proofSHA256))return 'inherited-renamed-or-comment-only';
  if(matches.length)return 'port-or-reproof';
  // It is a newly observed formal declaration in a bounded reviewed lineage,
  // not a universal mathematical novelty claim.
  return 'verified-fresh';
}

function ranks(rows,metrics) {
  rows.sort((a,b)=>{for(const m of metrics){if(a[m]!==b[m])return b[m]-a[m]}return a.id.localeCompare(b.id,'en')});
  let prev=null,rank=0;
  return rows.slice(0,100).map((r,i)=>{
    const vector=metrics.map(k=>r[k]);
    if(!prev||vector.some((v,j)=>v!==prev[j]))rank=i+1;
    prev=vector;return {...r,rank,beauty:null};
  });
}
function freshBoard(candidates,reviewedReceipts) {
  const groups=new Map(),statuses={};
  for(const c of candidates){
    const status=freshDisposition(c,reviewedReceipts);
    statuses[status]=(statuses[status]??0)+1;
    if(status!=='verified-fresh')continue;
    if(!groups.has(c.statementSHA256))groups.set(c.statementSHA256,new Map());
    groups.get(c.statementSHA256).set(candidateKey(c),c);
  }
  const repositories=new Map(),contributors=new Map();
  let ambiguous=0,unallocated=0;
  const inc=(map,id,label,source)=>{if(!map.has(id))map.set(id,{id,label,verifiedFresh:0,sources:[]});const v=map.get(id);v.verifiedFresh++;v.sources.push(source)};
  for(const entries of groups.values()){
    const g=[...entries.values()],repos=uniq(g.map(x=>x.repoId));
    // Cross-repo duplicates are held until origin is uniquely adjudicated.
    if(repos.length!==1){ambiguous++;continue}
    if(uniq(g.map(x=>x.repo.toLowerCase())).length!==1){ambiguous++;continue}
    const c=g[0],refs=uniq(g.map(x=>x.publication.url));
    inc(repositories,c.repoId,c.repo,refs);
    const people=uniq(g.map(x=>x.actor?.id??null));
    const proven=g.every(x=>{
      const r=reviewedReceipts.find(r=>r.key===candidateKey(x));
      return id(x.actor?.id)&&typeof x.actor?.login==='string'&&r?.actorId===x.actor.id&&r?.attribution==='exact-unique-contribution-author';
    });
    if(people.length===1&&proven)inc(contributors,c.actor.id,c.actor.login,refs);
    else unallocated++;
  }
  return {repositories:ranks([...repositories.values()],['verifiedFresh']),
    contributors:ranks([...contributors.values()],['verifiedFresh']),statuses,ambiguous,unallocated};
}
export {freshBoard};

function eventOK(row,entry) {
  return row&&row.client===entry.client.number&&row.head===entry.client.head&&row.actualHead===row.head
    &&row.repository===entry.client.repository&&row.url===entry.client.verificationURL
    &&row.event==='pull_request'&&row.conclusion==='success'&&yearDate(row.createdAt);
}

function collectImpact(pilot,removal,observations) {
  // readPinnedRemoval already verified exact raw bytes and row joins.
  if(!removal)return {repositories:[],contributors:[],adapted:0,unallocated:0,missing:true};
  const dates=new Map(observations.eventDates.map(x=>[x.client,x]));
  need(dates.size===observations.eventDates.length,'duplicate impact event');
  const clients=new Map(pilot.groups.map(g=>[g.client.number,g]));
  const repos=new Map(),people=new Map();let adapted=0,unallocated=0;
  const push=(map,id,label,entry)=>{if(!map.has(id))map.set(id,{id,label,entries:[]});map.get(id).entries.push(entry)};
  for(const entry of removal.rows.values()){
    const {receipt:r,verified,client,edge}=entry, g=clients.get(client.number), date=dates.get(client.number);
    need(g&&eventOK(date,{...entry,client:{...client,verificationURL:g.verification.upstreamCI}}),'impact event receipt mismatch');
    if(!verified)continue;
    if(entry.adapted){adapted++;continue}
    need(client.actor.id!==edge.provider.actor.id,'self-reuse must not enter independent impact');
    const event={...entry,publicEvidenceAt:date.createdAt};
    push(repos,edge.provider.repository.toLowerCase(),edge.provider.repository,event);
    const matched=observations.attributions.filter(a=>a.provider===edge.provider.number&&a.revision===edge.definition.revision&&a.sourceBlob===edge.definition.blob
      &&a.actor.id===edge.provider.actor.id&&a.actor.login===edge.provider.actor.login
      &&sha40(a.addedCommit)&&sha40(a.addedBlob)&&a.declarations.includes(edge.declaration));
    if(matched.length===1){const a=matched[0];push(people,a.actor.id,a.actor.login,{...event,attribution:a})}
    else unallocated++;
  }
  function finish(map) {
    return ranks([...map.values()].map(({id,label,entries})=>{
      const reach=originalReach(entries);
      return {id,label,independentAccounts:uniq(entries.map(e=>e.client.actor.id)).length,
        verifiedEdges:entries.length,independentClientWorks:uniq(entries.map(e=>key(e.client.repository,e.client.number))).length,
        consumerLibraries:uniq(entries.map(e=>e.client.repository.toLowerCase())).length,
        crossLibraryConsumers:uniq(entries.filter(e=>e.client.repository.toLowerCase()!==e.edge.provider.repository.toLowerCase()).map(e=>e.client.repository.toLowerCase())).length,
        proofSites:reach.proofs,depth:reach.chain,mergedConsumers:uniq(entries.filter(e=>e.client.merged).map(e=>e.client.url)).length,
        sources:uniq(entries.map(e=>e.client.url)),rows:entries.map(e=>({provider:e.edge.definition.url,caller:e.edge.use.url,publicEvidenceAt:e.publicEvidenceAt,
          attribution:e.attribution?{commit:'https://github.com/'+e.edge.provider.repository+'/commit/'+e.attribution.addedCommit,note:e.attribution.attribution}:null}))};
    }),['independentAccounts','verifiedEdges','independentClientWorks','crossLibraryConsumers','depth']);
  }
  return {repositories:finish(repos),contributors:finish(people),adapted,unallocated,missing:false};
}
export function boards(surge,snapshot,pilot,removal) {
  summarizeSurge(surge);
  need(snapshot.schemaVersion===1&&snapshot.year===2026&&sha40(snapshot.source.revision),'invalid snapshot');
  need(snapshot.mizar.repository==='mizar/openai-math'&&snapshot.mizar.origin==='openai/math'
    &&sha40(snapshot.mizar.originHead)&&snapshot.mizar.githubId==='1496431352','invalid Mizar ancestry');
  const branches=snapshot.mizar.branches;
  need(branches.length===4&&uniq(branches.map(b=>b.branch)).length===4,'invalid branch inventory');
  for(const b of branches){
    need(sha40(b.head)&&sha40(b.mergeBase)&&Number.isSafeInteger(b.ahead)&&b.ahead>=0&&Number.isSafeInteger(b.behind)&&b.behind>=0
      &&b.receipt==='https://api.github.com/repos/openai/math/compare/'+snapshot.mizar.originHead+'...'+b.head,'invalid compare pin');
    if(b.branch==='main')need(b.head===b.mergeBase&&b.ahead===0&&b.status==='behind'&&b.returnedFiles===0&&b.declCoverage==='no-fork-only-history','invalid inherited main');
    else need(b.declCoverage==='capped-or-unknown'&&b.returnedFiles===300&&b.ahead>0,'unsupported branch ranking');
  }
  need(snapshot.fresh.reviewedReceipts.length===0,'No reviewed fresh receipt manifest is enrolled in this release');
  return {fresh:freshBoard(snapshot.fresh.candidates,[]),
    impact:collectImpact(pilot,removal,snapshot.impact),coverage:surge.records.map(x=>({
      repo:x.repo,reportedPaths:x.reportedPaths,head:x.metadata.head,history:x.repo===snapshot.mizar.repository?'verified fork default ancestry only':'not audited',
      fresh:null})),branches};
}

export async function readFreshSnapshot(raw,surgeRaw) {
  const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
  need(await digest(raw)==='769e3024fe60fc6b06e0eb637a6c68058fefbc2fcb398d5508254bce2e760f7e','fresh evidence snapshot checksum mismatch');
  need(await digest(surgeRaw)==='5adb90081c8589878034885f2d7538ece34a2b46f76d5388b695cc80eed7c981','surge snapshot checksum mismatch');
  const decode=b=>JSON.parse(new TextDecoder().decode(b));
  return {snapshot:decode(raw),surge:decode(surgeRaw)};
}
