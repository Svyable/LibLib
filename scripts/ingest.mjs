// SPDX-License-Identifier: 0BSD
// Snapshot public merged PRs. No source or personal profile data is harvested.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseHistory,matchBors,borsPolicy,validTauReceipt} from './bors.mjs';
const slug=/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const sha=/^[0-9a-f]{40,64}$/;
const login=/^[A-Za-z0-9-]{1,39}(?:\[bot\])?$/;
const ms=x=>Date.parse(x);
const scope='Observed GitHub native merges across registered public repositories, plus verified allowlisted canonical-history Bors landings (Mathlib/master; Tau Ceti/main only with a separate trusted bot receipt). Counts are activity, not proof validity or scientific value. Primary repository events and fork default/other-branch events are distinct tracks; no cross-repository unique-work claim. Unknown historical base branches remain unknown. Coverage reports unresolved external merges separately.';
export function validateRegistry(r){
 if(r?.schemaVersion!==1||!Array.isArray(r.libraries))throw Error('Invalid registry');
 const ids=new Set(),repos=new Set();
 for(const l of r.libraries){if(typeof l.id!=='string'||!l.id||!slug.test(l.repo)||ids.has(l.id)||repos.has(l.repo.toLowerCase()))throw Error('Duplicate or invalid registry library');ids.add(l.id);repos.add(l.repo.toLowerCase())}
 return r;
}
export function receipt(lib,p,observedAt){
 if(!p?.merged_at)return null;
 if(!Number.isSafeInteger(p.number)||p.number<1||!Number.isFinite(ms(p.merged_at)))throw Error('Malformed merged PR');
 if(ms(p.merged_at)>ms(observedAt))return null;
 const actor=login.test(p.user?.login??'')?p.user.login:'[deleted]';
 return {id:lib.repo.toLowerCase()+'#'+p.number,library:lib.id,actor,actorId:Number.isSafeInteger(p.user?.id)?p.user.id:null,kind:'merge',status:'confirmed',baseRef:typeof p.base?.ref==='string'?p.base.ref:null,artifact:lib.repo+'#'+p.number,url:'https://github.com/'+lib.repo+'/pull/'+p.number,head:sha.test(p.head?.sha??'')?p.head.sha:null,mergeCommit:sha.test(p.merge_commit_sha??'')?p.merge_commit_sha:null,mergedAt:p.merged_at};
}
function safePrior(lib,r,observedAt){
 if(!r||r.library!==lib.id||r.kind!=='merge'||r.status!=='confirmed'||!Number.isFinite(ms(r.mergedAt))||ms(r.mergedAt)>ms(observedAt)||!(login.test(r.actor)||r.actor==='[deleted]'))return false;
 const m=r.id?.match(/#([1-9][0-9]*)$/);if(!m)return false;
 return r.id===lib.repo.toLowerCase()+'#'+m[1]&&r.url==='https://github.com/'+lib.repo+'/pull/'+m[1]&&
   (borsPolicy(lib)?.kind!=='tauceti'||r.mergeEvidence!=='bors-canonical-history'||validTauReceipt(r));
}
// An opt-in caller may supply an issue-comment page reader. Refuse partial comment
// histories (maximum three 100-row pages); one lookup is at most three requests.
export function createTauBotReader(readPage){
 return async ({number})=>{
  if(!Number.isSafeInteger(number)||number<1)return null;
  const comments=[];
  for(let page=1;page<=3;page++){
   const rows=await readPage({number,page,perPage:100});
   if(!Array.isArray(rows)||rows.length>100)return null;
   comments.push(...rows);
   if(rows.length<100)return comments;
  }
  return null; // no evidence from a truncated comment listing
 };
}

export async function collectRepo({lib,prior=[],previous=null,readPage,observedAt,maxPages=1000,
 borsHistory=null,canonicalHistoryHead=null,readBotComments=null,maxTauBotLookups=0}){
 const records=new Map(prior.filter(r=>safePrior(lib,r,observedAt)).map(r=>[r.id,r]));
 const policy=borsPolicy(lib),isMathlib=policy?.kind==='mathlib',isTau=policy?.kind==='tauceti';
 // Tau Ceti is deliberately opt-in. The caller must supply a successfully captured
 // complete first-parent history and exact head, and a bounded trusted-comment reader.
 // No title-only or raw staging-commit credit, and no live workflow enables this yet.
 const tauReady=isTau&&borsHistory instanceof Map&&borsHistory.size>0&&sha.test(canonicalHistoryHead??'')&&
   typeof readBotComments==='function'&&Number.isSafeInteger(maxTauBotLookups)&&
   maxTauBotLookups>=1&&maxTauBotLookups<=64;
 if(isTau&&!tauReady&&previous?.strategyVersion===policy.strategyVersion){
  // Never advance a combined-history cursor while either evidence channel is absent.
  // Previously confirmed observations survive; new external credits are not created.
  return {records:[...records.values()],coverage:{...previous,library:lib.id,status:'partial',
   observedAt,recordsCount:records.size,pages:0,botLookups:0,error:'Tau Ceti canonical history or bounded bot reader unavailable; cursor preserved'}};
 }
 const strategyVersion=isMathlib||tauReady?policy.strategyVersion:'native-v1';
 const oldUnresolved=Array.isArray(previous?.unresolvedExternalIds)?previous.unresolvedExternalIds:[];
 // Reconcile historical marker rows from the start when switching evidence strategy,
 // retaining every known unresolved ID throughout the migration.
 if((isMathlib||tauReady)&&previous?.strategyVersion!==strategyVersion)previous=null;
 // Old partial snapshots recorded a count but not unresolved PR identities. Do not silently clear them.
 if(previous?.unresolvedBors>0&&!Array.isArray(previous.unresolvedExternalIds))previous=null;
 const watermark=previous?.lastTraversalAt??previous?.lastCompleteAt;
 const since=Number.isFinite(ms(watermark))&&ms(watermark)<=ms(observedAt)?ms(watermark)-48*3600*1000:null;
 const resuming=since===null&&previous?.mode==='full'&&Number.isSafeInteger(previous?.nextPage)&&previous.nextPage>1&&!previous?.malformed;
 const scanStartedAt=resuming&&Number.isFinite(ms(previous.scanStartedAt))?previous.scanStartedAt:observedAt;
 const firstPage=resuming?Math.max(1,previous.nextPage-2):1;
 let done=false,malformed=false,pages=0,error=null,nextPage=firstPage,botLookups=0;
 const unresolved=new Set(isTau?oldUnresolved:(since!==null||resuming)?(previous?.unresolvedExternalIds??[]):[]);
 // Once an ambiguous or incomplete comment history has been attempted in this
 // traversal, skip its retry on overlap pages; keep it unresolved. Otherwise a
 // full budget of ambiguous rows on one page can starve all later rows forever.
 const tauAttempted=new Set(tauReady?(previous?.tauBotAttemptedIds??[]):[]);
 const tauCanonicalPending=new Set(isTau?(previous?.tauCanonicalPendingIds??[]):[]);
 scan: for(let page=firstPage;page<firstPage+maxPages;page++){
  let batch;try{batch=await readPage({page,sort:since===null?'created':'updated',direction:since===null?'asc':'desc'});if(!Array.isArray(batch))throw Error('Bad response')}catch(e){error=String(e.message).slice(0,200);break}
  pages++;nextPage=page+1;
  for(const raw of batch){try{
   let r=receipt(lib,raw,observedAt);
   if(r){r.mergeEvidence='github-native';records.set(r.id,r);unresolved.delete(raw.number);tauCanonicalPending.delete(raw.number);continue}
   if(isMathlib||tauReady){
    const priorRecord=records.get(lib.repo.toLowerCase()+'#'+raw.number);
    if(priorRecord&&priorRecord.mergeEvidence!=='bors-canonical-history'){
     // A duplicate closed/unmerged row cannot replace an already observed native merge.
     unresolved.delete(raw.number);tauCanonicalPending.delete(raw.number);continue
    }
    let match=matchBors(lib,raw,borsHistory,observedAt);
    if(tauReady&&match?.needsBot){
     tauCanonicalPending.add(raw.number);
     const seen=records.get(lib.repo.toLowerCase()+'#'+raw.number);
     if(seen?.mergeEvidence==='bors-canonical-history'&&validTauReceipt(seen)&&
        seen.mergeCommit===match.canonicalCandidate){
      // The same canonical credit is already independently evidenced; a two-page
      // overlap must not spend another comment lookup on it.
      unresolved.delete(raw.number);tauCanonicalPending.delete(raw.number);continue
     }
     if(tauAttempted.has(raw.number)){unresolved.add(raw.number);continue}
     if(botLookups>=maxTauBotLookups){
      unresolved.add(raw.number);error='Tau Ceti bot lookup budget exhausted';
      nextPage=page;break scan; // resume this partially processed page, never skip it
     }
     botLookups++;tauAttempted.add(raw.number);
     let comments;try{comments=await readBotComments({number:raw.number,maxPages:3})}catch{comments=null}
     match=matchBors(lib,raw,borsHistory,observedAt,Array.isArray(comments)?comments:[]);
    }else if(tauReady)tauCanonicalPending.delete(raw.number);
    if(match?.unresolved){unresolved.add(raw.number);continue}
    if(match){
     r=receipt(lib,{...raw,merged_at:match.at,merge_commit_sha:match.commit},observedAt);
     if(r){
      r.mergeEvidence=match.method;r.commitUrl='https://github.com/'+(isTau?'TauCetiProject/TauCeti':lib.repo)+'/commit/'+match.commit;
      if(tauReady)r.externalEvidence={...match.botEvidence,canonicalHistoryHead};
      records.set(r.id,r);unresolved.delete(raw.number);tauCanonicalPending.delete(raw.number)
     }
    }
   }else if(raw?.state==='closed'&&!raw?.merged_at&&/^\[Merged by Bors\]/.test(raw.title??''))unresolved.add(raw.number);
  }catch{malformed=true}}
  if(batch.length<100||(since!==null&&batch.every(x=>Number.isFinite(ms(x.updated_at))&&ms(x.updated_at)<since))){done=true;break}
 }
 const traversalComplete=done&&!malformed&&!error;const unresolvedBors=unresolved.size;
 const evidenceReady=isMathlib?borsHistory!==null:isTau?tauReady:true;
 const complete=traversalComplete&&!unresolvedBors&&evidenceReady;
 const status=complete?'complete':records.size||pages?'partial':'unavailable';
 const historyHead=isMathlib?process.env.MATHLIB_HISTORY_HEAD??null:tauReady?canonicalHistoryHead:null;
 return {records:[...records.values()],coverage:{library:lib.id,status,observedAt,recordsCount:records.size,pages,
  botLookups,lastCompleteAt:complete?(since===null?scanStartedAt:observedAt):previous?.lastCompleteAt??null,
  lastTraversalAt:traversalComplete?(since===null?scanStartedAt:observedAt):watermark??null,
  mode:since===null?'full':'incremental',strategyVersion,scanStartedAt,
  nextPage:isTau?nextPage:resuming&&!done?Math.max(previous.nextPage,nextPage):nextPage,
  malformed,unresolvedBors,unresolvedExternalIds:[...unresolved].sort((a,b)=>a-b),
  ...(isTau?{tauCanonicalPendingIds:[...tauCanonicalPending].sort((a,b)=>a-b),
   tauBotAttemptedIds:traversalComplete?[]:[...tauAttempted].sort((a,b)=>a-b)}:{}),
  canonicalHistoryHead:historyHead,
  error:error??(malformed?'Malformed merged PR row':!done?'Page budget exhausted':
   isMathlib&&!borsHistory?'Canonical Mathlib history unavailable':
   isTau&&!tauReady?'Tau Ceti canonical history or bounded bot reader unavailable':
   unresolvedBors?'Unresolved external merge markers':null)}};
}
export function summarize(registry,records,coverage,observedAt){
 const librariesBy=new Map(registry.libraries.map(l=>[l.id,l]));
 const counts=new Map(registry.libraries.map(l=>[l.id,{count:0,nativeCount:0,canonicalCount:0,defaultCount:0,otherBranchCount:0,unknownBaseCount:0}])),actors=new Map(),seen=new Set();
 const totals={records:0,libraries:registry.libraries.length,users:0,primaryRecords:0,forkDefaultRecords:0,forkOtherBranchRecords:0,forkUnknownBaseRecords:0,deletedAuthorRecords:0};
 for(const r of records){if(!counts.has(r.library)||r.kind!=='merge'||r.status!=='confirmed'||seen.has(r.id))continue;seen.add(r.id);
 const lib=librariesBy.get(r.library),libCounts=counts.get(r.library),isFork=lib.role==='fork';
 libCounts.count++;totals.records++;
 if(r.mergeEvidence==='bors-canonical-history')libCounts.canonicalCount++;else libCounts.nativeCount++;
 const where=typeof r.baseRef!=='string'||!r.baseRef?'unknown':r.baseRef===lib.branch?'default':'other';
 if(where==='default')libCounts.defaultCount++;else if(where==='other')libCounts.otherBranchCount++;else libCounts.unknownBaseCount++;
 if(!isFork)totals.primaryRecords++;else if(where==='default')totals.forkDefaultRecords++;else if(where==='other')totals.forkOtherBranchRecords++;else totals.forkUnknownBaseRecords++;
 if(r.actor==='[deleted]'){totals.deletedAuthorRecords++;continue}
 const key=r.actorId!==null&&r.actorId!==undefined?'id:'+r.actorId:'login:'+r.actor.toLowerCase();
 let a=actors.get(key);if(!a){a={actor:r.actor,count:0,libs:new Set(),latest:'',primaryCount:0,primaryDefaultCount:0,primaryOtherBranchCount:0,primaryUnknownBaseCount:0,forkCount:0,forkDefaultCount:0,forkOtherBranchCount:0,forkUnknownBaseCount:0};actors.set(key,a)}a.count++;a.libs.add(r.library);
 if(!isFork){a.primaryCount++;if(where==='default')a.primaryDefaultCount++;else if(where==='other')a.primaryOtherBranchCount++;else a.primaryUnknownBaseCount++;}else{a.forkCount++;if(where==='default')a.forkDefaultCount++;else if(where==='other')a.forkOtherBranchCount++;else a.forkUnknownBaseCount++;}
 if(r.mergedAt>a.latest){a.actor=r.actor;a.latest=r.mergedAt}}
 const libraries=[...counts].map(([library,c])=>({library,role:librariesBy.get(library).role==='fork'?'fork':'primary',...c})).sort((a,b)=>b.count-a.count||a.library.localeCompare(b.library));
 const users=[...actors.values()].map(a=>({actor:a.actor,count:a.count,libraries:a.libs.size,primaryCount:a.primaryCount,primaryDefaultCount:a.primaryDefaultCount,primaryOtherBranchCount:a.primaryOtherBranchCount,primaryUnknownBaseCount:a.primaryUnknownBaseCount,forkCount:a.forkCount,forkDefaultCount:a.forkDefaultCount,forkOtherBranchCount:a.forkOtherBranchCount,forkUnknownBaseCount:a.forkUnknownBaseCount})).sort((a,b)=>b.count-a.count||a.actor.localeCompare(b.actor));totals.users=users.length;
 return {schemaVersion:1,observedAt,scope,coverage,libraries,users,totals};
}
async function loadPrior(){
 const url=process.env.PREVIOUS_RECEIPTS_URL;
 if(!url)return null;
 // Only the project's own published artifact; never accept arbitrary input URLs or send API tokens.
 if(url!=='https://svyable.github.io/LibLib/receipts.json')throw Error('Unexpected previous snapshot URL');
 try{const r=await fetch(url,{signal:AbortSignal.timeout(25000)});if(!r.ok)return null;const p=await r.json();return p?.schemaVersion===1&&Array.isArray(p.records)&&Array.isArray(p.coverage)?p:null}catch{return null}
}
async function main(){
 const [registryPath,out]=process.argv.slice(2);if(!registryPath||!out)throw Error('Usage: node scripts/ingest.mjs registry.json output-dir');
 const registry=validateRegistry(JSON.parse(await readFile(registryPath,'utf8'))),observedAt=new Date().toISOString();
 let borsHistory=null;if(process.env.MATHLIB_HISTORY){try{const data=await readFile(process.env.MATHLIB_HISTORY,'utf8');const h=parseHistory(data);if(h.size>0){borsHistory=h;console.log('Canonical Mathlib history: '+h.size+' PR-suffixed subjects')}}catch(e){console.log('Canonical Mathlib history not available')}}
 const prior=await loadPrior(),priorBy=new Map(),coverageBy=new Map((prior?.coverage??[]).map(x=>[x.library,x]));
 for(const r of prior?.records??[]){if(!priorBy.has(r.library))priorBy.set(r.library,[]);priorBy.get(r.library).push(r)}
 const headers={Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'};
 if(process.env.GH_TOKEN)headers.Authorization='Bearer '+process.env.GH_TOKEN;
 // Bounded runtime and parallelism. Partial coverage stays visible; subsequent hourly jobs resume from a complete watermark or rebuild partial histories.
 let globalStop=null,next=0;const results=[],deadline=Date.now()+14*60*1000;
 const order=registry.libraries.map((lib,i)=>({lib,i})).sort((a,b)=>{
 const rank=x=>({unavailable:0,partial:1,complete:2})[coverageBy.get(x.lib.id)?.status]??0;return rank(a)-rank(b)||a.i-b.i});
 async function worker(){for(;;){const slot=order[next++];if(!slot)return;const {lib,i}=slot;const result=await collectRepo({lib,prior:priorBy.get(lib.id)??[],previous:coverageBy.get(lib.id)??null,observedAt,borsHistory:borsPolicy(lib)?.kind==='mathlib'?borsHistory:null,readPage:async({page,sort,direction})=>{
 if(globalStop)throw Error(globalStop);if(Date.now()>=deadline)throw Error('Run time budget exhausted');
 const u='https://api.github.com/repos/'+lib.repo+'/pulls?state=closed&sort='+sort+'&direction='+direction+'&per_page=100&page='+page;
 let r=await fetch(u,{headers,signal:AbortSignal.timeout(20000)});
 if(r.status===403||r.status===429){if(r.headers.get('x-ratelimit-remaining')==='0'||r.status===429||r.headers.has('retry-after'))globalStop='GitHub rate limit';throw Error('HTTP '+r.status)}
 if(!r.ok)throw Error('HTTP '+r.status);return r.json()}});
 results[i]=result;console.log(lib.repo+': '+result.coverage.status+', '+result.records.length+' observed merges, '+result.coverage.pages+' pages');}}
 await Promise.all(Array.from({length:3},worker));
 const coverage=results.map(r=>r.coverage),records=results.flatMap(r=>r.records).sort((a,b)=>a.id.localeCompare(b.id));
 const snapshot={schemaVersion:1,observedAt,scope,coverage,records};
 const summary=summarize(registry,records,coverage,observedAt);
 await mkdir(out,{recursive:true});await writeFile(resolve(out,'receipts.json'),JSON.stringify(snapshot)+'\n');await writeFile(resolve(out,'leaderboard.json'),JSON.stringify(summary)+'\n');
 console.log('Coverage '+coverage.filter(x=>x.status==='complete').length+'/'+coverage.length+' complete; '+records.length+' observed merged PRs.');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();

