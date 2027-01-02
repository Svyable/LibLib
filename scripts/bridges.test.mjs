// SPDX-License-Identifier: 0BSD
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {validate,select,summary,folder} from '../docs/bridges/model.mjs'
import './bridge-links.test.mjs'
import '../docs/bridges/atc/model.test.mjs'

const body=readFileSync(new URL('../docs/bridges/gln.json',import.meta.url))
const data=validate(JSON.parse(body))

test('pin the reviewed snapshot and keep the registry revision distinct',()=>{
  assert.equal(createHash('sha256').update(body).digest('hex'),'82a3cea98f7fcdcef6bb793f60fed9981e4bb6ef03bca86a18583894b60d6fd2')
  assert.equal(Object.keys(data.sha256).length,213)
  assert.equal(Object.keys(data.results).length,9)
  assert.equal(new Set(data.rows.map(r=>r.statementFile)).size,26)
  assert.equal(new Set(data.rows.map(r=>r.bridgeFile)).size,24)
  const changed=data.rows.filter(r=>data.sha256[folder(data.sets[r.challenge])+r.statementFile]!==data.sha256['lean/'+r.statementFile])
  assert.equal(new Set(changed.map(r=>r.statementFile)).size,8)
  const registry=JSON.parse(readFileSync(new URL('../docs/registry.json',import.meta.url)))
  const project=registry.libraries.find(p=>p.repo===data.repository)
  assert.equal(project.id,'constantterm--gln')
  assert.notEqual(data.commit,project.head)
})
test('shared challenge outcomes never multiply with statements or search results',()=>{
  assert.deepEqual(summary(data),{statements:52,topics:14,challenges:3,reviewed:51,passes:20,noVerdicts:4,rejected:0})
  for(const [k,n,passes] of [['BridgesPCurvature',2,8],['BridgesLanglands',22,6],['BridgesFurther',28,6]]){
    const rows=select(data,{challenge:k})
    assert.equal(rows.length,n)
    for(const sub of [rows,rows.slice(0,1)]){
      const s=summary(data,sub)
      assert.equal(s.challenges,1)
      assert.equal(s.passes,passes)
      assert.equal(s.noVerdicts,8-passes)
    }
  }
  assert.equal(summary(data,[]).passes,0)
})
test('the late combined statement has a checked derivation and no review',()=>{
  const subset=select(data,{review:'unreviewed'})
  assert.equal(subset.length,1)
  assert.equal(subset[0].id,'hasseWeilAndRiemannHypothesisWithHodgeNumbersAndGaloisRepresentations_varieties')
  assert.equal(summary(data,subset).passes,6)
  assert.equal(summary(data,subset).reviewed,0)
  assert.equal(select(data,{q:'Hodge',review:'reviewed'}).length,1)
})
test('look up each proposition, GLₙ result and descriptive topic',()=>{
  for(const r of data.rows)
    for(const q of [r.statement,'GlnBridges.'+r.id])
      assert.ok(select(data,{q}).includes(r))
  for(const [q,n] of [['Faltings',5],['GLₙ',52],['p-curvature',2],['Selberg',1],['Results.words',6],['nonsense',0]])
    assert.equal(select(data,{q}).length,n,q)
  assert.equal(select(data,{result:'Results.p_curvature_theorem',review:'unreviewed'}).length,0)
})
test('reject misattributions, conflicting statuses, unsafe paths and log substitutions',()=>{
  for(const corrupt of [
    d=>d.rows.push(d.rows[0]),
    d=>d.rows[0].review='unreviewed',
    d=>d.rows[0].challenge='BridgesFurther',
    d=>d.rows[0].statementFile='../../bad',
    d=>d.rows[0].actorId=129682319,
    d=>d.rows[1].score=8,
    d=>d.rows[0].results=['Results.missing'],
    d=>d.sets.BridgesLanglands.checks[3].status='rejected',
    d=>d.sets.BridgesFurther.checks[7].exit=0,
    d=>d.sets.BridgesPCurvature.checks.pop(),
    d=>d.sets.BridgesFurther.checks[7].log='record/check-bridges2/BridgesFurther-con-ron/log',
    d=>d.commit='9924a353b78b2920c20fdf585ae0e302d6206451'
  ]){
    const copy=structuredClone(data)
    corrupt(copy)
    assert.throws(()=>validate(copy))
  }
})
