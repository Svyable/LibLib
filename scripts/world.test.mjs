// SPDX-License-Identifier: 0BSD
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {account,approval,citations,totals,contributorSources,reusablePrefix} from './world.mjs'
const user={id:7,type:'User',login:'author',contributions:5}
test('account type and ID, not handle or a project row, define coverage',()=>{
  for(const bad of [{type:'Bot'},{login:'build-bot'},{id:null},{contributions:0}])assert.equal(account({...user,...bad}),undefined)
  const rows=[account(user)]
  assert.deepEqual(totals([{field:'A',rows},{field:'B',rows:[[7,'renamed',5]]},{field:'C',rows:[]}]),{accounts:1,fields:2,rows:2})
  assert.throws(()=>totals([{field:'A',rows:[...rows,...rows]}]))
})
test('the last decisive review must precede merge and bind the same revision',()=>{
  const pr={user,merged_at:'2024-02',head:{sha:'x'},html_url:'https://github.com/demo/example/pull/12'}
  const r={user:{...user,id:9,login:'critic'},state:'APPROVED',commit_id:'x',submitted_at:'2024-01',html_url:pr.html_url+'#pullrequestreview-123'}
  assert.equal(approval(pr,[r]).by,'critic')
  for(const bad of [{user},{commit_id:'stale'},{state:'COMMENTED'},{submitted_at:'2024-03'}])assert.equal(approval(pr,[{...r,...bad}]),undefined)
  assert.equal(approval(pr,[r,{...r,state:'CHANGES_REQUESTED'}]),undefined)
})
test('cited status IDs survive renames without joining people',()=>{
  assert.deepEqual(citations('https://twitter.com/a/status/123 https://x.com/b/status/123?x=1 https://x.com.example.org/c/status/1'),['https://x.com/b/status/123'])
})

test('tracked primary projects supplement the daily frame without duplicating the existing sources',()=>{
  const base=[['Research','a/p']]
  const sources=contributorSources(base,[{repo:'A/P'},{repo:'b/p',role:'fork'},{repo:'c/p'}])
  assert.deepEqual(sources,[...base,['Lean projects','c/p']])
  assert.equal(base.length,1)
  assert(reusablePrefix([{repo:'a/p',field:'Research'}],sources))
  assert(!reusablePrefix([{repo:'c/p',field:'Lean projects'}],sources))
  assert(!reusablePrefix([{repo:'a/p',field:'wrong'}],sources))
})
