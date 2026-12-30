// SPDX-License-Identifier: 0BSD
// Bounded public GitHub activity observation adapter. No activity points.
import {createHash} from "node:crypto";
import {readFile,writeFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
const api="https://api.github.com/";
const slugRx=/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const uid=x=>Number.isSafeInteger(x)&&x>0;
const date=x=>typeof x==="string"&&Number.isFinite(Date.parse(x));
const sha=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
const hash=x=>createHash("sha256").update(x).digest("hex");
const must=(p,m)=>{if(!p)throw Error(m)};
const same=(x,y)=>x.toLowerCase()===y.toLowerCase();
const cmp=(a,b)=>a<b?-1:a>b?1:0;
function actor(u){
 if(!u||!uid(u.id))return null;
 if(typeof u.login!=="string"||!u.login)return null;
 return {id:u.id,login:u.login,type:["User","Bot","Organization"].includes(u.type)?u.type:"unknown"};
}
function safeURL(s){try{const u=new URL(s);return u.protocol==="https:"&&["github.com","api.github.com"].includes(u.hostname)&&!u.username&&!u.password&&!u.port}catch{return false}}
function relNumber(s,repo,type){
 const m=String(s).match(/^https:\/\/api\.github\.com\/repos\/([\w.-]+\/[\w.-]+)\/(issues|pulls)\/([1-9]\d*)$/);
 if(!m||!same(m[1],repo)||m[2]!==type||!uid(Number(m[3])))throw Error("Work reference mismatch");
 return Number(m[3]);
}
function normalizedWork(r,repo){
 must(uid(r?.id)&&uid(r.number)&&["open","closed"].includes(r.state)&&date(r.created_at)&&date(r.updated_at),"Malformed work metadata");
 const isPR=!!r.pull_request,kind=isPR?"pr":"issue",url="https://github.com/"+repo.slug+(isPR?"/pull/":"/issues/")+r.number;
 must(typeof r.html_url==="string"&&same(r.html_url,url),"Work URL mismatch");
 const mergedAt=isPR&&date(r.pull_request.merged_at)?r.pull_request.merged_at:null;
 const mergeState=!isPR?"not-applicable":mergedAt?"merged":Object.hasOwn(r.pull_request,"merged_at")?"not-observed":"unknown";
 return {key:"gh:"+repo.id+":work:"+r.id,objectId:r.id,number:r.number,kind,url,author:actor(r.user),createdAt:r.created_at,updatedAt:r.updated_at,state:r.state,mergedAt,mergeState,closedAt:date(r.closed_at)?r.closed_at:null};
}
function event(repo,w,sourceClass,id,kind,who,at,url,extra={}){
 must(uid(id)&&safeURL(url)&& (at===null||date(at)),"Malformed event");
 return {key:"gh:"+repo.id+":"+sourceClass+":"+id,sourceClass,sourceId:id,kind,workKey:w.key,workNumber:w.number,workKind:w.kind,actor:who,at,url,...extra};
}
function opening(repo,w){return event(repo,w,"opening",w.objectId,w.kind+"-opened",w.author,w.createdAt,w.url)}
function lifecycle(repo,w,r){
 if(!["closed","reopened","merged"].includes(r?.event))return null;
 if(r.event==="merged"&&w.kind!=="pr")throw Error("Merge event on a non-PR");
 const url=api+"repos/"+repo.slug+"/issues/events/"+r.id;
 must(typeof r.url==="string"&&same(r.url,url),"Lifecycle event URL mismatch");
 return event(repo,w,"lifecycle",r.id,w.kind+"-"+r.event,actor(r.actor),date(r.created_at)?r.created_at:null,r.url,{mergeCommit:r.event==="merged"&&sha(r.commit_id)?r.commit_id:null});
}
function comment(repo,w,r,inline=false){
 const cls=inline?"inline-comment":"conversation-comment",expected=inline?"#discussion_r"+r.id:"#issuecomment-"+r.id;
 must(typeof r.html_url==="string"&&r.html_url.toLowerCase()===(w.url+expected).toLowerCase(),"Comment URL mismatch");
 return event(repo,w,cls,r.id,inline?"pr-inline-comment":w.kind+"-comment",actor(r.user),date(r.created_at)?r.created_at:null,r.html_url,{
   updatedAt:date(r.updated_at)?r.updated_at:null,bodySha256:typeof r.body==="string"?hash(r.body):null,assessment:"unclassified",reviewCommit:inline&&sha(r.commit_id)?r.commit_id:null
 });
}
function review(repo,w,r){
 must(w.kind==="pr"&&typeof r.html_url==="string"&&r.html_url.toLowerCase()===(w.url+"#pullrequestreview-"+r.id).toLowerCase(),"Review URL mismatch");
 return event(repo,w,"review",r.id,"pr-review",actor(r.user),date(r.submitted_at)?r.submitted_at:null,r.html_url,{
   reviewState:typeof r.state==="string"?r.state:"unknown",reviewCommit:sha(r.commit_id)?r.commit_id:null,bodySha256:typeof r.body==="string"?hash(r.body):null,assessment:"unclassified"
 });
}
function version(row,at){return {fingerprint:hash(JSON.stringify(row)),firstObservedAt:at,row}}
function addVersion(target,row,at,seen){
 const v=version(row,at);
 if(!target.some(x=>x.row.key===row.key&&x.fingerprint===v.fingerprint))target.push(v);
 seen.set(row.key+":"+v.fingerprint,{key:row.key,fingerprint:v.fingerprint});
}
function empty(repo,initialSince){return {schemaVersion:1,repository:repo,initialSince,watermark:null,runs:[],workVersions:[],eventVersions:[]}}
function validatePrevious(d){
 must(d?.schemaVersion===1&&uid(d.repository?.id)&&slugRx.test(d.repository.slug)&&date(d.initialSince)&&(d.watermark===null||date(d.watermark))&&Array.isArray(d.runs)&&Array.isArray(d.workVersions)&&Array.isArray(d.eventVersions),"Invalid prior checkpoint");
 for(const versions of [d.workVersions,d.eventVersions]){
  const seen=new Set();
  for(const v of versions){
   must(date(v.firstObservedAt)&&typeof v.row?.key==="string"&&v.row.key.startsWith("gh:"+d.repository.id+":")&&v.fingerprint===hash(JSON.stringify(v.row)),"Checkpoint version digest mismatch");
   const k=v.row.key+":"+v.fingerprint;must(!seen.has(k),"Duplicate checkpoint version");seen.add(k);
  }
 }
 const runTimes=new Set();let expectedWatermark=null,lastTime=null;
 for(const run of d.runs){
  must(date(run.at)&&!runTimes.has(run.at)&&(!lastTime||Date.parse(run.at)>Date.parse(lastTime))&&typeof run.complete==="boolean"&&Array.isArray(run.errors)&&Array.isArray(run.seenWork)&&Array.isArray(run.seenEvent),"Invalid immutable run observation");runTimes.add(run.at);lastTime=run.at;
  if(run.complete){must(run.errors.length===0&&run.selectedWorks===run.discoveredWorks,"Invalid complete-run receipt");expectedWatermark=run.at;}
  for(const [seen,versions] of [[run.seenWork,d.workVersions],[run.seenEvent,d.eventVersions]]){
   const keys=new Set();const available=new Set(versions.map(v=>v.row.key+":"+v.fingerprint));
   for(const v of seen){const k=v.key+":"+v.fingerprint;must(available.has(k)&&!keys.has(k),"Unknown or duplicate run version");keys.add(k)}
  }
 }
 must(d.watermark===expectedWatermark,"Watermark is not the last complete run");
 return d;
}
function previousActors(versions){
 const ids=new Set(versions.map(v=>v.row.actor?.id??null).filter(x=>x!==null));
 return ids;
}
function finishVersions(d){
 // Stable source-local key order, then observation and digest. Prior version
 // contents stay byte-identical; only the ordering is deterministic.
 const order=(a,b)=>cmp(a.row.key,b.row.key)||cmp(a.firstObservedAt,b.firstObservedAt)||cmp(a.fingerprint,b.fingerprint);
 d.workVersions.sort(order);d.eventVersions.sort(order);
 return d;
}

/** Read public sources with explicit coverage. A bounded or failed scan never
 * advances the completeness watermark, but successfully observed rows survive.
 */
export async function collectActivity({repoSlug,prior=null,initialSince,at=new Date().toISOString(),
 overlapMs=86400000,limits={},fetchImpl=fetch,token=process.env.GH_TOKEN}={}){
 must(typeof repoSlug==="string"&&slugRx.test(repoSlug)&&date(at)&&Number.isSafeInteger(overlapMs)&&overlapMs>=0,"Invalid collection settings");
 const cap={maxRequests:30,maxWorks:5,maxPages:2,pageSize:25,...limits};
 must(Object.values(cap).every(uid)&&cap.pageSize<=100&&cap.maxPages<=25&&cap.maxRequests<=180&&cap.maxWorks<=100,"Invalid bounded budget");
 if(prior){validatePrevious(prior);must(same(prior.repository.slug,repoSlug),"Different repository checkpoint");must(!prior.runs.length||Date.parse(at)>Date.parse(prior.runs.at(-1).at),"Observation run time must advance");initialSince=prior.initialSince}
 must(date(initialSince)&&Date.parse(initialSince)<=Date.parse(at),"Explicit initial observation horizon required");
 const since=prior?.watermark?new Date(Math.max(Date.parse(initialSince),Date.parse(prior.watermark)-overlapMs)).toISOString():new Date(initialSince).toISOString();
 const errors=[],receipts=[],seenWork=new Map(),seenEvent=new Map();
 let requests=0,stopped=false;
 function partial(scope,message){errors.push({scope,message})}
 const headers={Accept:"application/vnd.github+json","User-Agent":"LibLib-bounded-public-events","X-GitHub-Api-Version":"2026-03-10"};
 if(token)headers.Authorization="Bearer "+token;
 async function get(path){
  if(stopped||requests>=cap.maxRequests)throw Error("Request budget / provider limit");
  must(path.startsWith("repos/")&&!path.includes(".."),"Unexpected API path");
  requests++;
  const response=await fetchImpl(api+path,{headers,redirect:"error",signal:AbortSignal.timeout(15000)});
  if(response.status===401||response.status===429||response.headers.get("x-ratelimit-remaining")==="0"||response.status===403&&response.headers.has("retry-after"))stopped=true;
  if(!response.ok)throw Error("HTTP "+response.status);
  const raw=await response.text(),body=JSON.parse(raw);
  receipts.push({path,sha256:hash(raw),items:Array.isArray(body)?body.length:null});
  return {body,link:response.headers.get("link")||""};
 }
 async function pages(path,params,scope){
  const rows=[],query=new URLSearchParams(params);
  query.set("per_page",String(cap.pageSize));
  for(let page=1;page<=cap.maxPages;page++){
   query.set("page",String(page));const route=path+"?"+query.toString();
   try{
    const {body,link}=await get(route);
    must(Array.isArray(body),"Expected array");
    rows.push(...body);
    if(!/rel="next"/.test(link))return rows;
    if(page===cap.maxPages)partial(scope,"Page cap reached");
   }catch(error){partial(scope,error.message);return rows}
  }
  return rows;
 }
 let repo;
 try{
  const {body:r}=await get("repos/"+repoSlug);
  must(uid(r?.id)&&typeof r.full_name==="string"&&same(r.full_name,repoSlug)&&r.private===false,"Repository identity unavailable");
  repo={id:r.id,slug:r.full_name};
  if(prior)must(prior.repository.id===repo.id,"Repository numeric identity changed");
 }catch(error){
  if(!prior)throw error;
  partial("repository",error.message);
  const d=structuredClone(prior);d.runs.push({at,since,complete:false,requestCount:requests,selectedWorks:0,discoveredWorks:0,errors,receipts,seenWork:[],seenEvent:[]});
  return d;
 }
 const d=prior?structuredClone(prior):empty(repo,initialSince);
 const prefix="repos/"+repo.slug;
 const params={state:"all",sort:"updated",direction:"desc",since};
 const issueRows=await pages(prefix+"/issues",params,"changed-works");
 const discussions=await pages(prefix+"/issues/comments",{sort:"updated",direction:"desc",since},"conversation-comments");
 const inline=await pages(prefix+"/pulls/comments",{sort:"updated",direction:"desc",since},"inline-comments");
 const candidates=new Map(),metadata=new Map();
 function discover(n,stamp){must(uid(n)&&date(stamp),"Malformed discovery timestamp");const old=candidates.get(n);if(!old||Date.parse(stamp)>Date.parse(old))candidates.set(n,stamp)}
 for(const r of issueRows){try{const w=normalizedWork(r,repo);discover(w.number,w.updatedAt);metadata.set(w.number,w)}catch(e){partial("changed-work-row",e.message)}}
 for(const [rows,type,field] of [[discussions,"issues","issue_url"],[inline,"pulls","pull_request_url"]]){
  for(const r of rows){try{discover(relNumber(r[field],repo.slug,type),r.updated_at)}catch(e){partial(type+"-comment-row",e.message)}}
 }
 const ordered=[...candidates].sort((a,b)=>Date.parse(b[1])-Date.parse(a[1])||b[0]-a[0]);
 if(ordered.length>cap.maxWorks)partial("work-cap","Discovered "+ordered.length+" works; cap "+cap.maxWorks);
 let inspected=0;
 for(const [number] of ordered.slice(0,cap.maxWorks)){
  if(stopped||requests>=cap.maxRequests){partial("work-budget","Uninspected selected works remain");break}
  let w=metadata.get(number);
  if(!w){try{const {body}=await get(prefix+"/issues/"+number);w=normalizedWork(body,repo);must(w.number===number,"Work number mismatch")}catch(e){partial("work:"+number,e.message);continue}}
  addVersion(d.workVersions,w,at,seenWork);addVersion(d.eventVersions,opening(repo,w),at,seenEvent);inspected++;
  function observeRow(input,fn,scope){
   try{const e=fn(input);if(e)addVersion(d.eventVersions,e,at,seenEvent)}catch(error){partial(scope,error.message)}
  }
  for(const r of await pages(prefix+"/issues/"+number+"/events",{},"lifecycle:"+number))observeRow(r,x=>lifecycle(repo,w,x),"lifecycle-row:"+number);
  for(const r of await pages(prefix+"/issues/"+number+"/comments",{},"comments:"+number))observeRow(r,x=>comment(repo,w,x),"comment-row:"+number);
  if(w.kind==="pr"){
   for(const r of await pages(prefix+"/pulls/"+number+"/comments",{},"inline:"+number))observeRow(r,x=>comment(repo,w,x,true),"inline-row:"+number);
   for(const r of await pages(prefix+"/pulls/"+number+"/reviews",{},"reviews:"+number))observeRow(r,x=>review(repo,w,x),"review-row:"+number);
  }
  // Overlap the repo-wide discovery feeds with the per-work receipt stream.
  // Duplicates share the same canonical source event key and digest.
  for(const r of discussions){try{if(relNumber(r.issue_url,repo.slug,"issues")===number)observeRow(r,x=>comment(repo,w,x),"conversation-discovery-row:"+number)}catch{/* malformed rows already recorded above */}}
  for(const r of inline){try{if(relNumber(r.pull_request_url,repo.slug,"pulls")===number)observeRow(r,x=>comment(repo,w,x,true),"inline-discovery-row:"+number)}catch{/* malformed rows already recorded above */}}
 }
 if(stopped)partial("provider","Rate/authentication limit reached");
 const complete=errors.length===0&&inspected===ordered.length;
 // Do not jump past uninspected pages or failures. This is only a source
 // observation cursor; GitHub pagination is not an atomic database snapshot.
 if(complete&&(!d.watermark||Date.parse(at)>Date.parse(d.watermark)))d.watermark=at;
 d.runs.push({at,since,complete,requestCount:requests,selectedWorks:inspected,discoveredWorks:ordered.length,errors,receipts,seenWork:[...seenWork.values()],seenEvent:[...seenEvent.values()]});
 return finishVersions(d);
}

/** Version history remains intact; project one canonical event without
 * granting a point. Conflicting observed numeric actors or ambiguous latest
 * versions remain unknown instead of picking a convenient account.
 */
export function projectActivity(d){
 validatePrevious(d);
 const group=xs=>{const m=new Map();for(const v of xs){if(!m.has(v.row.key))m.set(v.row.key,[]);m.get(v.row.key).push(v)}return m};
 const works=group(d.workVersions),events=group(d.eventVersions);
 const times=new Map();
 for(const run of d.runs)for(const seen of [...run.seenWork,...run.seenEvent]){
  const k=seen.key+":"+seen.fingerprint,old=times.get(k);if(!old||Date.parse(run.at)>Date.parse(old))times.set(k,run.at);
 }
 function latest(vs){
  const observed=v=>times.get(v.row.key+":"+v.fingerprint)??v.firstObservedAt;
  const at=vs.reduce((a,v)=>Date.parse(observed(v))>Date.parse(a)?observed(v):a,observed(vs[0]));
  const cut=vs.filter(v=>observed(v)===at);
  return {version:cut.length===1?cut[0]:null,ambiguous:cut.length!==1};
 }
 const rows=[];
 for(const [key,vs] of events){
  const l=latest(vs),ids=previousActors(vs),row=l.version?.row;
  if(!row){const kinds=[...new Set(vs.map(v=>v.row.kind))];rows.push({eventKey:key,kind:kinds.length===1?kinds[0]:null,status:"conflict",eventActor:null,workAuthor:null,graphReady:false,versions:vs.length});continue}
  const w=works.get(row.workKey),wl=w?latest(w):{version:null,ambiguous:true};
  const authors=new Set((w??[]).map(v=>v.row.author?.id??null).filter(x=>x!==null));
  const stableWork=vs.every(v=>v.row.workKey===row.workKey&&v.row.kind===row.kind)&&new Set(vs.map(v=>v.row.at).filter(x=>x!==null)).size<=1;
  const conflict=ids.size>1||authors.size>1||!stableWork||wl.ambiguous;
  const eventActor=conflict?null:row.actor,workAuthor=conflict?null:wl.version?.row.author??null;
  rows.push({eventKey:key,kind:row.kind,work:row.workKey,workNumber:row.workNumber,eventActor,workAuthor,
    at:row.at,source:row.url,sourceVersion:l.version.fingerprint,bodySha256:row.bodySha256??null,reviewState:row.reviewState??null,reviewCommit:row.reviewCommit??null,mergeCommit:row.mergeCommit??null,
    assessment:row.assessment??null,status:conflict?"conflict":eventActor&&workAuthor?"observed":"unknown-actor",
    graphReady:!conflict&&eventActor!==null&&workAuthor!==null,versions:vs.length});
 }
 rows.sort((a,b)=>cmp(a.eventKey,b.eventKey));
 return {repository:d.repository,watermark:d.watermark,latestRun:d.runs.at(-1)??null,events:rows,
   // These are distinct source event IDs, never contribution scores.
   counts:Object.fromEntries([...new Set(rows.map(r=>r.kind).filter(Boolean))].sort().map(k=>[k,rows.filter(r=>r.kind===k).length]))};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [repoSlug,initialSince,out,priorPath]=process.argv.slice(2);
 if(!out)throw Error("Usage: node scripts/contribution-events.mjs owner/repo since output.json [previous.json]");
 const prior=priorPath?JSON.parse(await readFile(priorPath,"utf8")):null;
 const data=await collectActivity({repoSlug,initialSince,prior});
 // Write a new snapshot path; never overwrite an observation archive.
 await writeFile(out,JSON.stringify(data,null,2)+"\n",{flag:"wx"});
 console.log(JSON.stringify({repository:data.repository,watermark:data.watermark,latestRun:data.runs.at(-1),counts:projectActivity(data).counts}));
}
