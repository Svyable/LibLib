// SPDX-License-Identifier: 0BSD
import './libraries-afp.test.mjs'
import './libraries-rocq.test.mjs'
import './libraries-mizar.test.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {build,fileUrl,search,sources,systems} from '../docs/libraries/model.mjs'

const read=path=>JSON.parse(readFileSync(new URL('../docs/libraries/'+path,import.meta.url)))
const data=Object.fromEntries(Object.entries(sources).map(([key,path])=>[key,key==='census'?null:read(path)]))
const rows=build(data)
const query=(q,system,view)=>search(rows,{q,system,view}).results
test('selected Git trees have matching pins and distinct safe paths',()=>{
  const pins=read('pins.json')
  const expected=new Map(pins.map(([s,r,h])=>[s+'/'+r,h]))
  const indexed=rows.filter(r=>r.at)
  assert.equal(expected.size,68)
  assert.equal(indexed.length,expected.size)
  assert.equal(new Set(expected.values()).size,expected.size)
  assert.equal(indexed.reduce((n,r)=>n+r.files.length,0),38927)
  for (const row of indexed) {
    assert.equal(row.fileHead,expected.get(row.system+'/'+row.repo))
    assert.match(row.fileHead,/^[a-f0-9]{40}$/)
    assert.ok(row.files.length>0)
    assert.equal(row.files.length,new Set(row.files).size)
    for (const path of row.files) {
      assert.doesNotMatch(path,/(^|\/)\.{1,2}(\/|$)|[\x00-\x1f\\]/)
      assert.ok(fileUrl(row,path).startsWith('https://github.com/'+row.repo+'/blob/'+row.fileHead+'/'))
    }
  }
})

test('package groups conserve IDs, ambiguous packages have no assigned repository',()=>{
  assert.deepEqual(new Set(rows.map(r=>r.system)),new Set(systems))
  for (const [system,n] of [['Rocq',616],['Agda',24]]) {
    const labels=rows.filter(r=>r.system===system).flatMap(r=>r.packages.map(([id])=>id))
    assert.equal(labels.length,n)
    assert.equal(new Set(labels).size,n)
  }
  assert.equal(rows.filter(r=>r.system==='Rocq'&&!r.repo).length,119)
  assert.equal(query('mathcomp','Rocq')[0].row.id,'math-comp/math-comp')
  assert.equal(query('MEL')[0].row.id,'matheconlib/matheconlib')
  assert.equal(query('tarski','Mizar')[0].row.name,'Tarski Grothendieck Set Theory')
  assert.equal(query('first welfare')[0].row.id,'First_Welfare_Theorem')
  assert.ok(query('Gödel','Isabelle').length)
})

test('filtered links use a single matching path in each system, with versioned MML and AFP',()=>{
  const {counts}=search(rows,{q:'Yoneda'})
  for (const system of ['Isabelle','Rocq','Agda','HOL4','Mizar']) assert.ok(counts[system]>0)
  const [{row,found}]=query('cubical Yoneda.agda','Agda')
  assert.equal(row.repo,'agda/cubical')
  assert.ok(found.some(p=>p==='Cubical/Categories/Yoneda.agda'))
  assert.ok(found.every(p=>/yoneda/i.test(p)))
  assert.equal(query('NoFileOfThisName123').length,0)
  const m=query('tarski','Mizar')[0].row
  assert.equal(fileUrl(m,m.files[0]),data.mizar.source+'mml/tarski.miz')
  const a=query('first welfare')[0].row
  assert.ok(fileUrl(a,a.files[0]).includes(data.afp.revision+'/thys/First_Welfare_Theorem/'))
})

test('Lean case aliases merge, and different inventory pins cannot replace intake evidence',()=>{
  const tracked=query('',null,'tracked')
  assert.equal(tracked.length,data.registry.libraries.length)
  const added=query('',null,'new')
  assert.equal(added.length,data.registry.libraries.filter(x=>x.intakeProbe||x.contributorProbe||x.gigaIntakeProbe||x.growthProbe).length)
  assert.equal(query('',null,'latest').length,data.registry.libraries.filter(x=>x.growthProbe).length)
  assert.ok(added.every(x=>x.row.tracked==='primary'&&x.row.files.length===1))
  const first=added[0].row
  const census={rows:[{repo:first.repo.toUpperCase(),track:['primary','partial',5,1,2],
    giga:[100,'a'.repeat(40),'Unrelated.lean'],pkg:['org/pkg',null]},
    {repo:'Language/Only',gh:[1,2,3,4]}]}
  const next=build({...data,census})
  assert.equal(next.length,rows.length)
  const row=next.find(r=>r.id===first.id)
  assert.deepEqual(row.files,first.files)
  assert.equal(row.fileHead,first.fileHead)
  assert.equal(row.history[2],5)
  assert.equal(row.packages[0][0],'org/pkg')
})
