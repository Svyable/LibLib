// SPDX-License-Identifier: 0BSD
import test from 'node:test'
import assert from 'node:assert/strict'
import {readSample,validateSample,verifyEvent} from './review-sample.mjs'

test('bounded review observations distinguish reviews from PRs and approvals',()=>{
  const sample=readSample()
  assert.deepEqual(validateSample(sample),{
    pulls:111,authors:29,events:127,states:{COMMENTED:123,APPROVED:4}
  })
  assert.equal(sample.pulls.filter(p=>p.repo==='matheconlib/matheconlib').length,110)
  assert.equal(sample.pulls.filter(p=>p.events.length>1).length,14)
  assert.equal(sample.omitted.length,2)
})

test('exclude self, duplicate PRs, duplicate submissions, invalid commits and mismatched links',()=>{
  for(const change of [
    (a,b)=>{a.author.id=129682319},
    (a,b)=>{a.repo=b.repo.toUpperCase();a.number=b.number},
    (a,b)=>{a.events.push(a.events[0])},
    (a,b)=>{a.events[0].commit='main'},
    (a,b)=>{a.events[0].state='PENDING'},
    (a,b)=>{a.events[0].source=b.events[0].source},
    (a,b)=>{a.events[0].at='2999-01-01T00:00:00Z'}
  ]){
    const s=readSample()
    change(...s.pulls)
    assert.throws(()=>validateSample(s))
  }
})

test('live replay binds both numeric account IDs and the precise reviewed revision',async()=>{
  const s=readSample(),p=s.pulls[0],e=p.events[0]
  const pr={base:{repo:{visibility:'public'}},html_url:p.url,user:{id:p.author.id,type:'User'}}
  const review={user:{id:s.reviewer.id,type:'User'},id:e.id,state:e.state,submitted_at:e.at,commit_id:e.commit,html_url:e.source}
  const request=async url=>({ok:true,json:async()=>url.endsWith('/reviews/'+e.id)?review:pr})
  await verifyEvent(s,e.id,request)
  await assert.rejects(verifyEvent(s,0,request))
  review.user.id=p.author.id
  await assert.rejects(verifyEvent(s,e.id,request))
  review.user.id=s.reviewer.id
  review.commit_id='f'.repeat(40)
  await assert.rejects(verifyEvent(s,e.id,request))
})
