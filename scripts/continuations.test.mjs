// SPDX-License-Identifier: 0BSD
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateContinuations,selectContinuations,continuationPRURL,
  continuationCIURL,continuationFileURL,summarizeEstate,classifyEstateCI,estateReceiptFor} from '../docs/declarations/continuations-model.mjs';
const data=JSON.parse(readFileSync(new URL('../docs/declarations/continuations.json',import.meta.url)));
const mutate=f=>{const d=structuredClone(data);f(d);return d;};
test('selected fork/upstream PR continuations preserve file-level evidence and never count twice',()=>{
 assert.equal(validateContinuations(data),data);
 assert.equal(data.countingPolicy,'non-scoring-provenance');
 const pairs=data.records.map(r=>[r.from.number,r.to.number]);
 assert.deepEqual(pairs,[[341,2029],[194,1066],[362,2032],[320,1690],[266,1248],[265,1249],[264,1247],[248,1232],[247,1233],[174,1070],[140,964],[3,2514]]);
 const by=n=>data.records.find(r=>r.from.number===n);
 assert.equal(by(194).from.head,by(194).to.head);
 assert.equal(by(194).from.baseHead,by(194).to.baseHead);
 assert.equal(by(194).to.ci.conclusion,'action_required');
 assert.equal(by(174).from.head,by(174).to.head);
 assert.notEqual(by(174).from.baseHead,by(174).to.baseHead);
 assert.equal(by(362).files[0].fromBlob,by(362).files[0].toBlob);
 assert.notEqual(by(362).files[1].fromBlob,by(362).files[1].toBlob);
 assert.equal(by(320).files[1].fromBlob,null);
 assert.equal(by(140).relation,'modified-successor');
 assert.equal(by(341).to.reviews[0].actor,'jingyuanli-hk');
 assert.equal(by(341).to.reviews[0].state,'APPROVED');
 assert.equal(by(140).to.reviews[0].actor,'bocowgill');
 assert.equal(by(140).to.reviews[0].state,'COMMENTED');
});
test('query both endpoints and generate only pinned evidence links',()=>{
 assert.equal(selectContinuations(data,'#341')[0].id,'mel-341-2029');
 assert.equal(selectContinuations(data,'#2029')[0].id,'mel-341-2029');
 assert.equal(selectContinuations(data,'shortfallutility')[0].id,'mel-341-2029');
 assert.equal(selectContinuations(data,'zz-no-matching-pair').length,0);
 const r=data.records[0];
 assert.equal(continuationPRURL(r.to),'https://github.com/matheconlib/matheconlib/pull/2029');
 assert.equal(continuationCIURL(r.to),'https://github.com/matheconlib/matheconlib/actions/runs/52793872099');
 assert.equal(continuationFileURL(r,r.files[0],'to'),'https://github.com/Svyable/matheconlib/blob/30f0a98f1226524d5092812128923c2cdc52ca90/MathEconLib/Probability/FinDist/ShortfallUtility.lean');
 assert.equal(continuationFileURL(data.records[3],data.records[3].files[1],'from'),null);
});
test('reject duplicate PR, fabricated classifications, score-policy changes and bad links',()=>{
 const bad=[
  d=>d.records.push(structuredClone(d.records[0])),
  d=>{d.records[0].relation='same-head'},
  d=>{d.records[0].files[0].toBlob='a'.repeat(40)},
  d=>{d.records[2].files.forEach(f=>f.toBlob=f.fromBlob)},
  d=>{d.countingPolicy='score'},
  d=>{d.records[3].files=d.records[3].files.filter(f=>f.fromBlob!==null)},
  d=>{d.records[1].to.actor.id=1},
  d=>{d.records[0].files[0].path='../escape.lean'},
  d=>{d.records[0].to.reviews[0].submittedAt='2099-01-01T00:00:00Z'}
 ];
 for(const f of bad)assert.throws(()=>validateContinuations(mutate(f)));
 assert.throws(()=>continuationFileURL(data.records[0],{path:'../bad.lean',toBlob:'a'.repeat(40)},'to'));
});

test('bounded estate observation counts preserve population and proof-receipt distinctions',()=>{
 const s=summarizeEstate(data.estate);
 assert.equal(s.selectedSample.sampledOpen,49);
 assert.equal(s.selectedSample.draft,39);
 assert.equal(s.selectedSample.nonDraft,10);
 assert.equal(s.selectedSample.leanPathObserved,25);
 assert.equal(s.selectedSample.receiptMatched,6);
 assert.equal(s.selectedSample.distinctProofSourceReceipts,5);
 assert.equal(s.selectedSample.exactSampledParent,12);
 assert.deepEqual(s.selectedSample.checks,{success:12,failure:0,pending:0,'action-required':1,other:0,'no-check-returned':36,unknown:0});
 assert.ok(s.groups.every(g=>g.population==='unknown'));
 const desk=s.groups.find(g=>g.repo==='Svyable/desk'),phys=s.groups.find(g=>g.repo==='Svyable/physlib');
 assert.equal(desk.sampledOpen,24);assert.equal(desk.leanPathObserved,0);assert.equal(desk.reportedNotMergeable,11);
 assert.equal(desk.conflictDiagnosis,'not-established');
 assert.equal(phys.sampledOpen,24);assert.equal(phys.nonDefaultBase,16);assert.equal(phys.exactSampledParent,12);
 const upstream=data.estate.records.find(r=>r.number===2514),fork=data.estate.records.find(r=>r.repo==='Svyable/physlib'&&r.number===3);
 assert.equal(estateReceiptFor(data.estate,upstream).id,estateReceiptFor(data.estate,fork).id);
 assert.equal(estateReceiptFor(data.estate,fork).fresh,false);
 assert.equal(classifyEstateCI(upstream.checks),'action-required');
 assert.equal(data.estate.reuseReference.relation,'source invocation');
});
test('CI observation is not proof status: distinguish absent, unknown, failure, pending, action required',()=>{
 const run=(status,conclusion)=>({status,conclusion});
 const c=w=>({pullRequest:w,push:[],statusContexts:[]});
 assert.equal(classifyEstateCI(c([])),'no-check-returned');
 assert.equal(classifyEstateCI(c(null)),'unknown');
 assert.equal(classifyEstateCI(c([run('completed','failure'),run('completed','success')])),'failure');
 assert.equal(classifyEstateCI(c([run('queued',null)])),'pending');
 assert.equal(classifyEstateCI(c([run('completed','action_required')])),'action-required');
 assert.equal(classifyEstateCI(c([run('completed','success')])),'success');
});
test('reject inflated estate denominator, stale proof pins, fresh-upgrade and duplicate receipts',()=>{
 for(const f of [
  d=>d.estate.records.push(structuredClone(d.estate.records[0])),
  d=>d.estate.records.pop(),
  d=>{d.estate.samples[0].total=234},
  d=>{d.estate.proofReceipts[0].head='a'.repeat(40)},
  d=>{d.estate.proofReceipts[0].fresh=true},
  d=>d.estate.proofReceipts.push({...d.estate.proofReceipts[0],id:'duplicate'}),
  d=>{d.estate.reuseReference.clientActor=d.estate.reuseReference.providerActor},
  d=>{d.estate.records[0].conflictDiagnosis='proven-conflict'}
 ])assert.throws(()=>validateContinuations(mutate(f)));
});
