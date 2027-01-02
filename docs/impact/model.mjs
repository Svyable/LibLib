// SPDX-License-Identifier: 0BSD
export const subject=129682319;
const sha=/^[a-f0-9]{40}$/, repo=/^[\w.-]+\/[\w.-]+$/, day=86400000;
const utc=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(x)&&Number.isFinite(Date.parse(x));
const date=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\d$/.test(x)&&Number.isFinite(Date.parse(x));
const account=x=>x&&Number.isSafeInteger(x.id)&&x.id>0&&typeof x.login==='string'&&/^[\w-]+(?:\[bot\])?$/.test(x.login);
const pr=(r,n)=>'https://github.com/'+r+'/pull/'+n;
const positive=n=>Number.isSafeInteger(n)&&n>0;
const fail=s=>{throw Error(s)};
export function validate(d){
  if(d?.schema!==1||d.subject?.id!==subject||!account(d.subject)||!utc(d.observedAt)||!Array.isArray(d.cases)||typeof d.scope!=='string')fail('Invalid impact snapshot');
  const ids=new Set(), reviews=new Set();
  for(const c of d.cases){
    const r=c.review,a=c.adoption,k=c.ack;
    if(!repo.test(c.repo)||!positive(c.from)||!positive(c.to)||c.id!==c.repo.toLowerCase()+'#'+c.to||ids.has(c.id)||!account(c.actor)||c.actor.id===subject||!account(c.commitActor)||!account(r?.actor)||r.actor.id!==subject||!positive(r.id)||reviews.has(r.id)||!sha.test(r.head)||!utc(r.at)||r.url!==pr(c.repo,c.from)+'#pullrequestreview-'+r.id)fail('Invalid or duplicated review/adoption');
    if(!k||!utc(k.at)||k.at<r.at||k.at>d.observedAt||!['PR-body-observed','author-comment'].includes(k.basis)||!(k.basis==='PR-body-observed'?k.url===pr(c.repo,c.to):k.url.startsWith(pr(c.repo,c.to)+'#issuecomment-')&&/^\d+$/.test(k.url.split('#issuecomment-')[1])))fail('Invalid acknowledgment');
    if(!a||!sha.test(a.head)||!sha.test(a.blob)||!utc(a.at)||a.at<r.at||a.at>d.observedAt||a.basis!=='commit-committer-time'||!utc(a.openedAt)||a.openedAt>d.observedAt||a.url!==pr(c.repo,c.to)||typeof a.source!=='string'||!a.source.startsWith('https://github.com/'+c.repo+'/blob/'+a.head+'/')||!a.symbol||!c.description)fail('Missing pinned source');
    if(!c.ci||!['success','action_required','failure','pending','unknown'].includes(c.ci.status)||!c.ci.url.startsWith('https://github.com/'+c.repo+'/actions/runs/')||!/^\d+$/.test(c.ci.url.split('/runs/')[1]))fail('Invalid CI receipt');
    if(!['open','closed-unmerged','merged'].includes(c.state)||(c.state==='merged')!==!!c.merge)fail('Invalid consumer state');
    if(c.merge&&(!sha.test(c.merge.sha)||!utc(c.merge.at)||c.merge.at<a.at||c.merge.at>d.observedAt||c.merge.url!=='https://github.com/'+c.repo+'/commit/'+c.merge.sha))fail('Invalid merge');
    ids.add(c.id);reviews.add(r.id);
  }return d;
}
export function reviewEvents(d,reviewSnapshot){
  validate(d);
  const out=new Map(),put=(id,r,at,url)=>{
    if(!positive(id)||!repo.test(r)||!utc(at)||!url.startsWith('https://github.com/'+r+'/pull/')||!url.endsWith('#pullrequestreview-'+id))fail('Invalid review event');
    const value={id:'review:'+id,repo:r,at:at.slice(0,10),atUTC:at,url,kind:'reviews'};
    const old=out.get(id);if(old&&(old.repo!==r||old.atUTC!==value.atUTC||old.url!==url))fail('Conflicting review event');
    out.set(id,value);
  };
  if(reviewSnapshot){
    if(reviewSnapshot.version!==1||reviewSnapshot.reviewer?.id!==subject||!utc(reviewSnapshot.observedAt)||!Array.isArray(reviewSnapshot.pulls))fail('Invalid review sample');
    for(const p of reviewSnapshot.pulls){
      if(!account(p.author)||p.author.id===subject||!positive(p.number)||p.url!==pr(p.repo,p.number))fail('Invalid review target');
      for(const r of p.events)put(r.id,p.repo,r.at,r.source);
    }
  }
  for(const c of d.cases)put(c.review.id,c.repo,c.review.at,c.review.url);
  return [...out.values()];
}
export function mergeEvents(p){
  if(p?.id!==subject||!Array.isArray(p.merges))fail('Profile unavailable or mismatched');
  const out=new Map();
  for(const [t,r,n,fork] of p.merges){
    if(!date(t)||!repo.test(r)||!positive(n)||!(fork===0||fork===1||typeof fork==='boolean'))fail('Invalid merge record');
    const id=r.toLowerCase()+'#'+n,value={id,repo:r,kind:fork?'fork':'primary',at:t,url:pr(r,n)};
    if(out.has(id)&&JSON.stringify(out.get(id))!==JSON.stringify(value))fail('Conflicting merge record');
    out.set(id,value);
  }return [...out.values()];
}
export function adoptionEvents(d){
  return validate(d).cases.flatMap(c=>[{id:c.id,repo:c.repo,at:c.adoption.at.slice(0,10),kind:'adoptions',url:c.adoption.source},...(c.merge?[{id:c.id,repo:c.repo,at:c.merge.at.slice(0,10),kind:'landings',url:c.merge.url}]:[])]);
}
export function buckets(events,{repo:filter='',days=30,weekly=false,cumulative=false,end}){
  if(!date(end)||![7,30,90,0].includes(days))fail('Invalid period');
  const list=events.filter(x=>(!filter||x.repo===filter)&&x.at<=end);
  const start=days?new Date(Date.parse(end)-(days-1)*day).toISOString().slice(0,10):list.reduce((s,x)=>x.at<s?x.at:s,end);
  const step=weekly?7:1,span=Math.floor((Date.parse(end)-Date.parse(start))/day)+1;
  // Long all-time ranges automatically use weekly buckets; hard bound for corrupt dates.
  if(span>20000)fail('Date range exceeds bounded chart');
  const actualStep=days===0&&span>120?7:step;
  const kinds=['primary','fork','reviews','adoptions','landings'],rows=[];
  let totals=Object.fromEntries(kinds.map(k=>[k,0]));
  for(let i=0;i<span;i+=actualStep){
    const a=new Date(Date.parse(start)+i*day).toISOString().slice(0,10),b=new Date(Date.parse(start)+Math.min(i+actualStep-1,span-1)*day).toISOString().slice(0,10);
    const c=Object.fromEntries(kinds.map(k=>[k,0]));
    for(const e of list)if(e.at>=a&&e.at<=b&&Object.hasOwn(c,e.kind))c[e.kind]++;
    for(const k of kinds)totals[k]+=c[k];rows.push({start:a,end:b,counts:cumulative?{...totals}:c});
  }return {rows,totals,start,end,step:actualStep};
}
export function reuseSummary(d,filter=''){
  if(d?.schemaVersion!==1||!utc(d.observedAt)||!Array.isArray(d.groups))fail('Reuse unavailable');
  const clients=new Set(),uses=new Set();
  for(const g of d.groups){
    const c=g.client;if(!c?.actor||!repo.test(c.repository)||!positive(c.number)||!sha.test(c.head)||!Array.isArray(g.edges))fail('Invalid reuse group');
    if(String(c.actor.id)===String(subject)||filter&&filter!==c.repository)continue;
    for(const e of g.edges)if(String(e.provider?.actor?.id)===String(subject)){
      if(!e.declaration||!sha.test(e.use?.revision)||!e.use?.path)fail('Invalid reuse edge');
      const id=c.repository.toLowerCase()+'#'+c.number;clients.add(id);
      uses.add(id+':'+e.declaration+':'+e.use.path+':'+e.clientSite);
    }
  }return {clients:clients.size,uses:uses.size,at:d.observedAt};
}
export function integrationSummary(d,filter=''){
  if(d?.schema!==1||d.owner!==subject||!Array.isArray(d.records))fail('Integration unavailable');
  const ids=new Set(),declarations=new Set(),manualIds=new Set(),manualDeclarations=new Set();
  for(const r of d.records){
    if(r.status!=='verified'||r.author?.id!==subject||r.integrator?.id===subject||filter&&r.repo!==filter)continue;
    const manual=r.method==='manual-commit';
    if(!repo.test(r.repo)||!positive(r.number)||r.method!==undefined&&!manual||!Array.isArray(r.modules)||!r.modules.length||
       (manual?(!sha.test(r.landed)||!utc(r.ack?.at)||!positive(r.ack?.id)||'merge' in r||'mergedAt' in r):(!sha.test(r.merge)||!utc(r.mergedAt))))fail('Invalid integration');
    const key=r.repo.toLowerCase()+'#'+r.number;
    const records=manual?manualIds:ids,headers=manual?manualDeclarations:declarations;
    if((manual?ids:manualIds).has(key))fail('Conflicting integration method');
    records.add(key);
    for(const m of r.modules)for(const [name] of m.declarations)headers.add(key+':'+name);
  }return {landings:ids.size,declarations:declarations.size,manualLandings:manualIds.size,manualDeclarations:manualDeclarations.size};
}
