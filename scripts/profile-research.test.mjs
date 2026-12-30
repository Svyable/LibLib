// SPDX-License-Identifier: 0BSD
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {getResearch} from '../docs/profiles/research.mjs'
const read=name=>JSON.parse(readFileSync(new URL('../docs/profiles/'+name,import.meta.url)))
const person={id:129682319,login:'Svyable'}
test('Research panels require the numeric subject and tolerate missing snapshots',async()=>{
  const data=await getResearch(person,async path=>{
    if(path==='submissions.json')throw Error('Unavailable')
    return read(path)
  })
  assert.equal(Object.keys(data).length,4)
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
