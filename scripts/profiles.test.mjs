// SPDX-License-Identifier: 0BSD
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {compile,crosswalk,footprint} from './profiles.mjs'
import {gigaURL} from '../docs/profiles/links.mjs'
const person=(id=3)=>({id,login:'Ada',names:['Ada']})
const p={handle:'different-handle',entity_type:'researcher',avatar_url:'https://avatars.githubusercontent.com/u/3?v=4',
  connected_accounts:[{provider:'github',external_url:'https://github.com/Ada',external_handle:'Ada'}],
  attributions:[{role:'repo_owner',repo:'ada/Project',file_count:12,decl_count:47,paper_id:'a'}]}
function map(profiles,people=[person()]){
  return crosswalk({profiles},new Map(people.map(a=>[a.id,a]))).links
}
test('unique public repository match uses actual GigaLean handle',()=>{
  assert.deepEqual(map([p]),{3:p.handle})
  assert.equal(gigaURL(p.handle),'https://gigalean.org/@different-handle')
  assert.equal(gigaURL('../admin'),null)
  assert.equal(gigaURL('x?redirect=evil'),null)
})
test('shared accounts, mismatches, lookalikes and recycled names stay unlinked',()=>{
  assert.deepEqual(map([p,{...p,handle:'ada'}]),{})
  assert.deepEqual(map([p],[person(4)]),{})
  assert.deepEqual(map([p],[person(),person(4)]),{})
  assert.deepEqual(map([{...p,attributions:[]}]),{})
  assert.deepEqual(map([{...p,connected_accounts:[]}]),{})
  assert.deepEqual(map([{...p,connected_accounts:[{...p.connected_accounts[0],external_url:'https://github.com.bad/Ada'}]}]),{})
})
test('repository totals and paper IDs are distinct and independent of role multiplicity',()=>{
  const stats=footprint({...p,attributions:[...p.attributions,...p.attributions,{paper_id:'b'}]})
  assert.deepEqual([stats.rows.length,stats.files,stats.decls,stats.papers.length],[1,12,47,2])
})
test('deduplicate receipts and split primary activity, forks, review and world sampling',()=>{
  const row={actor:'Ada',actorId:3,library:'x',id:'a/p#1',kind:'merge',status:'confirmed',mergedAt:'2026-02-01T00:00:00Z',url:'https://github.com/a/p/pull/1'}
  const d=compile({registry:{libraries:[{id:'x',repo:'a/p'},{id:'y',repo:'b/p',role:'fork'}]},
    receipts:{observedAt:'2026-02-03',coverage:[],records:[row,row,{...row,id:'b/p#1',library:'y',url:'https://github.com/b/p/pull/1'}]},
    world:{groups:[{repo:'a/p',rows:[[3,'Ada',32]]}],pulls:[{id:7,login:'Bob',approval:{by:'Cal',id:9,source:'https://github.com/a/p/pull/1#pullrequestreview-20'}}]},
    ledger:{version:1,profiles:{},events:[]},seed:{profiles:[p]}})
  assert.deepEqual(d.index[0],[3,'Ada',1,1,1,0])
  assert.equal(d.shards[9][9].reviews.length,1)
  assert.equal(d.shards[3][3].merges.length,2)
  assert.equal(d.meta.accounts,3)
})
