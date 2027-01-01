// SPDX-License-Identifier: 0BSD
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {coreSwhid,parseCoreSwhid,sourceKey,archiveEvidenceFor,composeArchiveEvidence,validateArchiveEvidence,contentPermalink,inspectArchivePins} from './software-heritage.mjs'
const sample=JSON.parse(readFileSync(new URL('./software-heritage-sample.json',import.meta.url),'utf8'))
const record=sample.records[1],p=record.pin,ref=record.ref,now=()=>record.observedAt
const ok=data=>({status:'ok',data})
const observations=()=>({
  visit:ok({origin:record.origin,snapshot:record.visit.snapshot.slice(-40),status:'full',date:record.visit.date,visit:record.visit.number}),
  revision:ok({id:p.revision,type:'git',synthetic:false,directory:record.directory.slice(-40),author:{name:'DO NOT RETAIN'}}),
  file:ok({type:'file',path:p.path,revision:p.revision,content:{status:'visible',checksums:{sha1_git:p.blob},swhid:record.content}}),
  snapshot:ok({id:record.visit.snapshot.slice(-40),branches:{[ref]:{target_type:'revision',target:p.revision}}})
})
test('actual bounded sample, exact pin lookup and no rank claims',()=>{
  for(const r of sample.records){assert.equal(validateArchiveEvidence(r),r);assert.equal(archiveEvidenceFor(r.pin,sample),r);assert.match(contentPermalink(r),/swh:1:cnt:/)}
  assert.equal(sample.records[0].snapshotLink,'unproven')
  assert.equal(record.snapshotLink,'exact-ref')
})
test('strict typed intrinsic IDs, no qualifier guessing',()=>{
  assert.equal(coreSwhid('rev',p.revision),record.revision)
  assert.deepEqual(parseCoreSwhid(record.content),{type:'cnt',sha:p.blob})
  assert.equal(parseCoreSwhid(record.content+';origin=evil'),null)
  assert.throws(()=>coreSwhid('origin',p.revision));assert.throws(()=>coreSwhid('cnt','oops'))
})
test('same path changed commit or blob is unknown',()=>{
  assert.equal(archiveEvidenceFor({...p,revision:'1'.repeat(40)},sample),null)
  assert.equal(archiveEvidenceFor({...p,blob:'1'.repeat(40)},sample),null)
  assert.equal(archiveEvidenceFor({...p,repo:'Other/lean4'},sample),null)
  assert.throws(()=>sourceKey({...p,path:'../Basic.lean'}))
})
test('exact independent revision and path match, person fields stripped',()=>{
  const r=composeArchiveEvidence(p,observations(),now(),ref)
  assert.equal(r.fileStatus,'exact-match');assert.equal(r.snapshotLink,'exact-ref')
  assert.equal(JSON.stringify(r).includes('DO NOT RETAIN'),false)
})
test('wrong SWHID type, hash, revision, path or hidden content cannot match',()=>{
  for(const mutate of [
    o=>o.file.data.content.swhid=record.revision,
    o=>o.file.data.content.checksums.sha1_git='a'.repeat(40),
    o=>o.file.data.revision='a'.repeat(40),
    o=>o.file.data.path='Elsewhere.lean',
    o=>o.file.data.content.status='hidden',
    o=>o.revision.data.id='a'.repeat(40),
    o=>o.revision.data.synthetic=true
  ]){const o=observations();mutate(o);const r=composeArchiveEvidence(p,o,now(),ref);assert.notEqual(r.fileStatus,'exact-match');assert.equal(contentPermalink(r),null)}
})
test('missing, rate-limited, unavailable remain distinct',()=>{
  for(const status of ['missing','rate-limited','unavailable','not-checked']){
    const o=observations();o.revision={status};o.file={status:'not-checked'}
    const r=composeArchiveEvidence(p,o,now(),ref);assert.equal(r.fileStatus,status);assert.equal(r.content,null);assert.equal(r.snapshotLink,'unproven')
  }
})
test('snapshot existence not evidence of revision ancestry',()=>{
  const o=observations();o.snapshot.data.branches[ref].target='1'.repeat(40)
  const r=composeArchiveEvidence(p,o,now(),ref)
  assert.equal(r.fileStatus,'exact-match');assert.equal(r.snapshotLink,'unproven')
  o.visit.data.origin='https://github.com/Other/lean4'
  assert.equal(composeArchiveEvidence(p,o,now(),ref).originStatus,'mismatch')
})
test('explicit release-to-revision relation only',()=>{
  const o=observations(),release='1'.repeat(40);o.snapshot.data.branches[ref]={target_type:'release',target:release}
  o.release=ok({id:release,target:p.revision,target_type:'revision'})
  assert.equal(composeArchiveEvidence(p,o,now(),ref).snapshotLink,'exact-release-ref')
  o.release.data.target='2'.repeat(40)
  assert.equal(composeArchiveEvidence(p,o,now(),ref).snapshotLink,'unproven')
})
test('wrong or duplicated archive manifest fails closed',()=>{
  assert.throws(()=>validateArchiveEvidence({...record,content:record.revision}))
  assert.throws(()=>archiveEvidenceFor(p,{schema:1,records:[record,record]}))
})
test('bounded sequential HTTP GET, exact paths, no arbitrary URLs',async()=>{
  const o=observations(),expected=[o.visit.data,o.revision.data,o.file.data,o.snapshot.data],calls=[]
  const result=await inspectArchivePins([{pin:p,ref}],{now,fetchImpl:async(url,options)=>{
    assert.equal(options.method,'GET');assert.equal(options.redirect,'error');assert.match(url,/^https:\/\/archive\.softwareheritage\.org\/api\/1\//)
    calls.push(url);return Response.json(expected[calls.length-1])
  }})
  assert.equal(calls.length,4);assert.match(calls[2],/revision\/.*\/directory\/src\/Init\/Data\/Nat\/Basic.lean\/$/)
  assert.equal(result.records[0].fileStatus,'exact-match');assert.equal(result.records[0].snapshotLink,'exact-ref')
})
test('429 and HTML challenge stop all requests, never bypass restrictions',async()=>{
  for(const [response,expected] of [[new Response('',{status:429}),'rate-limited'],[new Response('<html>Denied</html>',{status:200,headers:{'Content-Type':'text/html'}}),'unavailable']]){
    let calls=0;const r=await inspectArchivePins(sample.records.map(x=>({pin:x.pin,ref:x.ref})),{now,fetchImpl:async()=>{calls++;return response}})
    assert.equal(calls,1);assert.equal(r.records[0].originStatus,expected);assert.equal(r.records[0].content,null);assert.equal(r.records[1].originStatus,'not-checked')
  }
})
test('no bulk queries or duplicate samples',async()=>{
  await assert.rejects(()=>inspectArchivePins([p,p,p].map(pin=>({pin})),{now}))
  await assert.rejects(()=>inspectArchivePins([{pin:p},{pin:p}],{now}))
})
