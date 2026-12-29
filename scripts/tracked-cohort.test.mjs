import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateRegistry} from './ingest.mjs';

const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
const registry=read('../docs/registry.json');
const reservoir=read('../docs/recon/reservoir-cohort-500.json');
const staged=read('../docs/recon/tracked-cohort-41.json');

function validateStaged(c,r,d){
  assert.equal(c.kind,'staged-tracked-cohort');
  assert.equal(c.promotion.status,'staged-not-approved');
  assert.equal(c.baseline.trackedCount,r.libraries.length);
  assert.equal(c.baseline.discoveryCount,d.libraries.length);
  const activeBySlug=new Map(r.libraries.map(x=>[x.repo.toLowerCase(),x.id]));
  assert.equal(c.baseline.trackedIdentities.length,r.libraries.length);
  const trackedIds=new Set();
  for(const x of c.baseline.trackedIdentities){
    assert.equal(activeBySlug.get(x.repo.toLowerCase()),x.id);
    assert.match(x.githubRepositoryId,/^[0-9]+$/);
    assert(!trackedIds.has(x.githubRepositoryId));trackedIds.add(x.githubRepositoryId);
  }
  validateRegistry({schemaVersion:1,libraries:[...r.libraries,...c.libraries]});
  const byDiscovery=new Map(d.libraries.map(x=>[x.repo.toLowerCase(),x]));
  const nodeIds=new Set(),ids=new Set(),promoted=new Set();
  let newCount=0;
  for(const x of c.libraries){
    const i=x.identity,p=x.sources;
    assert.equal(x.status,'metadata-verified-not-crawled');
    assert.equal(x.role,'primary');
    assert(i.public&&!i.fork&&!i.archived&&!i.disabled);
    assert.match(i.githubRepositoryId,/^[0-9]+$/);
    assert(!trackedIds.has(i.githubRepositoryId));assert(!ids.has(i.githubRepositoryId));ids.add(i.githubRepositoryId);
    const node=i.githubNextGlobalId??i.githubNodeId;
    assert(typeof node==='string'&&node.length>0);assert(!nodeIds.has(node));nodeIds.add(node);
    assert.equal(i.defaultBranch,x.branch);
    assert.equal(i.githubApi,'https://api.github.com/repos/'+x.repo);
    assert.match(x.head,/^[0-9a-f]{40,64}$/);
    assert.equal(p.readme,'https://github.com/'+x.repo+'/blob/'+x.head+'/README.md');
    assert.equal(p.toolchain,'https://github.com/'+x.repo+'/blob/'+x.head+'/lean-toolchain');
    assert.match(p.readmeBlob,/^[0-9a-f]{40,64}$/);assert.match(p.toolchainBlob,/^[0-9a-f]{40,64}$/);
    assert(p.toolchainValue.length>0);assert.equal(p.licenseIndependentlyAudited,false);
    assert.deepEqual(x.links,[]);
    const prev=byDiscovery.get(x.repo.toLowerCase());
    if(prev){
      assert.equal(x.discovery.disposition,'promote-existing-record');
      assert.equal(x.discovery.discoveryId,prev.id);assert.equal(x.discovery.sourceId,prev.sourceId);
      assert.equal(node,prev.sourceId);
      if(i.githubNextGlobalId)assert.equal(i.migrationRequestHeader,'X-Github-Next-Global-ID: 1');
      assert(!promoted.has(prev.id));promoted.add(prev.id);
    }else{
      assert.equal(x.discovery.disposition,'new-canonical-repository');
      assert(!d.libraries.some(y=>y.sourceId===node));newCount++;
    }
  }
  assert.equal(c.selection.metadataObserved,c.libraries.length);
  assert.equal(c.selection.existingDiscoveryPromotions,promoted.size);
  assert.equal(c.selection.newCanonicalRepositories,newCount);
  assert.equal(c.promotion.removeFromDiscoveryOnPromotion,promoted.size);
  assert.equal(c.promotion.targetTracked,r.libraries.length+c.libraries.length);
  assert.equal(c.promotion.remainingDiscovery,d.libraries.length-promoted.size);
  assert.equal(c.promotion.projectedDistinctDirectory,r.libraries.length+d.libraries.length+newCount);
  assert.equal(c.promotion.actualFreshPRPages,null);
  assert.equal(c.selection.noPRHistoryCrawl,true);
}
test('staged cohort validates native registry schema, stable identities, source pins and reclassification arithmetic',()=>validateStaged(staged,registry,reservoir));
test('reject duplicate IDs even across different slugs and reject fake coverage or fork status',()=>{
  for(const mutate of [
    c=>{c.libraries[1].identity.githubRepositoryId=c.libraries[0].identity.githubRepositoryId},
    c=>{c.libraries[0].status='complete'},
    c=>{c.libraries[0].identity.fork=true},
    c=>{c.promotion.remainingDiscovery+=1},
    c=>{const x=c.libraries.find(l=>l.discovery.disposition==='promote-existing-record');x.identity.githubNodeId='wrong-node'}
  ]){const c=structuredClone(staged);mutate(c);assert.throws(()=>validateStaged(c,registry,reservoir))}
});
