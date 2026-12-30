// SPDX-License-Identifier: 0BSD
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {rank,validate,key,canonical} from '../docs/credit/ledger.mjs'
const read=name=>JSON.parse(readFileSync('docs/credit/'+name+'.json','utf8'))
const data=read('v1')
test('reproduce release and conserve every share',()=>{
  const rows=rank(data)
  assert.deepEqual(Object.fromEntries(rows.map(r=>[r.id,r.total])),read(data.release).scores)
  assert.equal(rows.reduce((n,r)=>n+r.total,0),1000*data.events.length)
  assert.equal(rank(data,{field:'Geometry',platform:'Paper'})[0].total,250)
  assert.equal(rank(data,{reviewed:true}).length,0)
  assert.equal(rank(data,{platform:'X'}).length,7)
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
