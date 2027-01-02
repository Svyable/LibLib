// SPDX-License-Identifier: 0BSD
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {attachEvidence} from './profile-evidence.mjs'
import {evidencePanel} from '../docs/profiles/evidence.mjs'

const read=async path=>JSON.parse(await readFile(new URL('../docs/'+path+'.json',import.meta.url),'utf8'))
const sample={
  badges:await read('badges/evidence'),badgeSeed:await read('social/observations/2026-12-29'),
  graph:await read('contribution-graph/pilot'),projection:await read('contribution-events/sample-projection'),
  activity:await read('recon/activity-metrics-pilot'),reuse:await read('reuse/pilot')
}
const sv=129682319,bo=1121490,tetsuya=66352028
function records(data=sample){
  const people=new Map([sv,bo,tetsuya,98733450,1].map(id=>[id,{id,login:'Svyable',credit:7,main:4}]))
  attachEvidence(people,data)
  assert.equal(people.size,5)
  assert.equal(people.get(sv).main,4)
  assert.equal(people.get(sv).credit,7)
  assert.equal(people.get(1).evidence,undefined)
  return id=>people.get(id).evidence
}
test('actor IDs and source URLs distinguish review events, authors, citations and proposals',()=>{
  const get=records(),a=get(sv)
  assert.equal(a.discussions.length,6)
  assert(a.discussions.every(e=>e.kind==='review'))
  assert.equal(a.discussions.filter(e=>e.source.endsWith('review-6530265461')).length,1)
  assert.equal(a.discussions.filter(e=>e.number===1748).length,2)
  assert.equal(a.discussions.find(e=>e.number===2017).followup,'https://github.com/matheconlib/matheconlib/pull/2018')
  assert.equal(get(98733450),undefined) // authorship alone does not earn a review
  const cited=get(tetsuya).discussions.filter(e=>e.source.endsWith('issuecomment-8217386890'))
  assert.equal(cited.length,1)
  assert.match(cited[0].followup,/\/pull\/2019$/)
  assert(a.roles.some(b=>b.value==='published'))
  assert(!a.roles.some(b=>['proposed','NONE'].includes(b.value)))
  assert(get(bo).roles.some(b=>b.value==='published'))
})
test('reuse preserves direction and draft status, audits retain unknown theorem counts',()=>{
  const reuse=structuredClone(sample.reuse)
  reuse.groups.push(reuse.groups[0])
  const get=records({...sample,reuse}),a=get(sv)
  const [r]=a.reuse
  assert.deepEqual([r.provider.id,r.consumer.id,r.distinctUses,r.draftClients,r.landedClients],[String(sv),String(bo),12,5,0])
  assert.deepEqual(a.reuse,get(bo).reuse)
  assert.equal(get(tetsuya).reuse.length,0)
  assert.equal(a.audits.length,3)
  assert.equal(a.audits.find(x=>x.proofPr==='svyable/energylib#21').sourceTheorems,null)
  assert.equal(a.audits.find(x=>x.proofPr==='svyable/agrilib#9').sourceTheorems,9)
})
test('omit missing or ambiguous events and reject conflicting identities or unbound sources',()=>{
  assert.equal(records({})(sv),undefined)
  assert.equal(evidencePanel({}),null)
  const projection=structuredClone(sample.projection)
  const review=projection.events.find(e=>e.source.endsWith('review-6530265461'))
  review.eventActor.id=bo
  assert.throws(()=>records({...sample,projection}),/Conflicting discussion/)
  review.graphReady=false
  assert(!records({projection})(bo).discussions.some(e=>e.source===review.source))
  review.graphReady=true
  review.source='https://example.com/'
  assert.throws(()=>records({projection}),/Unbound discussion/)
})

import {buildEvidence,filterEvidence} from '../docs/profiles/credit-evidence-model.mjs'
const raw={credit:await read('credit/v1'),reviews:await read('profiles/reviews'),adoptions:await read('impact/adoptions'),reuse:sample.reuse,activity:sample.activity,integrations:await read('profiles/integrations')}
const liveProfile=(id,login)=>{
 const e=records()(id),contributions=raw.credit.events.filter(x=>x.shares['gh-'+id]&&['documented','reviewed'].includes(x.status)).map(x=>[x.id,x.role,x.title,x.shares['gh-'+id]]);
 return {id,login,evidence:e,contributions,reviews:[],reviewedBy:raw.reviews.pulls.filter(p=>p.author.id===id).map(p=>({repo:p.repo,number:p.number,by:sv,sources:p.events.map(e=>e.source)}))};
}
test('separate exact allocations, review events, adoption, reuse, audit and role records',()=>{
 const a=liveProfile(sv,'Svyable'),m=buildEvidence(a,raw);
 assert.equal(m.counts.allocated,5);assert.equal(m.allocatedShare,5000);
 assert.equal(m.counts.submitted+m.counts.approval,129);assert.equal(m.counts.adopted,4);assert.equal(m.adoptionLanded,2);
 const landed=filterEvidence(m,{lane:'adopted'}).filter(r=>r.merged);assert.equal(landed.length,2);
 const first=landed.find(x=>x.key==='adoption:kent-tokyo/chematic#2674'),second=landed.find(x=>x.key==='adoption:kent-tokyo/chematic#2698');
 assert(second.links.some(l=>l.label==='Merge commit'&&l.url==='https://github.com/kent-tokyo/chematic/commit/3e707eeb4515b12be3ca1bda70a37a513916c288'));
 assert(first.links.some(l=>l.label==='Merge commit'&&l.url==='https://github.com/kent-tokyo/chematic/commit/59e9718a53f6e4acaa7737adbb5d4ff2d2214456'));
 assert.equal(m.counts.reuseOut,12);assert.equal(m.counts.reuseIn,null);
 assert.equal(m.counts.audits,3);assert.equal(m.counts.roles,3);assert.equal(m.counts.integrations,2);
 const audit=filterEvidence(m,{lane:'audits',query:'continuous_action'})[0];assert.equal(audit.names.length,23);assert.match(audit.detail,/Source theorem count unknown/);
 assert(audit.links.some(l=>l.url.endsWith('/EnergyLib/Reliability/WarningCapital.lean')));
 assert.equal(filterEvidence(m,{lane:'adopted',counterpart:'98733450'}).length,2);
 assert.equal(filterEvidence(m,{lane:'reuseOut',counterpart:String(bo)}).length,12);
 assert.equal(new Set(m.rows.map(r=>r.key)).size,m.rows.length);
});
test('same evidence records point in opposite direction on real counterpart profiles; no invented credit',()=>{
 const b=buildEvidence(liveProfile(bo,'bocowgill'),raw),y=buildEvidence(liveProfile(98733450,'zianyan233'),raw),t=buildEvidence(liveProfile(tetsuya,'kajitetsuya'),raw);
 assert.equal(b.counts.allocated,0);assert.equal(b.counts.reuseIn,12);assert.equal(b.counts.reuseOut,null);assert.equal(b.counts.implemented,null);assert.equal(b.counts.comment,4);assert.equal(b.counts.approval,1);
 assert.equal(y.counts.implemented,2);assert.equal(y.counts.adopted,null);assert.equal(y.counts.allocated,0);assert(y.counts.received>0);
 assert.equal(t.counts.comment,8);assert.equal(t.counts.implemented,null);
 const no=buildEvidence({id:9999,login:'Unknown'},{});assert(Object.values(no.counts).every(x=>x===null));
 const shard=buildEvidence(liveProfile(sv,'Svyable'),{});assert.equal(shard.counts.adopted,null);assert.equal(shard.counts.reuseOut,null);assert.equal(shard.counts.allocated,5);
});
test('duplicate source snapshots cannot inflate reuse or review counts; malformed adoption fails closed',()=>{
 const a=liveProfile(sv,'Svyable'),v=structuredClone(raw),orig=buildEvidence(a,raw);
 v.reuse.groups.push(structuredClone(v.reuse.groups[0]));v.reviews.pulls.push(structuredClone(v.reviews.pulls[0]));
 const d=buildEvidence(a,v);assert.equal(d.counts.reuseOut,orig.counts.reuseOut);assert.equal(d.counts.submitted+d.counts.approval,orig.counts.submitted+orig.counts.approval);
 v.adoptions.cases[0].actor.id=sv;assert.equal(buildEvidence(a,v).counts.adopted,null);
});

import {validateManifest,verifyIntegration,refreshIntegrations} from './profile-integrations.mjs'
test('manual integration keeps closed-unmerged receipt distinct from ordinary merges and replay',async()=>{
 const manifest=validateManifest(raw.integrations),r=manifest.records.find(x=>x.method==='manual-commit')
 const ordinary=manifest.records.find(x=>!x.method)
 assert.equal(ordinary.number,194);assert.equal(r.number,987)
 assert.equal(r.modules[0].declarations.length,12);assert.equal(r.ack.replay.headlines,5)
 const root='https://api.github.com/repos/'+r.repo,path=r.modules[0].path
 const urls=new Map([
   [root+'/pulls/'+r.number,{user:r.author,head:{sha:r.head,repo:{full_name:r.sourceRepo}},state:'closed',merged:false,merged_at:null}],
   [root+'/commits/'+r.landed,{sha:r.landed,author:r.author}],
   [root+'/compare/'+r.landed+'...'+r.upstream,{status:'ahead',behind_by:0,merge_base_commit:{sha:r.landed}}],
   [root+'/issues/comments/'+r.ack.id,{id:r.ack.id,user:r.integrator,issue_url:root+'/issues/'+r.number,created_at:r.ack.at,body:'Merged as da720fd8 (kit main a2dbf4de), unchanged from 8965a443. 928 modules; 5 headlines and 60 constants. Classical.choice, propext, Quot.sound.'}],
   [root+'/contents/'+path+'?ref='+r.landed,{sha:r.modules[0].blob}],
   [root+'/contents/'+path+'?ref='+r.upstream,{sha:r.modules[0].blob}],
   ['https://api.github.com/repos/'+r.sourceRepo+'/contents/'+path+'?ref='+r.head,{sha:r.modules[0].blob}]
 ])
 const get=async u=>{assert(urls.has(u),'Unexpected network request '+u);return urls.get(u)}
 await verifyIntegration(r,get)
 for(const [url,patch] of [
   [root+'/pulls/'+r.number,{merged:true}],
   [root+'/commits/'+r.landed,{author:r.integrator}],
   [root+'/compare/'+r.landed+'...'+r.upstream,{behind_by:1}],
   [root+'/issues/comments/'+r.ack.id,{user:r.author}],
   [root+'/issues/comments/'+r.ack.id,{issue_url:root+'/issues/1'}],
   [root+'/issues/comments/'+r.ack.id,{body:'Merged.'}],
   [root+'/contents/'+path+'?ref='+r.upstream,{sha:'0'.repeat(40)}]
 ]){
   const bad=async u=>u===url?{...urls.get(u),...patch}:get(u)
   await assert.rejects(()=>verifyIntegration(r,bad))
 }
 const stale=await refreshIntegrations({schema:1,owner:sv,records:[r]},null,async()=>{throw Error('offline')},'2027-01-03T00:00:00Z')
 assert.equal(stale.records[0].status,'stale')
 const changed=structuredClone(r);changed.upstream='1'.repeat(40);delete changed.lastVerified;delete changed.lastAttempt;delete changed.status
 const unavailable=await refreshIntegrations({schema:1,owner:sv,records:[changed]},{schema:1,owner:sv,records:[r]},async()=>{throw Error('offline')},'2027-01-03T00:00:00Z')
 assert.equal(unavailable.records[0].status,'unavailable')
 assert.throws(()=>validateManifest({...manifest,records:[ordinary,{...r,merge:r.landed}]}),/manual integration/)
 assert.throws(()=>validateManifest({...manifest,records:[ordinary,r,r]}),/duplicate/)
 const profile=liveProfile(sv,'Svyable'),model=buildEvidence(profile,raw),row=filterEvidence(model,{lane:'integrations',query:'rule30'})[0]
 assert.match(row.detail,/Closed unmerged PR; source landed manually/)
 assert(row.links.some(l=>l.label==='Maintainer-reported replay'))
 assert(!row.links.some(l=>l.label==='Exact merge'||l.label==='Merged consumer PR'))
 assert.equal(model.adoptionLanded,2);assert.equal(model.allocatedShare,5000)
})
