// SPDX-License-Identifier: 0BSD
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validate,reviewEvents,mergeEvents,adoptionEvents,buckets,reuseSummary,integrationSummary} from '../docs/impact/model.mjs';
const read=p=>JSON.parse(readFileSync(new URL('../docs/'+p,import.meta.url),'utf8'));
const d=read('impact/adoptions.json'),reviews=read('profiles/reviews.json'),reuse=read('reuse/pilot.json'),integrations=read('profiles/integrations.json');
test('four distinct reviewed PR/consumer receipts, no original merge credit',()=>{
 assert.equal(validate(d),d);assert.equal(d.cases.length,4);assert.equal(d.cases.filter(c=>c.merge).length,2);
 const chem=d.cases.find(c=>c.to===2674);assert.equal(chem.from,2668);assert.equal(chem.actor.login,'kent-tokyo');assert.equal(chem.commitActor.login,'claude');assert.match(chem.adoption.source,/9a4fa916b60829575e81635eeb160ee1e0e10b9d.*bond_fragment_tests\.rs$/);
 const score=d.cases.find(c=>c.to===1962);assert.equal(score.review.id,6554415114);assert.equal(score.ci.status,'action_required');
 assert.deepEqual(chem.merge,{sha:'59e9718a53f6e4acaa7737adbb5d4ff2d2214456',at:'2026-12-31T21:52:27Z',url:'https://github.com/kent-tokyo/chematic/commit/59e9718a53f6e4acaa7737adbb5d4ff2d2214456'});
 assert.deepEqual(adoptionEvents(d).filter(e=>e.kind==='landings').map(e=>[e.id,e.at,e.url]),[['kent-tokyo/chematic#2674','2026-12-31',chem.merge.url],['kent-tokyo/chematic#2698','2027-01-02','https://github.com/kent-tokyo/chematic/commit/3e707eeb4515b12be3ca1bda70a37a513916c288']]);
});
test('two review suggestions in #2698 create one consumer and one landing',()=>{
 const c=d.cases.find(c=>c.to===2698);assert.equal(c.from,2698);assert.equal(c.review.id,6589591854);assert.equal(c.ack.basis,'author-comment');assert.equal(c.ci.status,'success');assert.equal(c.adoption.blob,'e9aca490451959164a0f454ef4cb18b38b0df8ce');
 assert.equal(c.adoption.head,'9f7263c0b1fe790ca29ff465f5d8c9815cc531dd');assert.equal(c.commitActor.login,'claude');assert.equal(c.actor.login,'kent-tokyo');
 assert(!d.cases.some(c=>c.to===2697));assert.equal(adoptionEvents(d).filter(e=>e.id===c.id&&e.kind==='adoptions').length,1);assert.equal(adoptionEvents(d).filter(e=>e.id===c.id&&e.kind==='landings').length,1);
 const later=buckets(adoptionEvents(d),{repo:'kent-tokyo/chematic',days:7,end:'2027-01-02'});assert.equal(later.totals.adoptions,2);assert.equal(later.totals.landings,2);
});
test('duplicate receipts, invalid attribution, pin and date fail closed',()=>{
 for(const mutate of [v=>v.cases.push(v.cases[0]),v=>v.cases[0].actor=v.subject,v=>v.cases[0].adoption.source=v.cases[0].adoption.source.replace(v.cases[0].adoption.head,'main'),v=>v.cases[0].adoption.at='2020-01-01T00:00:00Z',v=>v.cases[0].merge=null,v=>v.cases[0].ack.url='https://example.com',v=>v.cases[0].review.actor.id=1]){
  const f=structuredClone(d);mutate(f);assert.throws(()=>validate(f));
 }
 const f=structuredClone(d);f.cases[0].state='open';f.cases[0].merge=null;assert.equal(adoptionEvents(f).filter(e=>e.kind==='landings').length,1);f.cases[0].state='merged';f.cases[0].merge=structuredClone(d.cases[0].merge);assert.equal(adoptionEvents(f).filter(e=>e.kind==='landings').length,2);
});
test('review events joined by stable source ID, not counted twice',()=>{
 const all=reviewEvents(d,reviews),ids=new Set(all.map(x=>x.id));assert.equal(ids.size,all.length);
 for(const c of d.cases)assert.equal(all.filter(x=>x.id==='review:'+c.review.id).length,1);
 const copy=structuredClone(reviews);copy.pulls.push(structuredClone(copy.pulls[0]));assert.equal(reviewEvents(d,copy).length,all.length);
 copy.pulls.at(-1).events[0].at='2020-01-01T00:00:00Z';assert.throws(()=>reviewEvents(d,copy));
 assert.equal(reviewEvents(d,null).length,4);
});
test('bounded UTC intervals, separate event types and repository filtering',()=>{
 const m=mergeEvents({id:129682319,merges:[['2026-12-31','kent-tokyo/chematic',1,0],['2026-12-31','test/project',2,1],['2026-12-31','test/project',2,1]]});
 assert.equal(m.length,2);
 const es=[...m,...adoptionEvents(d),...reviewEvents(d,reviews)],o={days:7,end:'2026-12-31'},b=buckets(es,o);
 assert.equal(b.rows.length,7);assert.equal(b.totals.adoptions,3);assert.equal(b.totals.landings,1);assert.equal(b.totals.primary,1);assert.equal(b.totals.fork,1);
 const c=buckets(es,{...o,weekly:true,cumulative:true,repo:'kent-tokyo/chematic'});assert.equal(c.rows.length,1);assert.equal(c.totals.adoptions,1);assert.equal(c.totals.landings,1);assert.equal(c.totals.fork,0);assert.deepEqual(c.rows[0].counts,c.totals);
 assert.throws(()=>mergeEvents({id:1,merges:[]}));assert.throws(()=>mergeEvents({id:129682319,merges:[['invalid','x/y',1,0]]}));
});
test('reuse and integration separate source snapshots, not additive impact points',()=>{
 const r=reuseSummary(reuse),i=integrationSummary(integrations);assert.equal(r.clients,5);assert.equal(r.uses,12);assert.equal(i.landings,1);assert.equal(i.declarations,30);assert.equal(i.manualLandings,1);assert.equal(i.manualDeclarations,12);
 const copy=structuredClone(reuse);copy.groups.push(copy.groups[0]);assert.deepEqual(reuseSummary(copy),r);
 assert.equal(reuseSummary(reuse,'kent-tokyo/chematic').clients,0);
 assert.equal(integrationSummary(integrations,'kent-tokyo/chematic').landings,0);
 const kit=integrationSummary(integrations,'WolframInstitute/Rule30PrizeKit');assert.deepEqual(kit,{landings:0,declarations:0,manualLandings:1,manualDeclarations:12});
 const malformed=structuredClone(integrations);malformed.records[1].merge=malformed.records[1].landed;assert.throws(()=>integrationSummary(malformed),/Invalid integration/);
 const doubled=structuredClone(integrations);doubled.records.push(doubled.records[1]);assert.deepEqual(integrationSummary(doubled),i);
});
