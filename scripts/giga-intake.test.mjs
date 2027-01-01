// SPDX-License-Identifier: 0BSD
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {validateRegistry} from './ingest.mjs'
import {pathOK} from './census.mjs'
const read=n=>JSON.parse(readFileSync(new URL('../docs/'+n+'.json',import.meta.url),'utf8'))
const registry=read('registry'),data=read('census/giga-intake'),prior=read('census/contributor-intake')
const survey=new Map(read('census/github').rows.map(([id,repo])=>[repo,id]))
const packages=new Map(read('census/reservoir').rows.map(([repo,,,,,node])=>[repo.toLowerCase(),node]))
const sha=/^[0-9a-f]{40}$/,digest=/^[0-9a-f]{64}$/
const positive=n=>Number.isSafeInteger(n)&&n>0
const date=x=>Number.isFinite(Date.parse(x))
function validate(d,reg){
  validateRegistry(reg)
  assert.equal(d.schema,1);assert.match(d.credit,/^none;/)
  assert.match(d.baseRegistry.commit,sha);assert.equal(d.baseRegistry.tracked,222)
  assert.match(d.discovery.gigaRevision,sha);assert.match(d.discovery.finderSha256,digest)
  assert.equal(d.discovery.arthurOwnerRows,64);assert.equal(d.discovery.arthurRowsWithTrackedMergeMetrics,0)
  assert.equal(d.comparison.baselineSha256,prior.baseline.sha256)
  assert.equal(d.comparison.baselineAt,prior.baseline.observedAt)
  assert.equal(d.comparison.baselineAccounts,prior.baseline.accounts)
  assert.equal(d.comparison.baselinePrimaryAuthors,prior.baseline.primaryAuthors)
  assert.match(d.comparison.postIntakeBaseline.sha256,digest);assert(date(d.comparison.postIntakeBaseline.at))
  assert.equal(d.comparison.postIntakeBaseline.trackedRepositories,d.baseRegistry.tracked)
  assert(d.comparison.postIntakeBaseline.primaryAuthors<=d.comparison.postIntakeBaseline.accounts)
  const previous=new Map(prior.sampleMembership.map(m=>[m.id,m]))
  const member=new Map()
  for(const m of d.sampleMembership){
    assert(positive(m.id)&&!member.has(m.id)&&typeof m.baselineIndex==='boolean'&&typeof m.baselinePrimary==='boolean')
    assert(!m.baselinePrimary||m.baselineIndex)
    assert(typeof m.postIntakeIndex==='boolean'&&typeof m.postIntakePrimary==='boolean')
    assert(!m.postIntakePrimary||m.postIntakeIndex)
    assert.equal(m.inPreviousIntakeSample,previous.has(m.id))
    if(previous.has(m.id)){
      assert.equal(m.baselineIndex,previous.get(m.id).inBaselineIndex)
      assert.equal(m.baselinePrimary,previous.get(m.id).inBaselinePrimary)
    }
    member.set(m.id,m)
  }
  const added=reg.libraries.filter(r=>r.gigaIntakeProbe),byRepo=new Map(added.map(r=>[r.repo,r]))
  assert.equal(added.length,d.selected.length)
  const allIds=new Set(reg.libraries.filter(r=>r.githubRepositoryId).map(r=>r.githubRepositoryId))
  assert.equal(allIds.size,reg.libraries.filter(r=>r.githubRepositoryId).length)
  const ids=new Set(),authors=new Set();let merges=0,budget=0,standalone=0,collab=0
  for(const s of d.selected){
    const r=s.repository,p=s.source,g=s.giga,l=byRepo.get(s.repo)
    assert(l&&positive(r.id)&&!ids.has(r.id));ids.add(r.id)
    assert.equal(l.githubRepositoryId,String(r.id));assert.equal(l.githubNodeId,r.nodeId)
    assert.equal(packages.get(s.repo.toLowerCase()),r.nodeId)
    assert.equal(l.role,'primary');assert.equal(l.visibility,'public');assert.equal(r.visibility,'public')
    for(const k of ['fork','archived','disabled']){assert.equal(r[k],false);assert.equal(l[k],false)}
    assert.equal(l.branch,r.defaultBranch);assert.equal(l.branch,p.branch);assert.equal(l.head,p.head);assert.match(p.head,sha)
    const api='https://api.github.com/repos/'+s.repo,gh='https://github.com/'+s.repo
    assert.equal(r.metadataURL,api);assert.equal(l.identitySource,api);assert.equal(l.source,gh+'/tree/'+p.head)
    assert.equal(p.repo,s.repo);assert.match(p.toolchain,/^leanprover\/lean4:v4\.[\w.-]+$/)
    assert.match(p.toolchainBlob,sha);assert.notEqual(p.toolchainBlob,'e69de29bb2d1d6434b8b29ae775ad8c2e48c5391')
    assert(pathOK(p.leanPath));assert.match(p.blob,sha);assert.notEqual(p.blob,'e69de29bb2d1d6434b8b29ae775ad8c2e48c5391')
    assert(date(s.observedAt))
    assert.equal(g.lang,'lean4');assert.match(g.sha,sha);assert(positive(g.files));assert.equal(g.merges,null);assert.equal(g.authors,null)
    assert.equal(g.finderURL,'https://svyable.github.io/LibLib/finder/?repo='+encodeURIComponent(s.repo))
    const probe=l.gigaIntakeProbe
    assert.equal(probe.selection,s.selection);assert.equal(probe.gigaPin,g.sha);assert.equal(probe.gigaReportedFiles,g.files)
    for(const k of ['leanPath','blob','toolchain','toolchainBlob'])assert.equal(probe[k],p[k])
    assert.equal(s.sampleURL,api+'/pulls?state=closed&per_page=20&sort=updated&direction=desc')
    assert(Number.isSafeInteger(s.sampleRows)&&s.sampleRows>=0&&s.sampleRows<=20)
    assert.equal(s.sampleRows,s.rows.length+s.excluded.unmerged+s.excluded.botOrPlaceholder)
    const countURL='https://api.github.com/search/issues?q=is%3Apr+is%3Aclosed+repo%3A'+encodeURIComponent(s.repo)+'&per_page=1'
    assert.equal(s.closedCount.url,countURL);assert.equal(s.closedCount.incomplete,false);assert(Number.isSafeInteger(s.closedCount.total)&&s.closedCount.total>=s.sampleRows)
    assert.equal(probe.closedPullRequestsIndexed,s.closedCount.total)
    assert.equal(s.coldPageEstimate,1+Math.floor(s.closedCount.total/100));assert.equal(probe.coldPageEstimate,s.coldPageEstimate);budget+=s.coldPageEstimate
    const scoped=new Set(),prNumbers=new Set()
    for(const x of s.rows){
      assert(positive(x.number)&&!prNumbers.has(x.number));prNumbers.add(x.number)
      assert.equal(x.baseRepositoryId,r.id);assert.equal(x.url,gh+'/pull/'+x.number)
      assert.equal(x.authorType,'User');assert.match(x.authorLogin,/^[A-Za-z0-9-]{1,39}$/)
      assert(positive(x.authorId)&&x.authorId!==129682319&&member.has(x.authorId))
      assert(!['svyable','ghost','web-flow','github-actions','dependabot'].includes(x.authorLogin.toLowerCase()))
      assert(date(x.mergedAt)&&Date.parse(x.mergedAt)<=Date.parse(s.observedAt));assert.match(x.head,sha);assert.match(x.mergeCommit,sha)
      scoped.add(x.authorId);authors.add(x.authorId)
    }
    assert.equal(probe.distinctSampledMergedAuthors,scoped.size)
    if(s.selection==='explicit-requested-standalone'){
      assert.equal(s.repo,'Arthur742Ramos/Metatheory');assert.equal(survey.get(s.repo),r.id)
      assert.equal(scoped.size,1);assert.equal(s.rows.length,4);standalone++
    }else{
      assert.equal(s.selection,'independent-multi-author')
      assert(!survey.has(s.repo),'Giga-only discovery lead should not be conflated with surveyed intake')
      assert(scoped.size>=2);collab++
    }
    merges+=s.rows.length
  }
  assert.equal(authors.size,member.size)
  assert.deepEqual(d.totals,{projects:added.length,explicitStandalone:standalone,collaborativeSampleProjects:collab,sampledMergedReceipts:merges,
    distinctSampledEligibleAuthorIds:authors.size,absentFromDatedBaselineIndex:[...member.values()].filter(x=>!x.baselineIndex).length,
    absentFromDatedBaselinePrimary:[...member.values()].filter(x=>!x.baselinePrimary).length,
    overlapPreviousIntakeSample:[...member.values()].filter(x=>x.inPreviousIntakeSample).length,coldPageEstimate:budget,
    absentFromPostIntakeIndex:[...member.values()].filter(x=>!x.postIntakeIndex).length,
    absentFromPostIntakePrimary:[...member.values()].filter(x=>!x.postIntakePrimary).length})
  assert(budget<=260)
}
test('GigaLean discovery intake and explicit Metatheory standalone exception',()=>{
  validate(data,registry)
  assert.deepEqual(data.totals,{projects:3,explicitStandalone:1,collaborativeSampleProjects:2,sampledMergedReceipts:41,distinctSampledEligibleAuthorIds:12,absentFromDatedBaselineIndex:4,absentFromDatedBaselinePrimary:5,overlapPreviousIntakeSample:1,coldPageEstimate:7,absentFromPostIntakeIndex:4,absentFromPostIntakePrimary:5})
})
test('reject standalone misclassification, forged native receipt and conflated Giga source pin',()=>{
  for(const mutate of [
    d=>{d.selected[0].selection='independent-multi-author'},
    d=>{d.selected[1].repository.fork=true},
    d=>{d.selected[0].rows[0].mergedAt=null},
    d=>{d.selected[0].giga.sha=d.selected[0].source.head},
    d=>{d.sampleMembership[0].inPreviousIntakeSample=true},
    d=>{d.selected[2].closedCount.incomplete=true}
  ]){const d=structuredClone(data);mutate(d);assert.throws(()=>validate(d,registry))}
})
