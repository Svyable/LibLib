// SPDX-License-Identifier: 0BSD
// Public social signals are point-in-time counters, never a proof/merge score.
import {readFile,writeFile,readdir,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const scope='Point-in-time public GitHub REST counters. Repository stars are stargazers_count, forks are forks_count; accounts have followers and following, not a native star-count metric. Neither a count of distinct work nor proof of quality. Daily observations begin when measured; missing days and unavailable counters are null, not zero.';
const posId=x=>typeof x==='string'&&/^[1-9][0-9]*$/.test(x);
const slug=/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const login=/^[A-Za-z0-9-]{1,39}$/;
const dayPattern=/^\d{4}-\d{2}-\d{2}$/;
const iso=x=>typeof x==='string'&&Number.isFinite(Date.parse(x));
const utcDay=x=>new Date(x).toISOString().slice(0,10);
const count=x=>Number.isSafeInteger(x)&&x>=0;
const rowKey=r=>r.kind+':'+r.key;
const metricsFor=k=>k==='repo'?['stars','forks']:['followers','following'];
const base='https://api.github.com/';
export function chooseCohort(registry,leaderboard,limit=50){
 if(!Number.isSafeInteger(limit)||limit<1||limit>50)throw Error('Bad account limit');
 if(!Array.isArray(registry?.libraries)||!Array.isArray(leaderboard?.users)||!iso(leaderboard.observedAt)||!/^([a-f0-9]{64})$/.test(leaderboard.historyStamp||''))throw Error('Bad source snapshots');
 const repos=registry.libraries.map(l=>{
   if(typeof l.id!=='string'||!l.id||!slug.test(l.repo))throw Error('Bad tracked repo');
   return {kind:'repo',key:l.id,requested:l.repo,role:l.role==='fork'?'fork':'primary',expectedId:l.githubRepositoryId?String(l.githubRepositoryId):null};
 });
 const eligible=leaderboard.users.filter(a=>/^id:[1-9][0-9]*$/.test(a.actorKey)&&login.test(a.actor)&&count(a.primaryCount)&&a.primaryCount>0&&count(a.libraries));
 const pinned=eligible.find(a=>a.actorKey==='id:129682319');
 const unique=new Map();for(const a of eligible.sort((a,b)=>b.primaryCount-a.primaryCount||b.libraries-a.libraries||a.actorKey.localeCompare(b.actorKey))){if(!unique.has(a.actorKey))unique.set(a.actorKey,a)}
 const ranked=[...unique.values()].filter(a=>a.actorKey!==pinned?.actorKey).slice(0,limit-(pinned?1:0));
 if(pinned)ranked.push(pinned);
 const accounts=ranked.map(a=>({kind:'user',key:a.actorKey,requested:a.actor,role:'account',expectedId:a.actorKey.slice(3),buildEvidence:{primaryMerged:a.primaryCount,forkMerged:a.forkCount??null,distinctTrackedRepos:a.libraries}}));
 return [...repos,...accounts];
}
export function sourceFor(target){
 if(target.kind==='repo'&&slug.test(target.requested))return posId(target.expectedId)?base+'repositories/'+target.expectedId:base+'repos/'+target.requested;
 if(target.kind==='user'&&posId(target.expectedId))return base+'user/'+target.expectedId;
 throw Error('Bad API target');
}
export function interpret(target,raw,observedAt){
 const id=count(raw?.id)&&raw.id>0?String(raw.id):null;
 if(!id||target.expectedId&&target.expectedId!==id)throw Error('identity-mismatch');
 if(target.kind==='repo'){
  if(raw.private!==false||!slug.test(raw.full_name||'')||raw.full_name.toLowerCase()!==target.requested.toLowerCase())throw Error('repository-not-verified-public');
 }else if(raw.type!=='User'||!login.test(raw.login||''))throw Error('not-public-user-type');
 const metrics=target.kind==='repo'?{stars:raw.stargazers_count,forks:raw.forks_count}:{followers:raw.followers,following:raw.following};
 if(!Object.values(metrics).every(count))throw Error('missing-counter');
 return {...target,status:'observed',source:sourceFor(target),githubId:id,name:target.kind==='repo'?raw.full_name:raw.login,observedAt,metrics};
}
export function validateDay(snapshot){
 if(snapshot?.schemaVersion!==1||!dayPattern.test(snapshot.day||'')||!Number.isFinite(Date.parse(snapshot.day))||utcDay(snapshot.day)!==snapshot.day||!iso(snapshot.observedAt)||utcDay(snapshot.observedAt)!==snapshot.day||!Array.isArray(snapshot.rows)||!snapshot.source||!iso(snapshot.source.leaderboardObservedAt)||!/^[a-f0-9]{64}$/.test(snapshot.source.leaderboardHistoryStamp||'')||!/^[a-f0-9]{40}$/.test(snapshot.source.registryRevision||''))throw Error('Bad day metadata');
 const keys=new Set(),ids=new Set();
 for(const row of snapshot.rows){
  if(!['repo','user'].includes(row.kind)||typeof row.key!=='string'||!row.key||keys.has(rowKey(row)))throw Error('Duplicate or invalid day key');keys.add(rowKey(row));
  if(row.kind==='repo'&&(!slug.test(row.requested)||!['primary','fork'].includes(row.role)))throw Error('Bad repo');
  if(row.kind==='user'&&(!login.test(row.requested)||row.role!=='account'||row.key!=='id:'+row.expectedId||!posId(row.expectedId)))throw Error('Bad account');
  if(row.expectedId!==null&&!posId(row.expectedId))throw Error('Bad expected ID');
  if(row.status==='observed'){
   if(!posId(row.githubId)||row.expectedId&&row.expectedId!==row.githubId||ids.has(row.kind+':'+row.githubId)||!iso(row.observedAt)||utcDay(row.observedAt)!==snapshot.day||![sourceFor(row),base+(row.kind==='repo'?'repos/':'users/')+row.requested].includes(row.source))throw Error('Bad day identity/observation');
   ids.add(row.kind+':'+row.githubId);
   if(Object.keys(row.metrics||{}).sort().join(',')!==metricsFor(row.kind).sort().join(',')||!Object.values(row.metrics).every(count))throw Error('Bad counters');
  }else if(!['unavailable','not-sampled'].includes(row.status)||row.metrics!==undefined||typeof row.reason!=='string')throw Error('Missing observation must not have counters');
 }
 return snapshot;
}
export function combineDays(days){
 const ordered=[...days].map(validateDay).sort((a,b)=>a.day.localeCompare(b.day));
 if(new Set(ordered.map(d=>d.day)).size!==ordered.length)throw Error('Duplicate daily snapshot; no overwrite');
 const identities=new Map();
 for(const d of ordered)for(const r of d.rows)if(r.status==='observed'){
   const k=rowKey(r), prior=identities.get(k);
   if(prior&&prior!==r.githubId)throw Error('Stable cohort key changed GitHub identity');
   identities.set(k,r.githubId);
 }
 return {schemaVersion:1,scope,days:ordered};
}
export function appendDay(history,snapshot){
 const previous=combineDays(history.days);
 if(previous.days.some(d=>d.day===snapshot.day))throw Error('Day already observed');
 if(previous.days.at(-1)?.day>=snapshot.day)throw Error('Cannot backdate observations');
 return combineDays([...previous.days,snapshot]);
}
export function seriesFor(history,kind,githubId){
 if(!['repo','user'].includes(kind)||!posId(githubId))throw Error('Bad series key');
 const out=[];const days=combineDays(history.days).days;
 if(!days.length)return out;
 const byDay=new Map(days.map(x=>[x.day,x]));
 // Fill calendar gaps as null only; never infer current or historical zeroes.
 for(let t=Date.parse(days[0].day);t<=Date.parse(days.at(-1).day);t+=86400000){
  const day=utcDay(t),snapshot=byDay.get(day),r=snapshot?.rows.find(x=>x.kind===kind&&x.status==='observed'&&x.githubId===githubId);
  out.push({day,status:r?'observed':snapshot?'not-observed':'missing-day',values:r?r.metrics:Object.fromEntries(metricsFor(kind).map(k=>[k,null]))});
 }
 return out;
}
export async function collectDay({registry,leaderboard,registryRevision,prior,readTarget,maxRequests=120,now=()=>new Date().toISOString(),deadlineMs=120000}){
 const observedAt=now(),day=utcDay(observedAt),previous=combineDays(prior.days);
 if(previous.days.some(d=>d.day===day))return {history:previous,newDay:null};
 if(!iso(leaderboard?.observedAt)||Date.parse(leaderboard.observedAt)>Date.parse(observedAt)||Date.parse(observedAt)-Date.parse(leaderboard.observedAt)>48*3600*1000)throw Error('Leaderboard source is stale or future-dated; no daily row written');
 const cohort=chooseCohort(registry,leaderboard);
 const seenIds=new Map();for(const d of previous.days)for(const r of d.rows)if(r.status==='observed')seenIds.set(rowKey(r),r.githubId);
 for(const r of cohort){
  const priorId=seenIds.get(rowKey(r));if(priorId){if(r.expectedId&&r.expectedId!==priorId)throw Error('Configured identity conflicts with prior');r.expectedId=priorId;}
 }
 const rows=[];let next=0,stop=null;const deadline=Date.now()+deadlineMs;
 async function worker(){for(;;){
  const index=next++;if(index>=cohort.length)return;const target=cohort[index];
  if(index>=maxRequests||stop||Date.now()>=deadline){rows[index]={...target,status:'not-sampled',reason:stop||'daily request/time budget'};continue;}
  try{const response=await readTarget(sourceFor(target));const stamp=now();if(utcDay(stamp)!==day)throw Error('UTC day ended');
   rows[index]=interpret(target,response,stamp);
  }catch(e){const msg=String(e.message);if(msg==='rate-limit')stop='rate-limit';
   rows[index]={...target,status:'unavailable',reason:['rate-limit','identity-mismatch','not-public-user-type','repository-not-verified-public','missing-counter','UTC day ended'].includes(msg)||/^HTTP [0-9]{3}$/.test(msg)?msg:'request failed',source:sourceFor(target),observedAt:now()};
  }
 }}
 await Promise.all(Array.from({length:3},worker));
 const observedIds=new Set();
 for(let i=0;i<rows.length;i++){const r=rows[i];if(r.status!=='observed')continue;const k=r.kind+':'+r.githubId;if(observedIds.has(k)){rows[i]={...cohort[i],status:'unavailable',reason:'duplicate canonical GitHub ID',source:r.source,observedAt:r.observedAt};}else observedIds.add(k);}
 const newDay={schemaVersion:1,day,observedAt,source:{registryRevision,leaderboardObservedAt:leaderboard.observedAt,leaderboardHistoryStamp:leaderboard.historyStamp},cohortPolicy:'All tracked repos; up to 50 stable numeric actor IDs ranked by observed primary merged PRs, distinct tracked repo breadth as tie-break, include Svyable if observed. Explicit bot logins excluded; API verifies public User type.',rows};
 return {history:appendDay(previous,newDay),newDay};
}
async function loadDays(dayDir){
 const files=(await readdir(dayDir)).filter(f=>/^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
 if(files[0]!=='2026-12-29.json')throw Error('Initial checked day absent; never reset history');
 return combineDays(await Promise.all(files.map(async f=>{const bytes=await readFile(resolve(dayDir,f));if(f==='2026-12-29.json'&&createHash('sha256').update(bytes).digest('hex')!=='105a267d5a290c190bf7c6f45b21854efb4569c5c5a9b355fbe67549e34c4e74')throw Error('Initial checked day bytes changed');const d=JSON.parse(bytes.toString('utf8'));if(f!==d.day+'.json')throw Error('Snapshot filename/day mismatch');return d;})));
}
async function main(){
 if(process.argv[2]==='--assemble'){const [,dayDir,out]=process.argv.slice(2);if(!dayDir||!out)throw Error('Usage: --assemble day-directory output-directory');const history=await loadDays(dayDir);await mkdir(out,{recursive:true});await writeFile(resolve(out,'signals.json'),JSON.stringify(history)+'\n');return;}
 const [registryPath,leaderboardPath,revision,dayDir,out]=process.argv.slice(2);
 if(!out)throw Error('Usage: node scripts/social-observations.mjs registry.json leaderboard.json registry-commit previous-day-directory output-directory');
 const prior=await loadDays(dayDir);
 const registry=JSON.parse(await readFile(registryPath,'utf8')),leaderboard=JSON.parse(await readFile(leaderboardPath,'utf8'));
 const headers={Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'};
 if(process.env.GH_TOKEN)headers.Authorization='Bearer '+process.env.GH_TOKEN;
 const {history,newDay}=await collectDay({registry,leaderboard,registryRevision:revision,prior,readTarget:async url=>{
  const r=await fetch(url,{headers,redirect:'error',signal:AbortSignal.timeout(15000)});
  if(r.status===429||(r.status===403&&(r.headers.get('x-ratelimit-remaining')==='0'||r.headers.has('retry-after'))))throw Error('rate-limit');
  if(!r.ok)throw Error('HTTP '+r.status);return r.json();
 }});
 await mkdir(out,{recursive:true});
 await writeFile(resolve(out,'signals.json'),JSON.stringify(history)+'\n');
 if(newDay)await writeFile(resolve(out,newDay.day+'.json'),JSON.stringify(newDay,null,2)+'\n',{flag:'wx'});
 console.log(newDay?'New UTC day '+newDay.day+': '+newDay.rows.filter(r=>r.status==='observed').length+' observed, '+newDay.rows.filter(r=>r.status!=='observed').length+' unobserved':'UTC day already recorded; no requests');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
