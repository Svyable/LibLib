// SPDX-License-Identifier: 0BSD
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {parseLookup,queryURL,routes,validateSnapshot,matchLookup,receiptLinks} from '../docs/lookup/core.mjs'
const data=JSON.parse(await readFile(new URL('../docs/lookup/pending.json',import.meta.url),'utf8'))
test('bare and named shareable URLs round-trip',()=>{
  assert.equal(parseLookup('?Svyable'),'Svyable')
  assert.equal(parseLookup('?q=Svyable'),'Svyable')
  for(const q of ['exists_bottomMass_cutoff','MathEconLib/FinDist','π := A+B','x&y=z']) assert.equal(parseLookup(queryURL(q)),q)
})
test('malformed and ambiguous queries fail closed',()=>{
  for(const q of ['?q=a&q=b','?x=a','?q=%zz','?q=%E0%A4%A','?q=a%00b','?x&y','?q='+ 'a'.repeat(201)])assert.throws(()=>parseLookup(q))
})
test('verified account links and existing search routes',()=>{
  assert.equal(routes('Svyable').profile,'../profiles/?id=129682319')
  assert.equal(routes('bocowgill').profile,'../profiles/?id=1121490')
  assert.equal(routes('constructor').exactProfile,null)
  assert.equal(routes('x/y').repos,'../finder/?q=x%2Fy&mode=repos')
  assert.equal(routes('x/y').declarations,'../declarations/?q=x%2Fy')
})
test('snapshot has exact public historic and current receipts',()=>{
  assert.equal(validateSnapshot(data).rows.length,14)
  const m=matchLookup(data,'exists_bottomMass_cutoff')
  assert.equal(m.kind,'ambiguous');assert.equal(m.exactCount,2);assert.equal(m.rows.length,3)
  assert.ok(m.rows.some(r=>r.repo==='matheconlib/matheconlib'&&r.pr===774&&r.head==='84e2f1f79f0ac60c5dd2f49969dee36be298d7a5'&&r.start===366))
  const old=m.rows.find(r=>r.historical),current=m.rows.find(r=>r.visibility==='private')
  assert.equal(old.repo,'Svyable/matheconlib');assert.equal(old.pr,367)
  assert.equal(old.head,'67b3ff7b9d7663f47fced1db6f9bc2abebaed975')
  assert.equal(current.head,'b0ed71c7acbc7b74c57f9998509357d8e6f3b4fe')
  assert.equal(current.localName,'braid_exists_bottomMass_cutoff')
  assert.equal(old.supersededHead,current.head)
  assert.equal(current.replacesName,old.name)
  assert.equal(receiptLinks(old).source,'https://github.com/Svyable/matheconlib/blob/67b3ff7b9d7663f47fced1db6f9bc2abebaed975/MathEconLib/Probability/FinDist/ShortfallBraid.lean#L75-L77')
})
test('repository-qualified PR IDs separate unrelated #367',()=>{
  const m=matchLookup(data,'isDSICWith_comap_iff')
  assert.equal(m.kind,'exact');assert.equal(m.rows[0].repo,'matheconlib/matheconlib');assert.equal(m.rows[0].pr,367)
  assert.notEqual(m.rows[0].repositoryId,data.rows.find(r=>r.repo==='Svyable/matheconlib').repositoryId)
})
test('absence stays bounded and exact name case is preserved',()=>{
  assert.equal(matchLookup(data,'nonexistent_zzzz').rows.length,0)
  assert.equal(matchLookup(data,'EXISTS_BOTTOMMASS_CUTOFF').kind,'related')
  assert.equal(matchLookup(data,'').kind,'empty')
})
test('contradictory, duplicate and unsafe records fail closed',()=>{
  let x=structuredClone(data);x.rows.push(structuredClone(x.rows[0]));assert.throws(()=>validateSnapshot(x))
  x=structuredClone(data);x.rows[1].repositoryId+=1;assert.throws(()=>validateSnapshot(x))
  x=structuredClone(data);x.rows[0].path='../secrets.lean';assert.throws(()=>validateSnapshot(x))
  x=structuredClone(data);x.rows[0].visibility='private';assert.throws(()=>validateSnapshot(x))
  x=structuredClone(data);x.rows=x.rows.filter(r=>r.localName!=='braid_exists_bottomMass_cutoff');assert.throws(()=>validateSnapshot(x))
})
