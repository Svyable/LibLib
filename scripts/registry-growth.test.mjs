// SPDX-License-Identifier: 0BSD
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pathOK} from './census.mjs'
import {validateRegistry} from './ingest.mjs'

const read=name=>JSON.parse(readFileSync(new URL('../docs/'+name+'.json',import.meta.url)))
const survey=new Map(read('census/github').rows.map(([id,repo])=>[repo.toLowerCase(),String(id)]))
const packages=new Map(read('census/reservoir').rows.map(([repo,,,,,node])=>[repo.toLowerCase(),node]))
const inventory=new Set(read('search/projects').map(([name])=>name.toLowerCase()))
const registry=read('registry')
const group=registry.libraries.filter(r=>r.growthProbe)
const empty='e69de29bb2d1d6434b8b29ae775ad8c2e48c5391'
const validId=n=>Number.isSafeInteger(n)&&n>0
const sha=x=>/^[0-9a-f]{40}$/.test(x)&&x!==empty
function validate(r) {
  const p=r.growthProbe, name=r.repo.toLowerCase()
  assert(inventory.has(name))
  assert.equal(r.role,'primary')
  assert.equal(r.visibility,'public')
  for(const k of ['archived','disabled','fork'])assert.equal(r[k],false)
  assert.match(r.githubRepositoryId,/^[1-9]\d*$/)
  if(!/^R_[\w-]+$/.test(r.githubNodeId))assert.equal(Buffer.from(r.githubNodeId,'base64').toString(),'010:Repository'+r.githubRepositoryId)
  if(survey.has(name))assert.equal(r.githubRepositoryId,survey.get(name))
  if(packages.has(name))assert.equal(r.githubNodeId,packages.get(name))
  assert(r.branch && sha(r.head))
  assert.equal(r.identitySource,'https://api.github.com/repos/'+r.repo)
  assert.equal(r.source,'https://github.com/'+r.repo+'/tree/'+r.head)
  assert.equal(p.url,r.identitySource+'/pulls?state=closed&per_page=20&sort=updated&direction=desc')
  assert.equal(r.observedAt,p.observedAt)
  assert(Number.isFinite(Date.parse(p.observedAt)))
  assert.match(p.sha256,/^[a-f0-9]{64}$/)
  assert(validId(p.closedUpperBound))
  assert.equal(p.coldPageEstimate,1+Math.floor(p.closedUpperBound/100))
  assert(sha(p.blob)&&sha(p.toolchainBlob))
  assert.match(p.toolchain,/^leanprover\/lean4:(?:v4\.[\w.-]+|nightly-\d{4}-\d\d-\d\d)$/)
  assert(pathOK(p.leanPath))
  assert(!/(^|\/)(\.lake|\.git|\.cache|\.elan|node_modules|vendor|vendored|third_party|build|deps|packages|_build|lake_packages|test|tests|benchmarks?|examples?|archive|scratch|generated)\//i.test(p.leanPath))
  assert(validId(p.leanFiles))
  assert(p.mergedAuthors.length>0&&p.mergedAuthors.length<=Math.min(20,p.closedUpperBound))
  const authors=new Set(),numbers=new Set()
  for(const m of p.mergedAuthors) {
    assert(validId(m.author)&&m.author!==129682319&&!authors.has(m.author))
    assert(validId(m.number)&&!numbers.has(m.number))
    assert(Date.parse(m.mergedAt)<=Date.parse(p.observedAt))
    assert.equal(m.baseRepositoryId,r.githubRepositoryId)
    assert(sha(m.mergeCommit)&&sha(m.head))
    assert.equal(typeof m.newPrimary,'boolean')
    assert.equal(typeof m.newAccount,'boolean')
    assert(!m.newAccount||m.newPrimary)
    authors.add(m.author)
    numbers.add(m.number)
  }
}

test('public primary intake has distinct stable IDs, pinned Lean evidence and actual merge samples',()=>{
  validateRegistry(registry)
  const ids=registry.libraries.flatMap(r=>r.githubRepositoryId?[r.githubRepositoryId]:[])
  assert.equal(new Set(ids).size,ids.length)
  const members=new Map()
  for(const r of group) {
    validate(r)
    for(const m of r.growthProbe.mergedAuthors) {
      const flags=[m.newAccount,m.newPrimary]
      if(members.has(m.author))assert.deepEqual(members.get(m.author),flags)
      members.set(m.author,flags)
    }
  }
  const pages=group.reduce((n,r)=>n+r.growthProbe.coldPageEstimate,0)
  assert(pages<=180)
  assert.deepEqual([group.length,pages,members.size,...[0,1].map(i=>[...members.values()].filter(f=>f[i]).length)],[40, 179, 114, 49, 54])
})

test('reject ambiguous source evidence, missing merges and duplicate author inflation',()=>{
  const [r]=group,p=r.growthProbe,m=p.mergedAuthors[0]
  assert.throws(()=>validate({...r,fork:true}))
  for(const change of [{blob:'main'},{leanPath:'../Example.lean'},{leanPath:'.lake/packages/Foo.lean'},
    {toolchainBlob:empty},{coldPageEstimate:0},{mergedAuthors:[]},{mergedAuthors:[m,m]},
    {mergedAuthors:[{...m,baseRepositoryId:'1'}]},{mergedAuthors:[{...m,mergedAt:null}]}])
    assert.throws(()=>validate({...r,growthProbe:{...p,...change}}))
})
