// SPDX-License-Identifier: 0BSD
// Snapshot public merged PRs. No source or personal profile data is harvested.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {parseHistory,matchBors} from './bors.mjs';
import {loadTauHistory,matchTau} from './tau-history.mjs';
import {tauRepo,fetchQueue,backfill} from './tau-backfill.mjs';
const canonical=r=>['bors-canonical-history','tauceti-queue'].includes(r.mergeEvidence)
const slug=/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const sha=/^[0-9a-f]{40,64}$/;
const login=/^[A-Za-z0-9-]{1,39}(?:\[bot\])?$/;
const ms=x=>Date.parse(x);
const scope='Observed GitHub native merges across registered public repositories, plus Mathlib Bors and Tau Ceti queue landings matched to canonical first-parent history. Counts are activity, not proof validity or scientific value. Primary repository events and fork default/other-branch events are distinct tracks; no cross-repository unique-work claim. Unknown historical base branches remain unknown. Coverage reports unresolved external merges separately.';
export function validateRegistry(r){
 if(r?.schemaVersion!==1||!Array.isArray(r.libraries))throw Error('Invalid registry');
 const ids=new Set(),repos=new Set();
 for(const l of r.libraries){if(typeof l.id!=='string'||!l.id||!slug.test(l.repo)||ids.has(l.id)||repos.has(l.repo.toLowerCase()))throw Error('Duplicate or invalid registry library');ids.add(l.id);repos.add(l.repo.toLowerCase())}
 return r;
}
// GitHub assigns deleted authors' PRs to a shared placeholder. Keep the
// landing, but never rank the placeholder as a single contributor.
// https://docs.github.com/en/account-and-profile/concepts/account-management
function normalizeAuthor(r){
 return /^ghost$/i.test(r.actor)||r.actor==='[deleted]'&&r.actorId!=null
  ? {...r,actor:'[deleted]',actorId:null} : r;
}
export function receipt(lib,p,observedAt){
 if(!p?.merged_at)return null;
 if(!Number.isSafeInteger(p.number)||p.number<1||!Number.isFinite(ms(p.merged_at)))throw Error('Malformed merged PR');
 if(ms(p.merged_at)>ms(observedAt))return null;
 const actor=login.test(p.user?.login??'')?p.user.login:'[deleted]';
 return normalizeAuthor({id:lib.repo.toLowerCase()+'#'+p.number,library:lib.id,actor,actorId:Number.isSafeInteger(p.user?.id)?p.user.id:null,kind:'merge',status:'confirmed',baseRef:typeof p.base?.ref==='string'?p.base.ref:null,artifact:lib.repo+'#'+p.number,url:'https://github.com/'+lib.repo+'/pull/'+p.number,head:sha.test(p.head?.sha??'')?p.head.sha:null,mergeCommit:sha.test(p.merge_commit_sha??'')?p.merge_commit_sha:null,mergedAt:p.merged_at});
}
function safePrior(lib,r,observedAt){
 if(!r||r.library!==lib.id||r.kind!=='merge'||r.status!=='confirmed'||!Number.isFinite(ms(r.mergedAt))||ms(r.mergedAt)>ms(observedAt)||!(login.test(r.actor)||r.actor==='[deleted]'))return false;
 const m=r.id?.match(/#([1-9][0-9]*)$/);if(!m)return false;
 return r.id===lib.repo.toLowerCase()+'#'+m[1]&&r.url==='https://github.com/'+lib.repo+'/pull/'+m[1];
}
export async function collectRepo({lib,prior=[],previous=null,readPage,observedAt,maxPages=1000,borsHistory=null,tauHistory=null,readQueue=null,queueDeadline}){
 const records=new Map(prior.filter(r=>safePrior(lib,r,observedAt)).map(r=>[r.id,normalizeAuthor(r)]));
 const isMathlib=lib.repo.toLowerCase()==='leanprover-community/mathlib4',strategyVersion=isMathlib?'native-and-bors-v1':'native-v1';
 // A native-only complete watermark cannot certify a combined Bors history.
 if(isMathlib&&previous?.strategyVersion!==strategyVersion)previous=null;
 // Old partial snapshots recorded a count but not unresolved PR identities. Do not silently clear them.
 if(previous?.unresolvedBors>0&&!Array.isArray(previous.unresolvedExternalIds))previous=null;
 const isTau=lib.repo===tauRepo
 const watermark=previous?.lastTraversalAt??previous?.lastCompleteAt;
 // Re-read 48 hours of overlap. A partial initial scan is never treated as a full history.
 const since=Number.isFinite(ms(watermark))&&ms(watermark)<=ms(observedAt)?ms(watermark)-48*3600*1000:null;
 const resuming=since===null&&previous?.mode==='full'&&Number.isSafeInteger(previous?.nextPage)&&previous.nextPage>1&&!previous?.malformed;
 const scanStartedAt=resuming&&Number.isFinite(ms(previous.scanStartedAt))?previous.scanStartedAt:observedAt;
 const firstPage=resuming?Math.max(1,previous.nextPage-2):1;
 let done=false,malformed=false,pages=0,error=null,nextPage=firstPage;
 const unresolved=new Set((since!==null||resuming)?(previous?.unresolvedExternalIds??[]):[]);
 // Recheck carried queue evidence against the latest first-parent tree.
 // Missing history retains previous observations but leaves the crawl partial.
 if(isTau&&tauHistory){
   for(const [key,r] of records)if(r.mergeEvidence==='tauceti-queue'){
     const n=Number(key.split('#')[1]),c=tauHistory.candidates.get(n)
     if(c?.commit!==r.mergeCommit||c?.accepted!==r.head||c?.at!==r.mergedAt){
       records.delete(key)
       unresolved.add(n)
     }
   }
 }
 function queueReceipt(raw){
   if(!isTau||!tauHistory)return false
   const match=matchTau(lib,raw,tauHistory,observedAt)
   if(!match||!Number.isSafeInteger(raw.user?.id)||raw.user.id<=0||!/^[-a-z0-9]{1,39}$/i.test(raw.user?.login||'')||/^ghost$/i.test(raw.user.login))return false
   const r=receipt(lib,{...raw,merged_at:match.at,merge_commit_sha:match.commit},observedAt)
   if(!r||records.get(r.id)?.mergeEvidence==='github-native')return false
   r.mergeEvidence=match.method
   r.commitUrl='https://github.com/'+lib.repo+'/commit/'+match.commit
   r.closedAt=raw.closed_at
   records.set(r.id,r)
   unresolved.delete(raw.number)
   return true
 }
 for(let page=firstPage;page<firstPage+maxPages;page++){
  let batch;try{batch=await readPage({page,sort:since===null?'created':'updated',direction:since===null?'asc':'desc'});if(!Array.isArray(batch))throw Error('Bad response')}catch(e){error=String(e.message).slice(0,200);break}
  pages++;nextPage=page+1;
  for(const raw of batch){try{
   let r=receipt(lib,raw,observedAt);
   if(r){r.mergeEvidence='github-native';records.set(r.id,r);unresolved.delete(raw.number);continue}
   if(isTau){
     if(queueReceipt(raw))continue
     // A refreshed, conflicting PR cannot be both confirmed and unresolved.
     const key=lib.repo.toLowerCase()+'#'+raw.number,priorRow=records.get(key)
     if(priorRow?.mergeEvidence==='tauceti-queue'&&tauHistory){
       records.delete(key)
       unresolved.add(raw.number)
     }else if(priorRow)continue
   }
   if(isMathlib){const match=matchBors(lib,raw,borsHistory,observedAt);
    if(match?.unresolved){unresolved.add(raw.number);continue}
    if(match){r=receipt(lib,{...raw,merged_at:match.at,merge_commit_sha:match.commit},observedAt);if(r){r.mergeEvidence=match.method;r.commitUrl='https://github.com/'+lib.repo+'/commit/'+match.commit;records.set(r.id,r);unresolved.delete(raw.number)}}
   }else if(raw?.state==='closed'&&!raw?.merged_at&&/^\[Merged by Bors\]/.test(raw.title??''))unresolved.add(raw.number);
  }catch{malformed=true}}
  if(batch.length<100||(since!==null&&batch.every(x=>Number.isFinite(ms(x.updated_at))&&ms(x.updated_at)<since))){done=true;break}
 }
 const queue=isTau?{queueHead:tauHistory?.head??null,queueScan:previous?.queueScan??null}:{}
 if(isTau&&tauHistory&&readQueue&&unresolved.size){
   queue.queueScan=await backfill({previous,history:tauHistory,unresolved,observedAt,
     readBatch:readQueue,accept:queueReceipt,deadline:queueDeadline})
   console.log('Tau Ceti matched history',JSON.stringify(queue))
 }
 if(isTau)queue.queueMatched=[...records.values()].filter(r=>r.mergeEvidence==='tauceti-queue').length
 const traversalComplete=done&&!malformed&&!error;const unresolvedBors=unresolved.size;
 const complete=traversalComplete&&!unresolvedBors&&(!isMathlib||borsHistory!==null)&&(!isTau||!!tauHistory);
 const status=complete?'complete':records.size||pages?'partial':'unavailable';
 return {records:[...records.values()],coverage:{...queue,library:lib.id,status,observedAt,recordsCount:records.size,pages,lastCompleteAt:complete?(since===null?scanStartedAt:observedAt):previous?.lastCompleteAt??null,lastTraversalAt:traversalComplete?(since===null?scanStartedAt:observedAt):watermark??null,mode:since===null?'full':'incremental',strategyVersion,scanStartedAt,nextPage:resuming&&!done?Math.max(previous.nextPage,nextPage):nextPage,malformed,unresolvedBors,unresolvedExternalIds:[...unresolved].sort((a,b)=>a-b),canonicalHistoryHead:isMathlib?process.env.MATHLIB_HISTORY_HEAD??null:queue.queueHead??null,error:error??(malformed?'Malformed merged PR row':!done?'Page budget exhausted':isMathlib&&!borsHistory?'Canonical Mathlib history unavailable':isTau&&!tauHistory?'Tau Ceti history unavailable':unresolvedBors?'Unresolved external merge markers':null)}};
}
export const actorKey=r=>r.actorId!==null&&r.actorId!==undefined?'id:'+r.actorId:'login:'+r.actor.toLowerCase();
export function summarize(registry,records,coverage,observedAt,accepted=null){
 const librariesBy=new Map(registry.libraries.map(l=>[l.id,l]));
 const counts=new Map(registry.libraries.map(l=>[l.id,{count:0,nativeCount:0,canonicalCount:0,defaultCount:0,otherBranchCount:0,unknownBaseCount:0}])),actors=new Map(),seen=new Set();
 const totals={records:0,libraries:registry.libraries.length,users:0,primaryRecords:0,forkDefaultRecords:0,forkOtherBranchRecords:0,forkUnknownBaseRecords:0,deletedAuthorRecords:0};
 for(const raw of records){const r=normalizeAuthor(raw);if(!counts.has(r.library)||r.kind!=='merge'||r.status!=='confirmed'||seen.has(r.id))continue;seen.add(r.id);if(accepted)accepted.push(r);
 const lib=librariesBy.get(r.library),libCounts=counts.get(r.library),isFork=lib.role==='fork';
 libCounts.count++;totals.records++;
 if(canonical(r))libCounts.canonicalCount++;else libCounts.nativeCount++;
 const def=lib.branch||lib.defaultBranch;const where=typeof r.baseRef!=='string'||!r.baseRef||!def?'unknown':r.baseRef===def?'default':'other';
 if(where==='default')libCounts.defaultCount++;else if(where==='other')libCounts.otherBranchCount++;else libCounts.unknownBaseCount++;
 if(!isFork)totals.primaryRecords++;else if(where==='default')totals.forkDefaultRecords++;else if(where==='other')totals.forkOtherBranchRecords++;else totals.forkUnknownBaseRecords++;
 if(r.actor==='[deleted]'){totals.deletedAuthorRecords++;continue}
 const key=actorKey(r);
 let a=actors.get(key);if(!a){a={actor:r.actor,count:0,libs:new Set(),latest:'',primaryCount:0,primaryDefaultCount:0,primaryOtherBranchCount:0,primaryUnknownBaseCount:0,forkCount:0,forkDefaultCount:0,forkOtherBranchCount:0,forkUnknownBaseCount:0};actors.set(key,a)}a.count++;a.libs.add(r.library);
 if(!isFork){a.primaryCount++;if(where==='default')a.primaryDefaultCount++;else if(where==='other')a.primaryOtherBranchCount++;else a.primaryUnknownBaseCount++;}else{a.forkCount++;if(where==='default')a.forkDefaultCount++;else if(where==='other')a.forkOtherBranchCount++;else a.forkUnknownBaseCount++;}
 if(r.mergedAt>a.latest){a.actor=r.actor;a.latest=r.mergedAt}}
 const libraries=[...counts].map(([library,c])=>({library,role:librariesBy.get(library).role==='fork'?'fork':'primary',...c})).sort((a,b)=>b.count-a.count||a.library.localeCompare(b.library));
 const users=[...actors].map(([actorKey,a])=>({actorKey,actor:a.actor,count:a.count,libraries:a.libs.size,primaryCount:a.primaryCount,primaryDefaultCount:a.primaryDefaultCount,primaryOtherBranchCount:a.primaryOtherBranchCount,primaryUnknownBaseCount:a.primaryUnknownBaseCount,forkCount:a.forkCount,forkDefaultCount:a.forkDefaultCount,forkOtherBranchCount:a.forkOtherBranchCount,forkUnknownBaseCount:a.forkUnknownBaseCount})).sort((a,b)=>b.count-a.count||a.actor.localeCompare(b.actor));totals.users=users.length;
 return {schemaVersion:1,observedAt,scope,coverage,libraries,users,totals};
}
// One accepted receipt stream supplies both rank and history. Sparse UTC daily deltas preserve every recorded observation day across all periods.
export function snapshotArtifacts(registry,records,coverage,observedAt){
 const accepted=[],summary=summarize(registry,records,coverage,observedAt,accepted);
 const historyStamp=createHash('sha256').update(JSON.stringify([observedAt,registry.libraries.map(l=>[l.id,l.role||'primary']),accepted])).digest('hex');
 summary.historyStamp=historyStamp;
 const now=ms(observedAt),starts={all:-Infinity,'2027':Date.UTC(2027,0,1),'30':now-30*86400000,'90':now-90*86400000};
 const libs=new Map(registry.libraries.map(l=>[l.id,l])),series=new Map();
 function init(key){if(!series.has(key))series.set(key,new Map(Object.keys(starts).map(period=>[period,{total:0,undated:0,buckets:new Map()}])))}
 function add(key,r){
  init(key);
  const periods=series.get(key),date=ms(r.mergedAt),dated=Number.isFinite(date)&&date<=now;
  for(const [period,start] of Object.entries(starts)){
   if(period!=='all'&&(!dated||date<start))continue;
   if(!periods.has(period))periods.set(period,{total:0,undated:0,buckets:new Map()});
   const p=periods.get(period);p.total++;
   if(!dated){p.undated++;continue}
   const stamp=new Date(date).toISOString().slice(0,10);
   const bucket=p.buckets.get(stamp)||[0,0,0,0,0,0],lib=libs.get(r.library),def=lib.branch||lib.defaultBranch;
   const component=typeof r.baseRef!=='string'||!r.baseRef||!def?3:r.baseRef===def?1:2;
   bucket[0]++;bucket[component]++;bucket[canonical(r)?5:4]++;p.buckets.set(stamp,bucket);
  }
 }
 for(const l of registry.libraries)init('library:'+l.id);
 for(const a of summary.users){init('author:primary:'+a.actorKey);init('author:fork:'+a.actorKey)}
 for(const r of accepted){const role=libs.get(r.library).role==='fork'?'fork':'primary';add('library:'+r.library,r);if(r.actor!=='[deleted]')add('author:'+role+':'+actorKey(r),r)}
 const entries=Object.fromEntries([...series].map(([key,periods])=>[key,Object.fromEntries([...periods].map(([p,x])=>[p,{total:x.total,undated:x.undated,points:[...x.buckets].sort(([a],[b])=>a.localeCompare(b)).map(([date,counts])=>[date,...counts])}]))]));
 const history={schemaVersion:1,resolution:'utc-day',observedAt,historyStamp,scope:'Cumulative dated observed confirmed merged PRs only, not stars or scientific value. No pre-observation baseline; missing evidence is not zero activity.',entries};
 return {summary,history,snapshot:{schemaVersion:1,observedAt,historyStamp,scope,coverage,records:accepted}};
}
async function loadPrior(){
 const url=process.env.PREVIOUS_RECEIPTS_URL;
 if(!url)return null;
 // Only the project's own published artifact; never accept arbitrary input URLs or send API tokens.
 if(url!=='https://svyable.github.io/LibLib/receipts.json')throw Error('Unexpected previous snapshot URL');
 for(let attempt=0;attempt<3;attempt++){
   try{
     const r=await fetch(url,{signal:AbortSignal.timeout(50000)})
     if(r.ok){
       const p=await r.json()
       if(p?.schemaVersion===1&&Array.isArray(p.records)&&p.records.length&&Array.isArray(p.coverage)&&p.coverage.length)return p
     }
   }catch{}
 }
 return null
}
async function main(){
 const [registryPath,out]=process.argv.slice(2);if(!registryPath||!out)throw Error('Usage: node scripts/ingest.mjs registry.json output-dir');
 const registry=validateRegistry(JSON.parse(await readFile(registryPath,'utf8'))),observedAt=new Date().toISOString();
 let borsHistory=null;if(process.env.MATHLIB_HISTORY){try{const data=await readFile(process.env.MATHLIB_HISTORY,'utf8');const h=parseHistory(data);if(h.size>0){borsHistory=h;console.log('Canonical Mathlib history: '+h.size+' PR-suffixed subjects')}}catch(e){console.log('Canonical Mathlib history not available')}}
 let tauHistory=null
 if(registry.libraries.some(l=>l.repo===tauRepo)){
   try{tauHistory=await loadTauHistory()}
   catch{console.warn('Tau Ceti history unavailable. Keeping unresolved markers for retry.')}
 }
 const prior=await loadPrior(),priorBy=new Map(),coverageBy=new Map((prior?.coverage??[]).map(x=>[x.library,x]));
 for(const r of prior?.records??[]){if(!priorBy.has(r.library))priorBy.set(r.library,[]);priorBy.get(r.library).push(r)}
 if(process.env.PREVIOUS_RECEIPTS_URL&&!prior)throw Error('Previous published snapshot unavailable. Refusing an incomplete replacement.')
 const headers={Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'};
 if(process.env.GH_TOKEN)headers.Authorization='Bearer '+process.env.GH_TOKEN;
 // Bounded runtime and parallelism. Partial coverage stays visible; subsequent hourly jobs resume from a complete watermark or rebuild partial histories.
 let globalStop=null,next=0;const results=[],deadline=Date.now()+14*60*1000;
 const order=registry.libraries.map((lib,i)=>({lib,i})).sort((a,b)=>{
 const rank=x=>({unavailable:0,partial:1,complete:2})[coverageBy.get(x.lib.id)?.status]??0;return rank(a)-rank(b)||a.i-b.i});
 async function worker(){for(;;){const slot=order[next++];if(!slot)return;const {lib,i}=slot;const result=await collectRepo({lib,tauHistory,readQueue:process.env.GH_TOKEN?ids=>fetchQueue(ids,process.env.GH_TOKEN):null,
 queueDeadline:Math.min(deadline-30000,Date.now()+360000),prior:priorBy.get(lib.id)??[],previous:coverageBy.get(lib.id)??null,observedAt,borsHistory,readPage:async({page,sort,direction})=>{
 if(globalStop)throw Error(globalStop);if(Date.now()>=deadline)throw Error('Run time budget exhausted');
 const u='https://api.github.com/repos/'+lib.repo+'/pulls?state=closed&sort='+sort+'&direction='+direction+'&per_page=100&page='+page;
 let r=await fetch(u,{headers,signal:AbortSignal.timeout(20000)});
 if(r.status===403||r.status===429){if(r.headers.get('x-ratelimit-remaining')==='0'||r.status===429||r.headers.has('retry-after'))globalStop='GitHub rate limit';throw Error('HTTP '+r.status)}
 if(!r.ok)throw Error('HTTP '+r.status);return r.json()}});
 results[i]=result;console.log(lib.repo+': '+result.coverage.status+', '+result.records.length+' observed merges, '+result.coverage.pages+' pages');}}
 await Promise.all(Array.from({length:3},worker));
 const coverage=results.map(r=>r.coverage),records=results.flatMap(r=>r.records).sort((a,b)=>a.id.localeCompare(b.id));
 const {snapshot,summary,history}=snapshotArtifacts(registry,records,coverage,observedAt);
 await mkdir(out,{recursive:true});await writeFile(resolve(out,'receipts.json'),JSON.stringify(snapshot)+'\n');await writeFile(resolve(out,'leaderboard.json'),JSON.stringify(summary)+'\n');await writeFile(resolve(out,'history.json'),JSON.stringify(history)+'\n');
 console.log('Coverage '+coverage.filter(x=>x.status==='complete').length+'/'+coverage.length+' complete; '+records.length+' observed merged PRs.');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();

