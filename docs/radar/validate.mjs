// SPDX-License-Identifier: 0BSD
// Narrow publication validation; accepts the pinned seed and model's exact output only.
export const HASH=/^[a-f0-9]{40}$/;
const ID=/^[1-9][0-9]*$/;
const NAME=/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const types=new Set(['head-observed','publisher-manifest-change','manifest-revision','readme-revision','public-inventory-discovery']);
const iso=s=>typeof s==='string'&&Number.isFinite(Date.parse(s));
const clean=s=>typeof s==='string'&&s.length<=512&&!/[\r\n\0]/.test(s);
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const only=(x,keys)=>object(x)&&Object.keys(x).every(k=>keys.includes(k));
const checked=(ok,msg)=>{if(!ok)throw Error(msg)};
const id=x=>typeof x==='string'&&ID.test(x);
const repo=x=>only(x,['id','name','branch','fork','firstObserved','lastObserved'])&&id(x.id)&&NAME.test(x.name)&&clean(x.branch)&&x.branch.length>0&&
 (x.fork===undefined||typeof x.fork==='boolean')&&
 (x.firstObserved===undefined||iso(x.firstObserved))&&(x.lastObserved===undefined||iso(x.lastObserved));
const validKindRev=(k,r)=>k==='public-inventory-discovery'?r==='public':
 k==='publisher-manifest-change'?/^[a-f0-9]{40}\/[a-f0-9]{40}$/.test(r):HASH.test(r);
export function validEvent(e) {
 return only(e,['key','id','name','kind','revision','head','observedAt'])&&id(e.id)&&NAME.test(e.name)&&types.has(e.kind)&&
  validKindRev(e.kind,e.revision)&&e.key===[e.id,e.kind,e.revision].join(':')&&
  (e.head===null||HASH.test(e.head))&&iso(e.observedAt);
}
function validSeenKey(k) {
 const [i,t,r,...extra]=k.split(':');return !extra.length&&id(i)&&types.has(t)&&validKindRev(t,r);
}
const dateOrNull=x=>x===null||iso(x);
const noHash=x=>x===null||x===undefined||HASH.test(x);
const source=r=>only(r,['id','name','branch','fork','path','head','blob','catalogBlob','status','lastAttempt','lastChecked','lastHeadObserved','commitTime','error'])&&
 NAME.test(r.name??'')&&(r.id===undefined||id(r.id))&&(r.branch===undefined||clean(r.branch))&&(r.fork===undefined||typeof r.fork==='boolean')&&
 ['history.md','lake-manifest.json','README.md'].includes(r.path)&&noHash(r.head)&&noHash(r.blob)&&noHash(r.catalogBlob)&&
 ['observed','partial','stale'].includes(r.status)&&iso(r.lastAttempt)&&
 (r.lastChecked===undefined||dateOrNull(r.lastChecked))&&(r.lastHeadObserved===undefined||dateOrNull(r.lastHeadObserved))&&
 (r.commitTime===undefined||iso(r.commitTime))&&(r.error===null||clean(r.error))&&
 (r.status!=='observed'||(id(r.id)&&HASH.test(r.head)&&HASH.test(r.blob)&&iso(r.lastChecked)&&
   (r.name.toLowerCase()!=='openai/math'||HASH.test(r.catalogBlob))));
export function validateSnapshot(x) {
 checked(only(x,['schemaVersion','observedAt','scope','sources','inventory','events','seen','cache','poll'])&&x.schemaVersion===1&&iso(x.observedAt)&&x.scope==='Public discovery only; no proof or rank effect','Bad schema');
 if(x.poll!==undefined)checked(only(x.poll,['kind','attemptedAt','requests','blocked'])&&x.poll.kind==='github-rest'&&x.poll.attemptedAt===x.observedAt&&Number.isInteger(x.poll.requests)&&x.poll.requests>=0&&x.poll.requests<=35&&(x.poll.blocked===null||clean(x.poll.blocked)),'Bad poll receipt');
 checked(Array.isArray(x.sources)&&x.sources.length<=1024&&x.sources.every(source),'Bad source');
 const ids=x.sources.filter(r=>r.id).map(r=>r.id);
 checked(new Set(ids).size===ids.length,'Duplicate source IDs');
 const inv=x.inventory;
 checked(only(inv,['status','complete','baselineComplete','lastChecked','lastComplete','error','repositories'])&&
 ['observed','partial','not-observed'].includes(inv.status)&&typeof inv.complete==='boolean'&&typeof inv.baselineComplete==='boolean'&&
 dateOrNull(inv.lastChecked)&&dateOrNull(inv.lastComplete)&&(inv.error===undefined||inv.error===null||clean(inv.error))&&
 Array.isArray(inv.repositories)&&inv.repositories.length<=10000&&
 inv.repositories.every(r=>repo(r)&&r.name.toLowerCase().startsWith('svyable/')&&iso(r.firstObserved)&&iso(r.lastObserved)),'Bad inventory');
 checked(new Set(inv.repositories.map(r=>r.id)).size===inv.repositories.length,'Duplicate inventory IDs');
 checked(Array.isArray(x.events)&&x.events.length<=512&&x.events.every(validEvent)&&new Set(x.events.map(e=>e.key)).size===x.events.length,'Bad event');
 checked(object(x.seen)&&Object.entries(x.seen).every(([k,v])=>validSeenKey(k)&&iso(v)&&Date.parse(v)<=Date.parse(x.observedAt)),'Bad revision keys');
 checked(x.events.every(e=>x.seen[e.key]===e.observedAt),'Events not bound to seen ledger');
 checked(object(x.cache)&&Object.keys(x.cache).length<=4096,'Bad cache');
 for(const [path,c] of Object.entries(x.cache)){
  checked(only(c,['etag','value','next'])&&(c.etag===null||clean(c.etag))&&typeof c.next==='boolean','Bad cached response');
  if(path.startsWith('/users/Svyable/repos?'))checked(/^\/users\/Svyable\/repos\?type=owner&sort=updated&direction=desc&per_page=100&page=[123]$/.test(path)&&Array.isArray(c.value)&&c.value.length<=100&&c.value.every(r=>repo(r)&&r.name.toLowerCase().startsWith('svyable/')),'Bad cached owner page');
  else if(/^\/repos\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(path))checked(c.value===null||repo(c.value),'Bad cached public metadata');
  else if(/^\/repos\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/git\/ref\/heads\/[A-Za-z0-9_.%\/-]+$/.test(path))checked(HASH.test(c.value),'Bad cached head');
  else if(/^\/repos\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/contents\/(?:history\.md|CONTENTS\.md|lake-manifest\.json|README\.md)\?ref=[a-f0-9]{40}$/.test(path))checked(HASH.test(c.value),'Bad cached blob');
  else throw Error('Unexpected cache endpoint');
 }
 return x;
}
export function publicationDecision(previous,next) {
 validateSnapshot(previous);validateSnapshot(next);
 checked(Date.parse(next.observedAt)>Date.parse(previous.observedAt),'Non-increasing observation time');
 for(const [key,val] of Object.entries(previous.seen))checked(next.seen[key]===val,'Revision history changed');
 const events=next.events.filter(e=>!(e.key in previous.seen));
 const keys=Object.keys(next.seen).filter(k=>!(k in previous.seen));
 checked(events.length===keys.length&&events.every(e=>e.observedAt===next.observedAt),'New receipt missing or not bound to this observation');
 const core=s=>JSON.stringify({
   sources:s.sources.map(({id,name,branch,path,head,blob,catalogBlob,status,error})=>({id,name,branch,path,head,blob,catalogBlob,status,error})).sort((a,b)=>a.name.localeCompare(b.name)),
   inventory:{status:s.inventory.status,complete:s.inventory.complete,baselineComplete:s.inventory.baselineComplete,error:s.inventory.error??null,
     repositories:s.inventory.repositories.map(({id,name,branch,fork})=>({id,name,branch,fork})).sort((a,b)=>a.id.localeCompare(b.id))}
 });
 const reason=events.length||core(previous)!==core(next)?'changed':
   Date.parse(next.observedAt)-Date.parse(previous.observedAt)>=30*60000?'heartbeat':'unchanged';
 return {publish:reason!=='unchanged',reason,events};
}
