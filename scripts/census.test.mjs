// SPDX-License-Identifier: 0BSD
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {combine,pathOK} from './census.mjs'

const read=name=>JSON.parse(readFileSync(new URL('../docs/'+name+'.json',import.meta.url)))
const trees=read('census/trees'),github=read('census/github'),reservoir=read('census/reservoir')
const registry=read('registry')
const fixture=(libs=registry)=>({
  registry:libs,trees,github,reservoir,inventory:{repositories:[]},world:{at:'t',groups:[]},
  profile:{version:3,at:'u',world:'t',index:[],
    tracking:libs.libraries.map(l=>[l.repo,l.role,'pending']),
    histories:libs.libraries.map(l=>[l.repo,null,0,0])}
})
test('bounded Lean searches and pinned raw trees are internally consistent',()=>{
  const {rows,totals:t}=combine(fixture())
  assert.equal(github.pages.length,50)
  assert.equal(new Set(github.pages.map(([span,n])=>span+'#'+n)).size,50)
  for(const [span,n,at,count,hash] of github.pages){
    assert(n>0&&n<=(span.startsWith('2026')?3:7))
    assert(Number.isFinite(Date.parse(at))&&count>=100)
    assert.match(hash,/^[a-f0-9]{64}$/)
  }
  assert.deepEqual([t.github,t.users,t.orgs,t.primary,t.sampled],[4987,2478,553,0,0])
  assert.deepEqual([t.paths,t.distinct,t.shared],[962890,244604,184640])
  const direct=rows.filter(r=>r.tree)
  assert.equal(direct.length,30)
  assert(direct.every(r=>r.gh&&github.pages[r.gh[3]][1]===1))
  assert.equal(direct.reduce((n,r)=>n+r.tree[4],0),t.distinct-t.shared)
  assert.equal(direct.filter(r=>r.tree[4]===0).length,4)
})
test('sampled accounts and owner matches do not create ranked authors or merge records',()=>{
  const f=fixture({libraries:[{repo:'A/Lib',role:'primary'},{repo:'A/Fork',role:'fork'}]})
  f.github={pages:[[]],rows:[[8,'a/lib',25,false,0]]}
  f.trees={rows:[]}
  f.reservoir={rows:[],dependencies:[]}
  f.profile.index=[[25,'A',1],[26,'B',0]]
  f.profile.histories[0]=['A/Lib',1,1,30]
  f.world.groups=[{repo:'a/lib',pages:1,rows:[[25],[26]]},{repo:'A/Fork',pages:1,rows:[[27]]}]
  f.inventory.repositories=[{full_name:'A/lib',proof_assistant:'lean4',head_sha:'a'.repeat(40),
    sample_paths_by_domain:{core:['../bad.lean','lakefile.lean','Core/λ.lean']},formal_files:3}]
  const {totals:t,rows}=combine(f)
  assert.equal(rows[0].giga[2],'Core/λ.lean')
  assert.deepEqual([t.names,t.primary,t.sampled,t.sampleOnly,t.ownerMatches,t.unresolved],[2,1,2,1,1,30])
  assert.equal(rows[1].track[2],null)
  f.world.at='unrelated'
  assert.throws(()=>combine(f),/snapshot mismatch/)
  f.world.at='t'
  f.github.rows.push([8,'other/lib',26,false,0])
  assert.throws(()=>combine(f),/Duplicate/)
  for(const p of ['.','/x.lean','a/../x.lean','a//x.lean','x.lean.md','A/Lakefile.lean'])assert(!pathOK(p))
})

test('Tau Ceti audit uses non-overlapping closed intervals and no contributor assignments',()=>{
  const {result,ranges,head}=read('census/tau')
  let last=0,total=0
  for(const [lo,hi] of ranges){
    assert(lo>last+1&&lo<=hi)
    total+=hi-lo+1
    last=hi
  }
  assert.match(head,/^[a-f0-9]{40}$/)
  assert.equal(total,result.unresolved)
  assert.deepEqual(result,{commits:89184,unresolved:54302,candidates:43163,withTrailers:40267})
})

test('legacy Lean 3 registry joins by name without creating ranks or altering the 30-tree comparison',()=>{
  const f=fixture()
  const baseline=combine(f)
  f.legacy=read('census/legacy')
  const {rows,totals}=combine(f)
  assert.equal(totals.legacy,20)
  assert.equal(totals.legacyPinned,1)
  assert.equal(totals.tracked,baseline.totals.tracked)
  assert.equal(totals.github,baseline.totals.github)
  assert.deepEqual([totals.paths,totals.distinct,totals.shared],
    [baseline.totals.paths,baseline.totals.distinct,baseline.totals.shared])
  const row=rows.find(r=>r.repo.toLowerCase()==='gebner/super2')
  assert.equal(row.id,225600688)
  assert.equal(row.legacy.identity.leanVersion,'leanprover-community/lean:3.34.0')
  assert.equal(row.legacy.identity.files.length,27)
  assert.equal(row.legacy.identity.license,null)
  assert.ok(!row.track&&!row.gh&&!row.tree&&!row.pkg&&!row.giga)
  assert.equal(rows.filter(r=>r.repo.toLowerCase()==='gebner/super2').length,1)
  const mapped=new Map(baseline.rows.map(r=>[r.repo.toLowerCase(),r]))
  for(const r of rows.filter(r=>r.legacy)){
    const before=mapped.get(r.repo.toLowerCase())
    if(before)assert.deepEqual(Object.fromEntries(Object.entries(r).filter(([k])=>k!=='legacy')),before)
  }
  assert.equal(totals.names-baseline.totals.names,
    f.legacy.entries.filter(e=>!mapped.has(e.repo.toLowerCase())).length)
})
test('legacy intake rejects duplicate names, cross-host ambiguity and explicit numeric ID conflicts',()=>{
  const f=fixture()
  const legacy=read('census/legacy')
  f.legacy={...legacy,entries:[...legacy.entries,{repo:'GEBNER/SUPER2',identity:null}]}
  assert.throws(()=>combine(f),/duplicate legacy/)
  f.legacy={...legacy,entries:[...legacy.entries,{repo:'gitlab.com:gebner/super2',identity:null}]}
  assert.throws(()=>combine(f),/Invalid or duplicate legacy/)
  f.legacy=legacy
  f.github={pages:[[]],rows:[[225600688,'other/repo',11,false,0]]}
  assert.throws(()=>combine(f),/Conflicting legacy numeric/)
  f.github={pages:[[]],rows:[[12,'gebner/super2',11,false,0]]}
  assert.throws(()=>combine(f),/Conflicting legacy numeric/)
})
