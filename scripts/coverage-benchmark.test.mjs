// SPDX-License-Identifier: 0BSD
import test from 'node:test'
import assert from 'node:assert/strict'
import {evaluate} from './coverage-benchmark.mjs'
const sample={giga:{repositories:[{proof_assistant:'lean4',full_name:'a/A'},{proof_assistant:'rocq',full_name:'b/B'}]},projects:[['A/a']],census:{rows:[{repo:'a/a',track:['primary','complete']},{repo:'c/d',pkg:[]},{repo:'g/h',gh:[]}]},reservoir:{rows:[['c/d','c/d',null,0,null,'opaque']],dependencies:[['g/h']],aliases:[]},lean3:"super:\n  organization: 'legacy'\n",gigaProfiles:{profiles:[{handle:'A'}]},profiles:{directory:[['a']],index:[[1]],matched:1,primary:1},declarationManifest:{repositories:[{repo:'a/a',head_sha:'a',decl_count:1},{repo:'c/d',head_sha:'b',decl_count:2}]},declarations:{projects:[{repo:'a/a',head:'a',inputCount:1,count:1}]},palomarPilot:{revision:1,release:'a',entries:[{id:'1'},{id:'2'}]},palomarPage:{revision:1,release:'a',entries:[{id:'1'}],totals:{results:3,projects:2}}}
test('scope-aware exact containment and held projection',()=>{
  const v=evaluate(sample)
  assert.equal(v.directory.live,2);assert.equal(v.directory.heldProjection,3)
  assert.deepEqual(v.lean3.missingHeld,['legacy/super'])
  assert.equal(v.reservoir.dependenciesLive,0);assert.equal(v.reservoir.dependenciesHeld,1)
  assert.equal(v.declarations.missingManifestRows,2)
})
test('disallow missing Giga project and profile',()=>{
  assert.throws(()=>evaluate({...sample,projects:[]}))
  assert.throws(()=>evaluate({...sample,profiles:{...sample.profiles,directory:[['b']]}}))
})
test('disallow cross-release Palomar and duplicate slug',()=>{
  assert.throws(()=>evaluate({...sample,palomarPage:{...sample.palomarPage,release:'old'}}))
  assert.throws(()=>evaluate({...sample,census:{rows:[...sample.census.rows,{repo:'A/A'}]}}))
})
test('disallow mismatched declaration pin and opaque ID collision',()=>{
  assert.throws(()=>evaluate({...sample,declarations:{projects:[{...sample.declarations.projects[0],head:'wrong'}]}}))
  assert.throws(()=>evaluate({...sample,reservoir:{...sample.reservoir,rows:[...sample.reservoir.rows,['a/a','a/a',null,0,null,'opaque']]}}))
})
