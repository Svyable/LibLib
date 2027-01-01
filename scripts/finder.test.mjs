// SPDX-License-Identifier: 0BSD
import './libraries.test.mjs'
import './lean-search.test.mjs'
import './tau-history.test.mjs'
import './tau-backfill.test.mjs'
import './profile-identity.test.mjs'
import './profile-breakdown.test.mjs'
import './registry-next.test.mjs'
import './registry-growth.test.mjs'
import './contributor-intake.test.mjs'
import './giga-intake.test.mjs'
import './census.test.mjs'
import './coverage-benchmark.test.mjs'
import './census-reservoir.test.mjs'
import './census-registry.test.mjs'
import './lookup.test.mjs'
import './compare-declarations.test.mjs'
import './lineage.test.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {catalog,parseShard} from './finder.mjs'
test('reject incomplete snapshots and collapse case aliases',()=>{
  const row={full_name:'Demo/Lib',formal_files:3,head_sha:'main',shard_files:['../bad','index/repos/Demo__Lib.jsonl.gz']}
  assert.throws(()=>catalog({repositories:[row],repository_count:2}))
  const map=catalog({repositories:[row,{...row,full_name:'demo/lib'}],repository_count:2})
  assert.equal(map.size,1)
  assert.equal(map.get('demo/lib').sha,null)
  assert.equal(map.get('demo/lib').parts.length,1)
})
test('refuse unrelated or unsafe paths',()=>{
  const parse=(r,p)=>parseShard(JSON.stringify({r,p}),'demo/lib')
  assert.throws(()=>parse('another/lib','A.lean'))
  assert.throws(()=>parse('demo/lib','../A.lean'))
  assert.deepEqual(parse('Demo/Lib','A/β.lean'),['A/β.lean'])
})
