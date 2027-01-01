// SPDX-License-Identifier: 0BSD
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {validateRegistry} from './ingest.mjs'

const read=name=>JSON.parse(readFileSync(new URL('../docs/'+name+'.json',import.meta.url)))
const registry=read('registry')
const reservoir=read('recon/reservoir-cohort-500')
const observed=new Map(reservoir.extension.trackedIdentities.map(r=>[r.repo,r.githubRepositoryId]))
const packages=new Map(reservoir.libraries.map(r=>[r.sourceId,r.repo.toLowerCase()]))
const staged=new Map(reservoir.extension.stagedIdentities.map(r=>[r.repo,r.githubRepositoryId]))
const cohort=registry.libraries.filter(r=>r.historyProbe)

function validate(rows){
  validateRegistry({schemaVersion:1,libraries:rows})
  const ids=new Set(),nodes=new Set()
  for(const r of rows){
    const id=r.githubRepositoryId||observed.get(r.repo)
    assert.match(id,/^[1-9]\d*$/)
    assert(!ids.has(id),'Duplicate GitHub repository ID')
    ids.add(id)
    if(r.githubNodeId){
      assert(!nodes.has(r.githubNodeId),'Duplicate GitHub node')
      nodes.add(r.githubNodeId)
    }
    if(!r.historyProbe)continue
    assert(r.githubNodeId)
    if(packages.has(r.githubNodeId))assert.equal(packages.get(r.githubNodeId),r.repo.toLowerCase())
    assert.equal(r.role,'primary')
    assert.equal(r.visibility,'public')
    for(const flag of ['fork','archived','disabled'])assert.equal(r[flag],false)
    assert.match(r.head,/^[0-9a-f]{40}$/)
    assert(r.branch&&Number.isFinite(Date.parse(r.observedAt)))
    assert.equal(r.identitySource,'https://api.github.com/repos/'+r.repo)
    assert.equal(r.source,'https://github.com/'+r.repo+'/tree/'+r.head)
    const probe=r.historyProbe
    assert.equal(probe.url,r.identitySource+'/pulls?state=closed&per_page=1')
    assert(Number.isSafeInteger(probe.closedPullRequests)&&probe.closedPullRequests>0)
    if(probe.selection==='staged')assert.equal(staged.get(r.repo),id)
    else assert.equal(probe.selection,'curated')
  }
}

test('new public project IDs, source pins and bounded capacity probes',()=>{
  validate(registry.libraries)
  assert.equal(cohort.length,56)
  assert.equal(cohort.filter(r=>r.historyProbe.selection==='staged').length,25)
  assert.equal(new Set(cohort.map(r=>r.repo.split('/')[0].toLowerCase())).size,40)
  assert.equal(cohort.filter(r=>packages.has(r.githubNodeId)).length,38)
  assert.equal(cohort.reduce((sum,r)=>sum+r.historyProbe.closedPullRequests,0),42293)
  const pages=cohort.reduce((sum,r)=>sum+1+Math.floor(r.historyProbe.closedPullRequests/100),0)
  assert.equal(pages,457)
})

test('reject an alias collision, a fork, a mutable pin and a bad history probe',()=>{
  const [a,b]=cohort
  assert.throws(()=>validate([a,{...b,githubRepositoryId:a.githubRepositoryId}]),/Duplicate GitHub repository ID/)
  for(const altered of [{fork:true},{source:'https://github.com/'+a.repo+'/tree/main'},
    {historyProbe:{...a.historyProbe,closedPullRequests:-1}}])assert.throws(()=>validate([{...a,...altered}]))
})
