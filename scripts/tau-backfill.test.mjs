// SPDX-License-Identifier: 0BSD
import test from 'node:test'
import assert from 'node:assert/strict'
import {backfill,queryFor,parseBatch,tauRepo} from './tau-backfill.mjs'
import {collectRepo,snapshotArtifacts} from './ingest.mjs'
const at='2026-12-30T00:00:00Z',landed='2026-12-29T00:00:00.000Z'
const lib={id:'tauceti',repo:tauRepo,branch:'main'}
const item={title:'A proof',accepted:'b'.repeat(40),commit:'c'.repeat(40),at:landed}
const history={head:'e'.repeat(40),candidates:new Map([[19,item]])}
const raw={number:19,state:'closed',head:{sha:item.accepted},base:{ref:'main'},closed_at:landed,
  merged_at:null,user:{login:'Alice',id:10},title:'[Merged by Bors] - '+item.title}
const old={lastTraversalAt:landed,unresolvedExternalIds:[19,31],unresolvedBors:2}
const job={lib,tauHistory:history,previous:old,observedAt:at,readPage:async()=>[]}

test('queue candidates join historical author observations and retain missing markers',async()=>{
  const {records,coverage}=await collectRepo({...job,readQueue:async ids=>{
    assert.deepEqual(ids,[19])
    return {rows:[raw]}
  }})
  assert.equal(coverage.status,'partial')
  assert.equal(coverage.queueScan.matched,1)
  assert.deepEqual(coverage.unresolvedExternalIds,[31])
  assert.equal(records[0].actorId,10)
  assert.equal(records[0].mergeCommit,item.commit)
  assert.equal(records[0].mergeEvidence,'tauceti-queue')
  const {summary,history:h}=snapshotArtifacts({libraries:[lib]},records,[coverage],at)
  assert.equal(summary.libraries[0].canonicalCount,1)
  assert.equal(summary.libraries[0].nativeCount,0)
  assert.deepEqual(h.entries['library:tauceti'].all.points[0].slice(-2),[0,1])
  const replacement={...raw,merged_at:landed,merge_commit_sha:'d'.repeat(40)}
  const again=await collectRepo({...job,prior:records,previous:coverage,readPage:async()=>[replacement]})
  assert.equal(again.records.length,1)
  assert.equal(again.records[0].mergeEvidence,'github-native')
  const conflict=await collectRepo({...job,prior:records,previous:coverage,
    readPage:async()=>[{...raw,head:{sha:'f'.repeat(40)}}]})
  assert.equal(conflict.records.length,0)
  assert.deepEqual(conflict.coverage.unresolvedExternalIds,[19,31])
  const missing=await collectRepo({...job,prior:records,previous:coverage,tauHistory:null})
  assert.equal(missing.records.length,1)
  assert.equal(missing.coverage.status,'partial')
  const invalid=await collectRepo({...job,prior:records,previous:coverage,tauHistory:{...history,candidates:new Map()}})
  assert.equal(invalid.records.length,0)
  assert.deepEqual(invalid.coverage.unresolvedExternalIds,[19,31])
})
test('a marker without a verified actor and head does not pass',async()=>{
  for(const patch of [{user:null},{user:{id:1,login:'ghost'}},{user:{id:0,login:'X'}},{head:{sha:'f'.repeat(40)}}]){
    const r=await collectRepo({...job,readPage:async()=>[{...raw,...patch}]})
    assert.equal(r.records.length,0)
    assert.equal(r.coverage.unresolvedBors,2)
  }
})
test('GraphQL joins require a unique fixed numeric key and exact repository',()=>{
  const pr={number:19,state:'CLOSED',mergedAt:null,closedAt:landed,baseRefName:'main',headRefOid:item.accepted,
    author:{__typename:'User',login:'Alice',databaseId:10},title:raw.title}
  const response={data:{repository:{nameWithOwner:tauRepo,p19:pr}}}
  assert.equal(parseBatch(response,[19])[0].user.id,10)
  assert.match(queryFor([19]),/p19:pullRequest/)
  assert.throws(()=>queryFor([19,'20']))
  assert.throws(()=>queryFor([19,19]))
  assert.throws(()=>parseBatch({...response,errors:[{}]},[19]))
  assert.throws(()=>parseBatch(response,[21]))
  assert.throws(()=>parseBatch({data:{repository:{nameWithOwner:'X/Y',p19:pr}}},[19]))
  pr.author.__typename='Bot'
  assert.deepEqual(parseBatch(response,[19]),[])
})
test('a partial queue scan resumes after the last complete batch only',async()=>{
  const pending=new Set(Array.from({length:100},(_,i)=>i+1))
  const run={unresolved:pending,history:{candidates:new Map([...pending].map(n=>[n,item]))},observedAt:at,accept:()=>false}
  const first=await backfill({...run,readBatch:async()=>({rows:[],remaining:30})})
  assert.equal(first.checked,80)
  assert.equal(first.before,21)
  const failed=await backfill({...run,previous:{queueScan:first},readBatch:async()=>{throw Error('fixture')}})
  assert.equal(failed.before,21)
  const last=await backfill({...run,previous:{queueScan:failed},readBatch:async ids=>{
    assert.equal(ids[0],20)
    return {rows:[]}
  }})
  assert.equal(last.checked,20)
  assert.equal(last.finishedAt,at)
  assert.equal((await backfill({...run,previous:{queueScan:last}})).batches,0)
})
