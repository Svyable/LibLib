// SPDX-License-Identifier: 0BSD
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pathOK} from './census.mjs'

const read = name => JSON.parse(readFileSync(new URL('../docs/'+name+'.json', import.meta.url)))
const batch = read('registry').libraries.filter(lib => lib.intakeProbe)
const survey = new Map(read('census/github').rows.map(([id,repo]) => [repo,String(id)]))
const packages = new Map(read('census/reservoir').rows.map(([repo,,,,,node]) => [repo.toLowerCase(),node]))
const oid = /^[0-9a-f]{40}$/

function check(lib) {
  const probe = lib.intakeProbe
  assert.equal(lib.role,'primary')
  assert.equal(lib.visibility,'public')
  for (const flag of ['fork','archived','disabled']) assert.equal(lib[flag],false)
  assert.equal(lib.githubRepositoryId,survey.get(lib.repo))
  assert.match(lib.githubNodeId,/^R_[\w-]+$/)
  const node = packages.get(lib.repo.toLowerCase())
  if (node) assert.equal(lib.githubNodeId,node)
  assert.match(lib.head,oid)
  assert(lib.branch && Number.isFinite(Date.parse(lib.observedAt)))
  assert.equal(lib.identitySource,'https://api.github.com/repos/'+lib.repo)
  assert.equal(lib.source,'https://github.com/'+lib.repo+'/tree/'+lib.head)
  assert(Number.isFinite(Date.parse(probe.observedAt)))
  assert(Number.isSafeInteger(probe.closedPullRequests) && probe.closedPullRequests>0)
  const search = 'https://api.github.com/search/issues?q=is%3Apr+is%3Aclosed+repo%3A'+encodeURIComponent(lib.repo)+'&per_page=1'
  assert([lib.identitySource+'/pulls?state=closed&per_page=1',search].includes(probe.url))
  assert(Number.isSafeInteger(probe.leanFiles) && probe.leanFiles>=10)
  assert(pathOK(probe.leanPath))
  assert(!/(^|\/)(\.lake|build|vendor|vendored|node_modules|deps|third_party|\.git|packages|\.cache|\.elan)\//i.test(probe.leanPath))
  assert.match(probe.blob,oid)
  assert.notEqual(probe.blob,'e69de29bb2d1d6434b8b29ae775ad8c2e48c5391')
}

test('verify project identities, pinned Lean evidence and collection costs',()=>{
  batch.forEach(check)
  assert.equal(batch.length,83)
  assert.equal(new Set(batch.map(lib=>lib.repo.split('/')[0].toLowerCase())).size,74)
  assert.equal(batch.filter(lib=>packages.has(lib.repo.toLowerCase())).length,60)
  const probes = batch.map(lib=>lib.intakeProbe)
  assert.equal(probes.filter(p=>p.url.includes('/search/issues')).length,37)
  assert.equal(probes.reduce((n,p)=>n+p.leanFiles,0),737831)
  assert.equal(probes.reduce((n,p)=>n+p.closedPullRequests,0),19231)
  const pages = probes.reduce((n,p)=>n+1+Math.floor(p.closedPullRequests/100),0)
  assert.equal(pages,252)
  assert(pages<=260)
})

test('reject substituted identities, probe URLs, build files and missing pins',()=>{
  const [a,b] = batch
  assert.throws(()=>check({...a,githubRepositoryId:b.githubRepositoryId}))
  for (const changed of [{url:b.intakeProbe.url},{leanPath:'../Other.lean'},
    {leanPath:'.lake/packages/foo/Foo.lean'},{leanPath:'lakefile.lean'},{blob:'HEAD'},{closedPullRequests:0}])
    assert.throws(()=>check({...a,intakeProbe:{...a.intakeProbe,...changed}}))
})
