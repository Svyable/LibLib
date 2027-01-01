// SPDX-License-Identifier: 0BSD
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {validateRegistry} from './ingest.mjs'
import {pathOK} from './census.mjs'
const read=n=>JSON.parse(readFileSync(new URL('../docs/'+n+'.json',import.meta.url),'utf8'))
const registry=read('registry'),receipt=read('census/contributor-intake')
const survey=new Map(read('census/github').rows.map(([id,repo,owner])=>[repo,{id,owner}]))
const observed=new Map(read('recon/reservoir-cohort-500').extension.trackedIdentities.map(r=>[r.repo,String(r.githubRepositoryId)]))
const reservoir=new Map(read('census/reservoir').rows.map(([repo,,,,,node])=>[repo.toLowerCase(),node]))
const positive=n=>Number.isSafeInteger(n)&&n>0
const sha=/^[0-9a-f]{40}$/,digest=/^[0-9a-f]{64}$/
const date=x=>Number.isFinite(Date.parse(x))

function validate(d,reg){
  validateRegistry(reg)
  assert.equal(d.schema,1)
  assert.match(d.credit,/^none;/)
  assert.equal(d.pageBudget,260)
  assert.equal(d.baseline.url,'https://svyable.github.io/LibLib/profiles/index.json')
  assert.match(d.baseline.sha256,digest)
  assert(date(d.baseline.observedAt))
  assert(d.baseline.primaryAuthors<=d.baseline.accounts)
  const indexed=new Map(),allIds=new Set(),allNodes=new Set()
  for(const lib of reg.libraries){
    const id=String(lib.githubRepositoryId??observed.get(lib.repo)??survey.get(lib.repo)?.id)
    assert.match(id,/^[1-9]\d*$/)
    assert(!allIds.has(id),'Duplicate registry numeric repository identity')
    allIds.add(id)
    if(lib.githubNodeId){assert(!allNodes.has(lib.githubNodeId),'Duplicate registry node identity');allNodes.add(lib.githubNodeId)}
    if(lib.contributorProbe)indexed.set(lib.repo,lib)
  }
  assert.equal(indexed.size,d.selected.length)
  const members=new Map()
  for(const x of d.sampleMembership){
    assert(positive(x.id)&&!members.has(x.id)&&typeof x.inBaselineIndex==='boolean'&&typeof x.inBaselinePrimary==='boolean')
    assert(!x.inBaselinePrimary||x.inBaselineIndex)
    members.set(x.id,x)
  }
  const seenAuthors=new Set(),selectedRepoIds=new Set(),seenRepos=new Set()
  let budget=0,mergeRows=0,packageCount=0
  for(const s of d.selected){
    const lib=indexed.get(s.repo),rp=s.repository,p=s.source
    assert(lib,'Missing registry addition')
    assert(!seenRepos.has(s.repo.toLowerCase())&&!selectedRepoIds.has(s.repositoryId))
    seenRepos.add(s.repo.toLowerCase());selectedRepoIds.add(s.repositoryId)
    assert.equal(survey.get(s.repo)?.id,s.repositoryId)
    assert.equal(survey.get(s.repo)?.owner,s.ownerId)
    assert.equal(String(s.repositoryId),lib.githubRepositoryId)
    assert.equal(lib.githubNodeId,rp.nodeId)
    assert.match(rp.nodeId,/^R_[\w-]+$/)
    assert.equal(rp.reservoirNodeId??null,reservoir.get(s.repo.toLowerCase())??null)
    if(rp.reservoirNodeId){packageCount++;assert.equal(rp.reservoirNodeId,rp.nodeId)}
    assert.equal(lib.role,'primary');assert.equal(lib.visibility,'public')
    for(const k of ['fork','archived','disabled'])assert.equal(lib[k],false)
    assert.equal(rp.public,true);for(const k of ['fork','archived','disabled'])assert.equal(rp[k],false)
    const api='https://api.github.com/repos/'+s.repo,gh='https://github.com/'+s.repo
    assert.equal(rp.metadataURL,api);assert.equal(lib.identitySource,api)
    assert.match(rp.metadataResponseSha256,digest);assert(date(rp.metadataObservedAt))
    assert.equal(lib.branch,rp.defaultBranch);assert.equal(lib.branch,p.branch)
    assert.equal(p.repo,s.repo);assert.equal(lib.head,p.head);assert.match(p.head,sha)
    assert.equal(lib.source,gh+'/tree/'+p.head)
    assert.equal(p.toolchainURL,gh+'/blob/'+p.head+'/lean-toolchain')
    assert.match(p.toolchain,/^leanprover\/lean4:(?:v4\.[\w.-]+|nightly-\d{4}-\d\d-\d\d)$/)
    assert.match(p.toolchainBlob,sha);assert.notEqual(p.toolchainBlob,'e69de29bb2d1d6434b8b29ae775ad8c2e48c5391')
    assert(pathOK(p.leanPath));assert(!/(^|\/)(\.lake|build|vendor|vendored|node_modules|deps|third_party|\.git|packages|\.cache|\.elan)\//i.test(p.leanPath))
    assert.equal(p.leanURL,gh+'/blob/'+p.head+'/'+p.leanPath)
    assert.match(p.blob,sha);assert.notEqual(p.blob,'e69de29bb2d1d6434b8b29ae775ad8c2e48c5391')
    assert(date(p.observedAt));assert.match(s.gigaHead,sha);assert(Number.isSafeInteger(s.gigaFiles)&&s.gigaFiles>=10)
    const probe=lib.contributorProbe
    for(const k of ['leanPath','blob','toolchain','toolchainBlob'])assert.equal(probe[k],p[k])
    assert.equal(s.sampleUrl,api+'/pulls?state=closed&per_page=50&sort=updated&direction=desc')
    assert.match(s.responseSha256,digest);assert(date(s.sampleObservedAt))
    assert(Number.isSafeInteger(s.closedRows)&&s.closedRows>=0&&s.closedRows<=50)
    assert(Number.isSafeInteger(s.closedUpperBound)&&s.closedUpperBound>=s.closedRows)
    assert.equal(s.closedUpperBound,s.lastPage50===null?s.closedRows:50*s.lastPage50)
    if(s.lastPage50!==null)assert(positive(s.lastPage50))
    assert.equal(probe.closedPullRequestsUpperBound,s.closedUpperBound)
    assert.equal(probe.coldPageCeiling,1+Math.floor(s.closedUpperBound/100));budget+=probe.coldPageCeiling
    assert.equal(probe.observedAt,s.sampleObservedAt)
    assert(Number.isSafeInteger(s.excluded.unmerged)&&s.excluded.unmerged>=0)
    assert(Number.isSafeInteger(s.excluded.bot_or_placeholder)&&s.excluded.bot_or_placeholder>=0)
    assert.equal(s.closedRows,s.mergedSample.length+s.excluded.unmerged+s.excluded.bot_or_placeholder)
    const prs=new Set(),authors=new Set(),newAccounts=new Set(),newPrimary=new Set()
    for(const r of s.mergedSample){
      assert(positive(r.number)&&!prs.has(r.number));prs.add(r.number)
      assert.equal(r.baseRepositoryId,s.repositoryId)
      assert.equal(r.url,gh+'/pull/'+r.number)
      assert.equal(r.authorType,'User');assert.match(r.authorLogin,/^[A-Za-z0-9-]{1,39}$/)
      assert(!['svyable','ghost','web-flow','github-actions','dependabot'].includes(r.authorLogin.toLowerCase()))
      assert(positive(r.authorId)&&r.authorId!==129682319)
      assert(date(r.mergedAt)&&Date.parse(r.mergedAt)<=Date.parse(s.sampleObservedAt))
      assert(typeof r.base==='string'&&r.base.length);assert.match(r.head,sha);assert.match(r.mergeCommit,sha)
      const m=members.get(r.authorId);assert(m,'Missing sample membership comparison')
      assert.equal(r.newAccount,!m.inBaselineIndex);assert.equal(r.newPrimaryAuthor,!m.inBaselinePrimary)
      authors.add(r.authorId);seenAuthors.add(r.authorId)
      if(r.newAccount)newAccounts.add(r.authorId)
      if(r.newPrimaryAuthor)newPrimary.add(r.authorId)
    }
    assert(authors.size>=2&&newPrimary.size>=1,'Not a contributor-first project')
    assert.equal(authors.size,s.distinctAuthors)
    assert.equal(newAccounts.size,s.distinctNewAccounts);assert.equal(newPrimary.size,s.distinctNewPrimaryAuthors)
    assert.equal(authors.size,probe.distinctSampledMergedAuthors);assert.equal(newAccounts.size,probe.distinctNewIndexedAccounts)
    assert.equal(newPrimary.size,probe.distinctNewPrimaryAuthors);mergeRows+=s.mergedSample.length
  }
  assert.equal(seenAuthors.size,members.size)
  assert.equal(d.totals.sampledProjects,d.selected.length+d.excluded.length)
  assert.equal(d.totals.selectedProjects,d.selected.length)
  assert.equal(d.totals.sampledMergedReceipts,mergeRows)
  assert.equal(d.totals.distinctSampledEligibleAuthors,members.size)
  assert.equal(d.totals.distinctNewIndexedAccounts,[...members.values()].filter(m=>!m.inBaselineIndex).length)
  assert.equal(d.totals.distinctNewPrimaryAuthors,[...members.values()].filter(m=>!m.inBaselinePrimary).length)
  assert.equal(d.totals.ownerNamespaces,new Set(d.selected.map(r=>r.repo.split('/')[0].toLowerCase())).size)
  assert.equal(d.totals.reservoirMatches,packageCount)
  assert.equal(d.totals.coldPageCeiling,budget);assert(budget<=d.pageBudget)
}
test('contributor-first intake, canonical public identities and conservative history budget',()=>{
  validate(receipt,registry)
  assert.deepEqual(receipt.totals,{sampledProjects:35,selectedProjects:19,sampledMergedReceipts:514,distinctSampledEligibleAuthors:89,distinctNewIndexedAccounts:48,distinctNewPrimaryAuthors:49,ownerNamespaces:17,coldPageCeiling:115,reservoirMatches:14})
})
test('reject forged membership, duplicate PRs, fork/canonical mismatch and substituted source evidence',()=>{
  const mutations=[
    d=>{d.selected[0].mergedSample[0].newAccount=!d.selected[0].mergedSample[0].newAccount},
    d=>{d.selected[0].mergedSample.push(d.selected[0].mergedSample[0]);d.selected[0].closedRows++},
    d=>{d.selected[0].repository.fork=true},
    d=>{d.selected[0].repositoryId++},
    d=>{d.selected[0].source.blob='HEAD'},
    d=>{d.selected[0].mergedSample[0].mergedAt=null},
    d=>{d.selected[0].mergedSample[0].authorType='Bot'},
    d=>{d.totals.coldPageCeiling=261}
  ]
  for(const mutate of mutations){const d=structuredClone(receipt);mutate(d);assert.throws(()=>validate(d,registry))}
})
