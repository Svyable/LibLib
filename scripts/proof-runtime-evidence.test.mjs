// SPDX-License-Identifier: 0BSD
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {validateEvidence,sourceLink,jobLink} from '../docs/reuse/releases/model.mjs'
const d=JSON.parse(readFileSync(new URL('../docs/reuse/releases/evidence.json',import.meta.url),'utf8'))
test('three distinct, non-scoring exact-head observations',()=>{
 const v=validateEvidence(d)
 assert.equal(v.records.length,3)
 assert.deepEqual(v.records.map(r=>r.oracle.namedAudits),[0,4,8])
 assert.deepEqual(v.records.map(r=>r.checks[0].count),[10,201,126])
 for(const r of v.records) {
  assert.equal(r.completeRelease,false);assert.equal(r.adoption,'not-claimed')
  assert.ok(sourceLink(r.repo,r.head,r.files[0].path).includes(r.head))
  assert.ok(jobLink(r.repo,r.receipts[0].run,r.receipts[0].job).includes(String(r.receipts[0].job)))
 }
})
test('reject false graduation and fake proof audits',()=>{
 for(const edit of [x=>x.records[0].completeRelease=true,x=>x.records[1].adoption='independent',x=>x.records[0].oracle.fresh=true,x=>x.records[2].oracle.namedAudits=9,x=>x.records[0].browser='passed',x=>x.records[1].productionBytes='verified',x=>x.records[2].receipts[1].job=0,x=>x.records[1].files[0].blob='bad',x=>x.records.push(x.records[0])]){
  const c=structuredClone(d);edit(c);assert.throws(()=>validateEvidence(c))
 }
})
test('keep independent deployment timing visible',()=>{
 const wave=d.records[0],chem=d.records[1],energy=d.records[2]
 assert.equal(wave.receipts[0].run,wave.receipts[1].run)
 for(const r of [chem,energy])assert.ok(Date.parse(r.receipts[1].at)<Date.parse(r.receipts[0].at))
})
