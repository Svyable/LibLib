// SPDX-License-Identifier: 0BSD
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {rank,validate,key,canonical,ancestry} from '../docs/credit/ledger.mjs'
const read=name=>JSON.parse(readFileSync('docs/credit/'+name+'.json','utf8'))
const data=read('v1')
test('reproduce release and conserve every share',()=>{
  const rows=rank(data)
  assert.deepEqual(Object.fromEntries(rows.map(r=>[r.id,r.total])),read(data.release).scores)
  assert.equal(rows.reduce((n,r)=>n+r.total,0),1000*data.events.length)
  assert.equal(rank(data,{field:'Geometry',platform:'Paper'})[0].total,250)
  assert.equal(rank(data,{reviewed:true}).length,0)
  assert.equal(rank(data,{platform:'X'}).length,13)
})
test('reject double counts, cycles, self-review and invalid allocations',()=>{
  for(const change of [e=>e.links.push(e.id),e=>e.shares.a=1,e=>e.shares['gh-129682319']=999,
    e=>Object.assign(e,{status:'reviewed',review:{by:'gh-129682319',source:data.events[1].source,note:'own',independent:true}})]){
    const d=structuredClone(data)
    change(d.events[0])
    assert.throws(()=>validate(d))
  }
  assert.throws(()=>validate({...data,events:[...data.events,{...data.events[0],id:'copy'}]}))
})
test('quarantine contested work and filter independent receipts',()=>{
  const d=structuredClone(data)
  const e=d.events[0]
  e.status='disputed'
  assert.equal(rank(d)[0].total,4000)
  e.status='reviewed'
  e.review={by:'gh-321463',source:d.events[1].source,note:'test fixture',independent:true}
  assert.equal(rank(d,{reviewed:true}).length,1)
})
test('handle renames, query strings and hostile URLs',()=>{
  assert.equal(key('https://twitter.com/old/status/123?s=20'),key('https://x.com/new/status/123'))
  for(const s of ['javascript:alert(0)','https://x.com.evil.com/a/status/1','https://x.com@evil.co/a/status/1'])assert.throws(()=>canonical(s))
})

import {candidates} from './credit-candidates.mjs'
test('cross-platform leads stay pending and collapse repeated status IDs',()=>{
  const pr={merged_at:'2024-01-01',html_url:'https://github.com/team/demo/pull/1',user:{id:25,login:'example'},body:'https://twitter.com/old/status/123 https://x.com/name/status/123'}
  assert.equal(candidates([pr,pr]).length,1)
  assert.equal(candidates([pr])[0].status,'pending')
  assert.deepEqual(candidates([{...pr,merged_at:null}]),[])
})
test('CSV matches every allocation and source',()=>{
  const csv=readFileSync('docs/credit/'+data.release+'.csv','utf8').trim().split('\n').slice(1)
  assert.deepEqual(csv,data.events.flatMap(e=>Object.entries(e.shares).map(([id,n])=>
    [e.id,e.field,e.role,id,n,e.source].join(','))))
})

import {reconcile,matchReceipt} from './trace-sources.mjs'
test('GitHub sources bind each role to a numeric account and PR citations to earlier work',()=>{
  const receipts=read(data.release+'-sources')
  reconcile(data,receipts)
  const e=data.events.find(e=>e.id==='visitor-pr')
  const r=receipts[e.source]
  const pr={html_url:e.source,id:r.id,user:{type:'User',id:r.author},created_at:r.at,
    base:{repo:{private:false}},head:{sha:r.head},merged_at:r.merged,body:r.citations[0]}
  matchReceipt(e.source,r,pr)
  for(const bad of [{id:0},{body:pr.body+'1'},{user:{type:'User',id:1}},{merged_at:null},{head:{sha:'other'}}])
    assert.throws(()=>matchReceipt(e.source,r,{...pr,...bad}))
  r.citations=[]
  assert.throws(()=>reconcile(data,receipts))
})
test('shared paths are counted once and disputed records block traversal',()=>{
  const path=roots=>ancestry(data,roots).map(e=>[e.id,e.distance])
  assert.deepEqual(path(['sharp']),[['steps',2],['bound',1],['s1-code',2],['logrank',1],['sharp',0]])
  assert.deepEqual(path(['sharp','sharp']),path(['sharp']))
  assert.equal(ancestry(data,['sharp','month-nine']).length,6)
  assert.deepEqual(path(['visitor-test']),[['visitor',2],['visitor-pr',1],['visitor-test',0]])
  const d=structuredClone(data)
  d.events.find(e=>e.id==='visitor-pr').status='disputed'
  assert.deepEqual(ancestry(d,['visitor-test']).map(e=>e.id),['visitor-test'])
})
test('a PR review is separate from its author, approval and independent attribution review',()=>{
  const d=structuredClone(data),r=d.events.find(e=>e.id==='visitor-test')
  assert.equal(canonical(r.source),r.source)
  assert.notEqual(key(r.source),key(r.citation))
  r.shares=d.events.find(e=>e.id==='visitor-pr').shares
  assert.throws(()=>validate(d))
  assert.equal(rank(data,{reviewed:true}).length,0)
  assert.throws(()=>validate({...data,events:[{...data.events[0],context:[{label:'Unsafe',url:'javascript:alert(1)'}]}]}))
})
