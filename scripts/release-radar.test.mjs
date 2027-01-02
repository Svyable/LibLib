import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState,pollRadar,isStale,watch} from '../docs/radar/model.mjs';
const now='2027-01-02T00:00:00Z', later='2027-01-02T00:15:00Z', last='2027-01-02T00:30:00Z';
const A='a'.repeat(40),B='b'.repeat(40),C='c'.repeat(40);
const meta=(name,id,priv=false,fork=false)=>({id,full_name:name,default_branch:'main',private:priv,visibility:priv?'private':'public',fork});
function fixture({head=A,blob=B,owner=[],error=null,partial=false,pathError=false}={}) {
  const calls=[];
  const read=async (endpoint,project)=>{
    calls.push(endpoint);
    if(endpoint.startsWith('/users/')) return error?{ok:false,error}:{ok:true,value:project(owner),next:partial};
    if(error) return {ok:false,error};
    if(endpoint.includes('/git/ref/'))return {ok:true,value:project({object:{type:'commit',sha:head}})};
    if(endpoint.includes('/contents/'))return pathError?{ok:false,error:'http-404'}:{ok:true,value:project({type:'file',sha:blob})};
    const name=endpoint.slice('/repos/'.length);
    return {ok:true,value:project(meta(name,watch.findIndex(x=>x[0]===name)+1,false,true))};
  };
  return {read,calls};
}
test('first successful scan is baseline; unchanged public forks are not new work',async()=>{
  const f=fixture({owner:[meta('Svyable/old',99),meta('Svyable/private-example',100,true)]});
  const a=await pollRadar(initialState(now),f.read,now);
  assert.equal(a.inventory.complete,true);assert.equal(a.inventory.repositories.length,1);
  assert.equal(a.events.filter(e=>e.kind==='public-inventory-discovery').length,0);
  const g=fixture({owner:[meta('Svyable/old',99)]});
  const b=await pollRadar(a,g.read,later);
  assert.equal(b.events.length,a.events.length);assert.ok(!g.calls.some(x=>x.includes('/contents/')));
  assert.ok(b.sources.every(r=>r.status==='observed'&&r.lastChecked===later));
});
test('head and history changes are independent, deduplicated across returns',async()=>{
  const f=fixture(),a=await pollRadar(initialState(now),f.read,now);
  const b=await pollRadar(a,fixture({head:C,blob:B}).read,later);
  assert.equal(b.events.length,a.events.length+watch.length);
  const c=await pollRadar(b,fixture({head:A,blob:B}).read,last);
  assert.equal(c.events.length,b.events.length);
  const d=await pollRadar(b,fixture({head:A,blob:C}).read,last);
  assert.equal(d.events.length,b.events.length+watch.length);
  assert.ok(d.events.some(e=>e.name==='openai/math'&&e.kind==='publisher-manifest-change'&&e.revision===C+'/'+C));
});
test('new public research repo gets a discovery ID and exact observed pin',async()=>{
  const a=await pollRadar(initialState(now),fixture().read,now);
  const b=await pollRadar(a,fixture({owner:[meta('Svyable/erdos-999',100)]}).read,later);
  assert.ok(b.events.some(e=>e.kind==='public-inventory-discovery'&&e.id==='100'));
  assert.ok(b.sources.some(r=>r.name==='Svyable/erdos-999'&&r.head===A&&r.blob===B));
  const c=await pollRadar(b,fixture({owner:[meta('Svyable/erdos-999',100)]}).read,last);
  assert.equal(c.events.length,b.events.length);
  assert.equal(c.sources.find(r=>r.id==='100').status,'stale');
});
test('rate-limit, pagination cap, and missing path remain explicit',async()=>{
  const a=await pollRadar(initialState(now),fixture({owner:[meta('Svyable/old',99)]}).read,now);
  const f=fixture({error:'api-429'});
  const b=await pollRadar(a,f.read,later);
  assert.equal(b.inventory.complete,false);assert.equal(b.inventory.error,'api-429');
  assert.equal(b.inventory.repositories.length,1);assert.ok(b.sources.every(r=>r.status==='stale'&&r.lastChecked===now));
  assert.equal(b.events.length,a.events.length);
  const g=fixture({partial:true});
  const c=await pollRadar(a,g.read,later,{maxPages:2});
  assert.equal(c.inventory.error,'page-cap');assert.equal(g.calls.filter(x=>x.startsWith('/users/')).length,2);
  const d=await pollRadar(a,fixture({head:C,pathError:true}).read,later);
  assert.ok(d.sources.every(r=>r.status==='partial'&&r.blob===null&&r.head===C));
  assert.equal(d.events.length,a.events.length+watch.length);
});
test('stale clock is not a fresh source and cannot move backward',async()=>{
  assert.equal(isStale(now,later),false);assert.equal(isStale(now,'2027-01-02T01:00:00Z'),true);
  assert.equal(isStale(later,now),true);
  await assert.rejects(()=>pollRadar(initialState(later),fixture().read,now));
});

test('real Dec31 OpenAI drop: one manifest-pair event, no Releases or capped compare dependency',async()=>{
 const oldHead='0364b3e06d1c3b91010358658966a9ae79491f15',
 newHead='a2bbc6fd79ca59f967fa6599169d1e688ca75185',oldHistory='13684188e0a38dd9a8992050bc096cd588cbab35',oldCatalog='4a17f5a546ac56194236ec1f8c0c47b37da9f375',
 newHistory='46b5d8f947bb508dc80f8b37d37bae998912667f',newCatalog='89355037a3d6f344f8492c1ed63ff59bf2e1099c';
 const calls=[];
 function realReader(head,history,catalog){const f=fixture();return async(endpoint,project)=>{
  calls.push(endpoint);
  if(endpoint==='/repos/openai/math')return {ok:true,value:project(meta('openai/math',1407950271))};
  if(endpoint.startsWith('/repos/openai/math/git/ref/'))return {ok:true,value:project({object:{type:'commit',sha:head}})};
  if(endpoint.startsWith('/repos/openai/math/contents/history.md'))return {ok:true,value:project({type:'file',sha:history})};
  if(endpoint.startsWith('/repos/openai/math/contents/CONTENTS.md'))return {ok:true,value:project({type:'file',sha:catalog})};
  return f.read(endpoint,project);
 };}
 const a=await pollRadar(initialState(now),realReader(oldHead,oldHistory,oldCatalog),now);
 const b=await pollRadar(a,realReader(newHead,newHistory,newCatalog),later);
 const drop=b.events.filter(e=>e.name==='openai/math'&&e.kind==='publisher-manifest-change'&&e.observedAt===later);
 assert.equal(drop.length,1);assert.equal(drop[0].head,newHead);assert.equal(drop[0].revision,newHistory+'/'+newCatalog);
 const c=await pollRadar(b,realReader(newHead,newHistory,newCatalog),last);
 assert.equal(c.events.length,b.events.length);
 assert.ok(!calls.some(x=>x.includes('/releases')||x.includes('/compare')));
});
