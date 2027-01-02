// SPDX-License-Identifier: 0BSD
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {getResearch,research} from '../docs/profiles/research.mjs'
const read=name=>JSON.parse(readFileSync(new URL('../docs/profiles/'+name,import.meta.url)))
const person={id:129682319,login:'Svyable'}
test('Research panels require the numeric subject and tolerate missing snapshots',async()=>{
  const data=await getResearch(person,async path=>{
    if(path==='submissions.json')throw Error('Unavailable')
    return read(path)
  })
  assert.equal(Object.keys(data).length,5)
  assert.equal(data.submissions,undefined)
  assert.equal(await getResearch({...person,id:88},read),null)
  assert.deepEqual(await getResearch(person,async()=>({owner:220})),{})
})
test('Pinned upstream evidence includes every inspected PR once and keeps placeholders separate',()=>{
  const d=read('upstream.json')
  assert.equal(d.owner,person.id)
  assert.equal(new Set(d.pulls.map(x=>x.repo+'#'+x.number)).size,52)
  const headers=d.pulls.flatMap(x=>x.headers)
  assert.equal(d.pulls.length,52)
  assert.equal(headers.length,412)
  assert.equal(headers.filter(h=>h[4]==='body').length,392)
  assert.equal(headers.filter(h=>h[4]==='gap').length,20)
  for(const p of d.pulls){
    assert(['google-deepmind/formal-conjectures','matheconlib/matheconlib'].includes(p.repo))
    for(const sha of [p.base,p.merge])assert.match(sha,/^[a-f0-9]{40}$/)
    assert(p.files.length&&Number.isSafeInteger(p.number)&&p.number>0)
    for(const [path,line,kind,name] of p.headers){
      assert(p.files.includes(path)&&path.endsWith('.lean')&&line>0)
      assert(name&&['theorem','lemma'].includes(kind))
    }
  }
  assert.equal(d.references.length,3)
  for(const r of d.references){
    assert(r.actor!==person.id&&r.origin!==r.path&&r.use>0&&r.then>0&&r.via.length<=1)
    assert(![r.client,r.provider].includes(1466),'Homonyms in the new file must stay excluded')
    assert(d.pulls.some(p=>p.number===r.provider&&p.headers.some(([path,line,,name,status])=>
      path===r.origin&&line===r.line&&name===r.name&&status==='body')))
  }
})
test('Owner scan counts byte-identical files across different Git formats once',()=>{
  const s=read('source-scan.json')
  assert.equal(s.owner,person.id)
  assert.equal(s.projects.length,s.inventoryProjects)
  assert.equal(s.paths,s.projects.reduce((n,p)=>n+p.paths,0))
  assert.equal(s.byteContents,4002)
  assert.equal(s.byteDistinct.theorem+s.byteDistinct.lemma,42910)
  assert.equal(s.blobs-s.byteContents,57)
  assert.equal(s.contentOverlaps.length,s.sharedContents)
  assert.equal(new Set(s.contentOverlaps.map(x=>x.sha256)).size,88)
  assert(s.contentOverlaps.every(x=>new Set(x.locations.map(l=>l.repo)).size>=2))
})

import {validateManifest,refreshIntegrations} from './profile-integrations.mjs'
const integrated=read('integrations.json')
const integration={...integrated,records:integrated.records.filter(r=>r.method===undefined)}
const event=integration.records[0]
const now='2026-12-31T02:00:00Z'
function api(url){
  if(url.endsWith('/pulls/'+event.number))return {user:event.integrator,head:{sha:event.head},merge_commit_sha:event.merge,merged_at:event.mergedAt}
  if(url.includes('/commits?'))return event.modules.map(m=>({sha:m.commit,author:event.author}))
  if(url.includes('/contents/')){
    const m=event.modules.find(m=>url.includes(m.path+'?ref=')&&(url.endsWith(m.commit)||url.endsWith(event.merge)))
    if(m)return {sha:m.blob}
  }
  const o=event.originals.find(o=>url.endsWith('/pulls/'+o.number))
  if(o)return {user:event.author,head:{sha:o.head},state:'closed',merged_at:null}
  const id=event.runs.find(id=>url.endsWith('/actions/runs/'+id))
  if(id)return {id,head_sha:event.head,status:'completed',conclusion:'success'}
  throw Error('Unexpected API path')
}
test('Maintainer integrations preserve source authorship without primary merge credit',async()=>{
  const d=await refreshIntegrations(integration,null,api,now)
  const [r]=d.records
  assert.equal(r.status,'verified')
  assert.equal(r.lastVerified,now)
  assert.equal(r.author.id,person.id)
  assert.notEqual(r.integrator.id,r.author.id)
  assert.equal(r.modules.reduce((n,m)=>n+m.declarations.length,0),30)
  assert.equal(r.originals.length,2)
  const untouched=Object.freeze({main:52,fork:149,...person})
  await getResearch(untouched,async()=>d)
  assert.equal(untouched.main,52)
  assert.equal(untouched.fork,149)
})
test('Duplicate integration or source receipt fails closed',()=>{
  assert.throws(()=>validateManifest({...integration,records:[event,event]}),/duplicate/)
  const duplicate=structuredClone(integration)
  duplicate.records[0].modules.push(duplicate.records[0].modules[0])
  assert.throws(()=>validateManifest(duplicate),/duplicate/)
})
test('API outage and mismatched author/source/CI retain checked historical evidence only',async()=>{
  const failures=[
    ()=>{throw Error('Unavailable')},
    url=>url.includes('/commits?')?[]:api(url),
    url=>url.includes('/contents/')?{sha:'0'.repeat(40)}:api(url),
    url=>url.includes('/actions/runs/')?{...api(url),head_sha:'0'.repeat(40)}:api(url),
    url=>url.endsWith('/pulls/183')?{...api(url),merged_at:now}:api(url),
  ]
  for(const get of failures){
    const d=await refreshIntegrations(integration,null,get,now)
    assert.equal(d.records[0].status,'stale')
    assert.equal(d.records[0].lastVerified,event.lastVerified)
    assert.equal(d.records[0].lastAttempt,now)
    const pending=structuredClone(integration)
    pending.records[0].status='unavailable'
    pending.records[0].lastVerified=null
    const unavailable=await refreshIntegrations(pending,null,get,now)
    assert.equal(unavailable.records[0].status,'unavailable')
    assert.equal(unavailable.records[0].lastVerified,null)
  }
})
test('An edited pin cannot inherit the previous verified timestamp',async()=>{
  const changed=structuredClone(integration)
  changed.records[0].modules[0].blob='0'.repeat(40)
  changed.records[0].status='unavailable'
  changed.records[0].lastVerified=null
  const d=await refreshIntegrations(changed,integration,()=>{throw Error('offline')},now)
  assert.equal(d.records[0].status,'unavailable')
  assert.equal(d.records[0].lastVerified,null)
})

test('Profile Integrations tab offers exact source and original disposition without recasting PR authorship',()=>{
  function el(...children){return {children,style:{},append(...xs){children.push(...xs)}}}
  const view=research({...person,merges:[]},{integrations:integrated},{
    node:el,box:el,para:el,line:el,link:el,kpi:el,control:el,paginate:el,fmt:String,date:String
  })
  const t=JSON.stringify(view.tiles),p=JSON.stringify(view.views.Integrations())
  assert(t.includes('?id=129682319&tab=integrations#content'))
  assert(t.includes('30 source theorem headers via merged PRs'))
  assert(t.includes('12 via manual commits'))
  assert(p.includes('Closed unmerged PR · source landed manually'))
  assert(p.includes('8306735773'))
  assert(p.includes('5 headlines and 60 constants'))
  assert(p.includes('PR author @hukq16'))
  assert(p.includes('source commit author @Svyable'))
  assert(p.includes('2026-12-31 01:33:31 UTC'))
  assert(p.includes('Original #183 closed unmerged'))
  assert(p.includes(event.merge))
  assert(p.includes('never extra primary merge points'))
})
