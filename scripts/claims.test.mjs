// SPDX-License-Identifier: 0BSD
import './bridges.test.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {graph,validateCorpus,forRegistration,forDeclaration,forProfile,scopes,facts,negative,locationOf} from '../docs/claims/model.mjs'

const json=p=>JSON.parse(readFileSync(new URL('../docs/'+p+'.json',import.meta.url),'utf8'))
const input=json('claims/evidence'), registry=json('registrations/registrations')
const d=validateCorpus(json('claims/erdos'),input.corpusRevision)
const all=graph(input,registry)
const p=all.find(r=>r.number===514), c=p.claims.find(c=>c.id==='threshold')
const [wrapper,direct]=c.proofs
const get=(t,axis)=>facts(t).find(x=>x.axis===axis).records
test('514 joins exact versions without conflating targets, claims, records or rankings',()=>{
  assert.equal(all.filter(x=>x.number===514).length,1)
  assert.deepEqual([p.records.length,p.digests.length,p.claims.length,p.artifacts.length],[3,2,8,9])
  assert.equal(p.artifacts.filter(t=>t.card).length,6)
  assert.equal(p.claims.some(x=>x.scope==='full'),false)
  const t=d.problems.find(x=>x.number===514)
  assert.deepEqual([t.status,t.claim,t.label],['claimed','answered','open'])
  assert.deepEqual(t.library.map(i=>d.library[i]).filter(path=>path.includes('/benson_')).map(path=>d.source+'/blob/'+d.revision+'/library/'+path+'.md').sort(),p.digests.slice().sort())
  for(const r of all.flatMap(p=>p.records)){
    const problem=forRegistration(all,r)
    assert.equal(problem.artifacts.filter(t=>t.origin?.record===r).length,r.theoremCount)
    assert.equal(forRegistration(all,{...r,source:null}),undefined)
    assert.equal(forRegistration(all,{...r,version:r.version+1}),undefined)
    assert.equal(forRegistration(all,{...r,source:{...r.source,commit:'0'.repeat(40)}}),undefined)
  }
  assert(!json('registry').libraries.some(l=>l.repo.toLowerCase().includes('plasma-ai/erdos')))
})
test('no transfer of checks between overlapping packages, papers, CI or profiles',()=>{
  assert(get(wrapper,'kernel').length)
  assert.equal(get(direct,'kernel').length,0)
  const path=p.claims.find(x=>x.id==='path')
  for(const axis of ['review','editorial','publication']){
    assert(get(path.related[0],axis).length)
    assert.equal(get(path.proofs[0],axis).length,0)
  }
  const ci=all.flatMap(p=>p.artifacts).find(t=>t.origin?.ci)
  assert.equal(get(ci,'kernel').length,0)
  assert.equal(forProfile(all,129682319).find(x=>x.p===p).claims.length,8)
  assert.equal(forProfile(all,42).length,0)
  const unlinked=structuredClone(input)
  for(const s of Object.values(unlinked.sources))delete s.commitAuthor
  assert.equal(forProfile(graph(unlinked,registry),129682319).length,0)
})
test('declaration joins need repository, path, name, line and revision for an exact match',()=>{
  const h={repo:direct.origin.repo.toLowerCase(),head_sha:direct.origin.rev,path:direct.path,line:direct.line,name:direct.declaration}
  assert.equal(forDeclaration(all,h)[0].exact,true)
  for(const patch of [{line:99},{head_sha:'0'.repeat(40)}])assert.equal(forDeclaration(all,{...h,...patch})[0].exact,false)
  for(const patch of [{path:'CardinalRegistryChallenge.lean'},{repo:'elsewhere/fork'},{name:'exact_cardinal_threshold'}])assert.equal(forDeclaration(all,{...h,...patch}).length,0)
})
test('source-observed applications point into proof bodies and preserve cross-library direction',()=>{
  const bridge=all.find(p=>p.id==='blackwell-compression')
  const t=bridge.claims.find(c=>c.id==='deterministic').proofs[0]
  const e=t.uses[0]
  assert.match(locationOf(t,e.line),/WaveLib\/blob\/[a-f0-9]{40}\/integration\/DecisionBridge.lean#L56$/)
  assert.equal(bridge.claims.find(c=>c.id===e.claim).proofs[0].origin.repo,'Svyable/matheconlib')
  assert(negative(all.find(p=>p.number===460).claims.find(c=>c.id==='proper')))
  assert.deepEqual(Object.keys(scopes).sort(),['alternative','counterexample','full','partial','variant'])
})
test('reject invalid pins, invented axes, imports, citations, dangling or duplicate edges and unsafe links',()=>{
  for(const mutate of [
    x=>x.sources['43'].rev='a'.repeat(40),x=>x.sources['76'].rev='main',
    x=>x.sources['43'].checks[0].axis='peerApprovedByCI',
    x=>x.problems[0].claims.push(x.problems[0].claims[0]),
    x=>x.problems[0].claims[1].proofs.push(x.problems[0].claims[0].proofs[0]),
    x=>x.problems[0].notes[0].url='javascript:alert(1)',
    x=>x.problems[0].claims[0].proofs[0].uses[0].kind='import',
    x=>x.problems[0].claims[0].proofs[0].uses[0].kind='citation',
    x=>x.problems[0].claims[0].proofs[0].uses[0].line=3,
    x=>x.problems.find(p=>p.id==='blackwell-compression').claims[1].proofs[0].uses[0].claim='absent'
  ]){
    const data=structuredClone(input);mutate(data);assert.throws(()=>graph(data,registry))
  }
})
test('bounded corpus coverage, explicit dependency and failure classifications',()=>{
  assert.deepEqual(d.problems.map(x=>x.number),Array.from({length:1221},(_,i)=>i+1))
  assert.equal(d.theory.length,127)
  assert.equal(d.theory.flatMap(x=>x.dependsOn).length,30)
  assert.equal(d.research.filter(x=>x.status==='blocked').length,16)
  assert.equal(d.research.filter(x=>x.status==='mention').length,199)
  assert(d.theory.some(t=>t.status==='refuted'&&t.refutation))
  assert.throws(()=>validateCorpus(d,'f'.repeat(40)))
  const bad=structuredClone(d);bad.theory[0].dependsOn.push('L999999')
  assert.throws(()=>validateCorpus(bad,d.revision))
})

test('460 EPAD report belongs only to the checked part-(ii) proof and late bound',()=>{
  const p=all.find(x=>x.number===460), url='https://erdosproblemaday.com/submission/epfh9h'
  assert.deepEqual(p.claims.map(c=>c.id),['dyadic','late','proper','uncut'])
  for(const id of ['proper','late']){
    const t=p.claims.find(c=>c.id===id).proofs[0]
    assert.equal(t.origin.rev,'5f7c482b35809d8a544e7e65f3c7f34dd342ee48')
    for(const axis of ['statement','kernel','review']) assert.deepEqual(get(t,axis).map(r=>r.url),[url])
    for(const axis of ['editorial','publication']) assert.equal(get(t,axis).length,0)
  }
  for(const id of ['dyadic','uncut']){
    const t=p.claims.find(c=>c.id===id).proofs[0]
    assert(!facts(t).flatMap(r=>r.records).some(r=>r.url===url))
  }
  assert.equal(p.claims.find(c=>c.id==='proper').scope,'counterexample')
  assert.equal(d.problems.find(t=>t.number===460).status,'open')
})
