// SPDX-License-Identifier: 0BSD
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {validate,summary,select,artifactURL,repo,revision} from './model.mjs'
const data=validate(JSON.parse(readFileSync(new URL('snapshot.json',import.meta.url),'utf8')))
test('eleven exact challenges, not 88 separate theorem claims',()=>{
 assert.deepEqual(summary(data),{challengeFiles:11,lines:4598,checks:88,passes:88})
 assert.equal(data.reportContext.liblibFreshReplay,false)
 assert.equal(data.reportContext.classicalSemanticEquivalence,'not-assessed')
 assert.equal(data.reportContext.glnSemanticEquivalence,'not-assessed')
 assert.deepEqual(data.checks.map(c=>c.kind),['artifact preparation','statement/axiom comparison and kernel','statement comparison and kernel','statement comparison and kernel','export kernel check','export kernel check','export kernel check','export kernel check'])
})
test('stable search, exact id and deduplicated summaries',()=>{
 const rows=select(data,'Bloch Kato')
 assert.equal(rows.length,1);assert.equal(rows[0].id,'BlochKato')
 assert.deepEqual(summary(data,[rows[0],rows[0]]),{challengeFiles:1,lines:661,checks:8,passes:8})
 assert.equal(select(data,'','WeightMonodromy').length,1)
 assert.equal(select(data,'????').length,0)
 assert.equal(select(data,'does not exist').length,0)
 assert.equal(select(data,'','absent').length,0)
})
test('source links retain exact revision, statement/config/solution identity',()=>{
 for(const e of data.entries)for(const k of ['challenge','configuration','solution']){
  const url=artifactURL(e,k);assert(url.startsWith('https://github.com/'+repo+'/blob/'+revision+'/'))
  assert(url.includes(e[k].path));assert.equal(url.includes('#L'),k!=='configuration')
 }
 const bad=structuredClone(data.entries[0]);bad.challenge.path='../../other';assert.throws(()=>artifactURL(bad,'challenge'))
})
test('fail closed on stale pins, source substitutions, false semantic review, invented credit or duplicate check',()=>{
 const cases=[
  d=>d.source.revision='0'.repeat(40),
  d=>d.entries[0].challenge.blob='0'.repeat(40),
  d=>d.entries[0].configuration.path='lean/not-the-config.json',
  d=>d.entries[0].solution.line++,
  d=>d.entries[0].semanticEquivalence='proved',
  d=>d.entries[0].actorId=129682319,
  d=>d.entries[0].reportedChecks.push(d.entries[0].reportedChecks[0]),
  d=>d.entries[0].reportedChecks[0].status='no-verdict',
  d=>{d.entries[1]=d.entries[0]},
  d=>d.reportContext.liblibFreshReplay=true,
  d=>d.reportContext.reportedPasses=89,
  d=>d.reportContext.glnSemanticEquivalence='reviewed',
 ]
 for(const change of cases){const d=structuredClone(data);change(d);assert.throws(()=>validate(d))}
})
