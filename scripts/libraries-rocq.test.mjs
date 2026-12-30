// SPDX-License-Identifier: 0BSD
import assert from 'node:assert/strict'
import test from 'node:test'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

const bytes=readFileSync(new URL('../docs/libraries/rocq.json',import.meta.url))
const archive=JSON.parse(bytes)

test('Rocq released archive counts manifests by case-sensitive package ID',()=>{
  assert.equal(createHash('sha256').update(bytes).digest('hex'),
    '5b4a8e7b2ccb069e3bef82a12e28fab95ec252a57a5133c1a9f550c67f3513de')
  assert.equal(archive.source,'https://github.com/rocq-prover/opam')
  assert.equal(archive.revision,'39ff49be3a18fbb4e1b482004f793b3d7c026a0d')
  assert.equal(archive.at,'2026-12-18T22:17:46+01:00')
  const ids=new Map(),repos=new Set(),topics=new Set()
  let versions=0,linked=0,categorized=0
  for(const row of archive.rows){
    assert.equal(row.length,4)
    const [id,n,repo,tags]=row
    assert.match(id,/^[A-Za-z0-9_-]+$/)
    assert(!ids.has(id))
    ids.set(id,repo)
    assert(Number.isSafeInteger(n)&&n>0)
    versions+=n
    if(repo!==null){
      assert.match(repo,/^[a-zA-Z0-9-]+\/[a-zA-Z0-9_-][a-zA-Z0-9._-]*$/)
      assert(!repo.endsWith('.git'))
      repos.add(repo.toLowerCase())
      linked++
    }
    assert.deepEqual(tags,[...new Set(tags)].sort())
    tags.forEach(t=>{assert.match(t,/^[A-Za-z /]+$/);topics.add(t)})
    if(tags.length)categorized++
  }
  assert.deepEqual([ids.size,versions,linked,repos.size,categorized,topics.size],[616,3739,497,376,379,57])
  // Historical names, branch fragments, transfers, non-GitHub and nested paths.
  assert.equal(ids.get('rocq-mathcomp-hollight-real-with-N'),'Deducteam/mathcomp-hollight-real-with-N')
  for(const name of ['coq-equations','rocq-equations'])assert.equal(ids.get(name),'mattam82/Coq-Equations')
  for(const name of ['coq-aac-tactics','coq-iris','coq-jsast'])assert.equal(ids.get(name),null)
})

if(process.env.ROCQ_OPAM)test('replay the Rocq projection from pinned Git objects',()=>{
  const script=fileURLToPath(new URL('./libraries-rocq.py',import.meta.url))
  assert.deepEqual(execFileSync('python3',['-B',script,process.env.ROCQ_OPAM]),bytes)
})
