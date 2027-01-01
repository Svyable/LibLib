// SPDX-License-Identifier: 0BSD
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdir,mkdtemp,readFile,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {coverageReview,publishReview} from './profile-coverage.mjs'

const at='2026-12-30T01:22:40Z',revision='7'.repeat(40)
const project=(repo,key)=>({repo:'Ada/'+repo,sha:key.repeat(40),files:2})
const shard=(repo,key)=>({repo,head_sha:key.repeat(40),proof_assistant:'lean4',formal_files:2})
const manifest={version:2,checked_at_utc:at,total_formal_files:6,lean4_total_files:4,
  shards:[shard('ada/one','a'),shard('ADA/Three','c'),{...shard('Other/Four','d'),proof_assistant:'rocq'}]}
const profiles={meta:{revision,gigaAt:at},account:{id:42,login:'Ada',main:27,place:2,
  giga:{handle:'math',rows:[['Ada/One'],['ada/two']]},
  inventory:{at,owner:42,login:'Ada',scanned:6,eligible:6,omitted:0,complete:true,errors:[],
    projects:[project('One','e'),project('Two','b'),project('Three','c'),project('Four','d'),
      project('Mirror','b'),{...project('Long','9'),sha:'9'.repeat(64)}]}}}

test('separate manifest and profile attributions, group shared revisions, preserve rank and source pins',()=>{
  const before=structuredClone(profiles)
  const r=coverageReview(profiles,manifest)
  assert.deepEqual(profiles,before)
  assert.equal(r.status,'complete')
  assert.deepEqual(r.counts,{both:1,profileOnly:1,manifestOnly:1,neither:3})
  assert.equal(r.revisions.length,5)
  const shared=r.revisions.filter(g=>g.sharedRevision)
  assert.deepEqual(shared.map(g=>g.projects.map(x=>x.repo)),[['Ada/Mirror','Ada/Two'],['Ada/Four']])
  assert.deepEqual(shared[1].manifestNames,['Other/Four'])
  const one=r.revisions.find(g=>g.revision==='e'.repeat(40))
  assert.equal(one.projects[0].manifest.revision,'a'.repeat(40))
  assert.equal(one.projects[0].url,'https://github.com/Ada/One/tree/'+'e'.repeat(40))
  assert.ok(r.profile.url.includes('/'+revision+'/')&&r.manifest.url.includes('/'+revision+'/'))
  before.account.inventory.projects.reverse()
  assert.deepEqual(coverageReview(before,manifest),r)
})

test('invalid or incomplete manifest and mismatched scans cannot imply missing coverage',()=>{
  for(const change of [{version:3},{checked_at_utc:'bad'},{total_formal_files:5},{lean4_total_files:5},
    {shards:manifest.shards.slice(0,2)},{shards:[...manifest.shards,shard('Ada/One','b')]},
    {shards:[shard('test/f','x'),...manifest.shards.slice(1)]}])
    assert.throws(()=>coverageReview(profiles,{...manifest,...change}))
  for(const change of [{owner:999},{projects:[project('..','b')]},
    {projects:[project('One','a'),project('one','b')]},{projects:[{repo:'Other/Test',files:1,sha:revision}]}]){
    const p=structuredClone(profiles)
    Object.assign(p.account.inventory,change)
    assert.throws(()=>coverageReview(p,manifest))
  }
})

test('hold stale or partial inventories apart from complete observations',()=>{
  const p=structuredClone(profiles)
  p.account.inventory.omitted=1
  assert.equal(coverageReview(p,manifest).status,'partial')
  p.account.inventory.stale=true
  assert.equal(coverageReview(p,manifest).status,'stale')
  assert.equal(coverageReview(p,manifest).inventory.complete,false)
})

test('one pinned manifest read, failed refresh removes old comparison and exports no false zero',async t=>{
  const path=await mkdtemp(join(tmpdir(),'liblib-review-'))
  t.after(()=>rm(path,{recursive:true,force:true}))
  await mkdir(join(path,'profiles'))
  const requests=[]
  const valid=await publishReview(path,profiles,async url=>{
    requests.push(url)
    return JSON.stringify(manifest)
  })
  assert.deepEqual(requests,['https://raw.githubusercontent.com/ricfulop/mit-cba-gigalean/'+revision+'/index/manifest.json'])
  assert.equal(valid.status,'complete')
  await publishReview(path,profiles,async()=>{throw Error('network unavailable')})
  assert.deepEqual(JSON.parse(await readFile(join(path,'profiles','coverage-review.json'),'utf8')),
    {schema:1,status:'unavailable'})
})
