// SPDX-License-Identifier: 0BSD
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {sources,readSource,find,related,filterWorks,headers,archive,registrations,exportProfile} from '../docs/profiles/bylines.mjs'
import './profile-afp.test.mjs'
import './profile-headers.test.mjs'
import './profile-mizar.test.mjs'
import './profile-projects.test.mjs'

const load=path=>JSON.parse(readFileSync(new URL('../docs/profiles/'+path,import.meta.url)))
const entries=await Promise.all([...sources.keys()].map(k=>readSource(k,path=>{
  if(path==='../registrations/catalog.json')throw Error('offline')
  return load(path)
})))
const get=code=>entries.find(x=>x.code===code)

test('no lost or repeated record edges in both directions',()=>{
  for(const index of entries){
    const left=index.works.flatMap(w=>w.credits.map(c=>[w.id,c.key,c.role]))
    const right=[...index.profiles].flatMap(([key,p])=>p.items.map(({work,role})=>[work.id,key,role]))
    assert.deepEqual(left.sort(),right.sort())
    assert.equal(find([index]).length,index.profiles.size)
    assert.equal(find([index],{view:'works'}).length,index.works.length)
  }
  assert.deepEqual(entries.filter(x=>x.repo).map(x=>x.works.length),[8706,296,1975,0])
  assert.equal(get('formalchem').total,306)
})

test('search normalization, exact keys and active role filters stay separate',()=>{
  const rows=find(entries,{q:'Magdalena Jastrzebska',source:'mizar'})
  assert.deepEqual(new Set(rows.map(r=>r.label)),new Set(['Magdalena Jastrzȩbska','Magdalena Jastrzębska']))
  assert.equal(find(entries,{q:'HOLZL',source:'afp'})[0].profile.key,'hoelzl')
  const result=find(entries,{source:'afp',q:'Eberl Algebraic_Numbers',role:'Contributor'})
  assert.equal(result.length,1)
  assert.equal(result[0].matches[0].work.id,'Algebraic_Numbers')
  assert.equal(find(entries,{source:'afp',role:'Contributor'}).length,26)
  assert.equal(find(entries,{source:'afp',role:'Contributor',view:'works'}).length,25)
  const same=find(entries,{q:'Sven Hardy Benson'})
  assert(same.some(r=>r.index.code==='mel')&&same.some(r=>r.index.code==='palomar'))
  assert.equal(get('mel').profiles.get('Sven Hardy Benson').items.length,19)
  assert.equal(get('mel').profiles.get('Sven Benson').items.length,13)
  assert.equal(find(entries,{source:'unknown'}).length,0)
  assert.equal(find(entries,{q:'---'}).length,0)
})

test('profile export reconciles both roles and related bylines count shared records once',()=>{
  const a=get('afp'),p=a.profiles.get('eberl')
  const out=exportProfile(a,p)
  assert.equal(out.records.length,104)
  assert.equal(out.records.filter(r=>r.role==='Contributor').length,5)
  assert.equal(filterWorks(p,{role:'Author'}).length,99)
  assert.equal(filterWorks(p,{withKey:'eberl'}).length,0)
  for(const co of related(p))assert.equal(filterWorks(p,{withKey:co.key}).length,co.count)
  assert(out.records.every(r=>r.links[0][1].includes('/'+a.revision+'/metadata/entries/'+r.id+'.toml')))
  assert(!('rank' in out||'account' in out))
  assert.equal(a.profiles.get('bailitis').items[0].role,'Contributor')
})

test('mixed pins and ambiguous records fail closed',()=>{
  const catalog=load('../search/catalog.json'),lean=load('mel-credits.json')
  assert.throws(()=>headers('lean',lean,catalog))
  assert.throws(()=>headers('mel',{...lean,revision:'a'.repeat(40)},catalog))
  for(const row of [['MathEconLib/../X.lean',4,['Example']],['MathEconLib/X.lean',0,['Example']],
    ['MathEconLib/X.lean',4,['Repeated','Repeated']],['MathEconLib/X.lean',2,['address@example.org']]])
    assert.throws(()=>headers('mel',{...lean,rows:[row]},catalog))
  const a=load('afp-credits.json'),b=load('../libraries/afp.json')
  a.rows[0][2]=[a.rows[0][1][0]]
  assert.throws(()=>archive('afp',a,b))
  const m=load('mizar-credits.json'),n=load('../libraries/mizar.json')
  assert.throws(()=>archive('mizar',{...m,sha256:'0'.repeat(64)},n))
  m.rows[0]=m.rows[1]
  assert.throws(()=>archive('mizar',m,n))
})

test('Palomar distinguishes historical, stale and current catalogs, excludes contacts',async()=>{
  const index=get('palomar')
  assert.equal(index.status,'Historical sample')
  assert.equal(index.works.length,34)
  assert.equal(index.total,4677)
  const sample=load('../registrations/registrations.json')
  const item={...sample.entries[0],authors:['Example','Example','Name <address@example.org>'],
    theoremNames:['sample.test'],arxiv:[],msc:[],trust:'unknown',abbreviated:false,sourceOmitted:false}
  const full={schemaVersion:1,status:'stale',revision:1,release:'a'.repeat(64),reportedTotals:{results:1,projects:1},
    pages:1,coverage:'complete',fetchedAt:'2026-12-30T00:00:00Z',lastAttempt:'2026-12-31T00:00:00Z',entries:[item]}
  const stale=registrations(full)
  assert.equal(stale.status,'Stale catalog')
  assert.equal(stale.profiles.size,1)
  assert.equal(find([stale],{q:'sample.test'}).length,1)
  assert(!JSON.stringify(stale.works).includes('@'))
  assert.equal(registrations({...full,status:'current'}).status,'Catalog')
  full.entries.push(item)
  assert.throws(()=>registrations(full))
  const fallback=await readSource('palomar',path=>path.endsWith('/catalog.json')?full:sample)
  assert.equal(fallback.status,'Historical sample')
  await assert.rejects(readSource('palomar',()=>full))
})
