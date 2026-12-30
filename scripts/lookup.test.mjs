// SPDX-License-Identifier: 0BSD
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {parseLookup,queryURL,routes,validateSnapshot,matchLookup,receiptLinks,receiptKey} from '../docs/lookup/core.mjs'
import {buildIdentityIndex,resolveIdentity,identityLinks} from '../docs/profiles/identity.mjs'
const data=JSON.parse(await readFile(new URL('../docs/lookup/pending.json',import.meta.url),'utf8'))
const aliasRegistry=JSON.parse(await readFile(new URL('../docs/profiles/name-aliases.json',import.meta.url),'utf8'))
// Explicit test-only directory fixture: the actual browser suite exercises the generated index.
const directory={version:3,accounts:3,matched:2,index:[[129682319,'Svyable'],[1121490,'bocowgill'],[987654321,'fixture-builder']],directory:[['svyable','researcher',0,0,0,0,129682319],['fixture-giga','researcher',0,0,0,0,987654321],['unlinked-fixture','researcher',0,0,0,0,null]]}
const identity=buildIdentityIndex(directory,aliasRegistry)
test('bare and named shareable URLs round-trip',()=>{
  assert.equal(parseLookup('?Svyable'),'Svyable')
  assert.equal(parseLookup('?q=Svyable'),'Svyable')
  for(const q of ['exists_bottomMass_cutoff','MathEconLib/FinDist','π := A+B','x&y=z']) assert.equal(parseLookup(queryURL(q)),q)
})
test('malformed and ambiguous queries fail closed',()=>{
  for(const q of ['?q=a&q=b','?x=a','?q=%zz','?q=%E0%A4%A','?q=a%00b','?x&y','?q='+ 'a'.repeat(201)])assert.throws(()=>parseLookup(q))
})
test('verified account links and existing search routes',()=>{
  assert.equal(routes('Svyable',resolveIdentity(identity,'Svyable')).profile,'../profiles/?id=129682319')
  assert.equal(routes('bocowgill',resolveIdentity(identity,'bocowgill')).profile,'../profiles/?id=1121490')
  assert.equal(routes('constructor').exactProfile,null)
  assert.equal(routes('x/y').repos,'../finder/?q=x%2Fy&mode=repos')
  assert.equal(routes('x/y').declarations,'../declarations/?q=x%2Fy')
})
test('snapshot has exact public historic and current receipts',()=>{
  assert.equal(validateSnapshot(data).rows.length,14)
  const m=matchLookup(data,'exists_bottomMass_cutoff')
  assert.equal(m.kind,'ambiguous');assert.equal(m.exactCount,2);assert.equal(m.rows.length,3)
  assert.ok(m.rows.some(r=>r.repo==='matheconlib/matheconlib'&&r.pr===774&&r.head==='84e2f1f79f0ac60c5dd2f49969dee36be298d7a5'&&r.start===366))
  const old=m.rows.find(r=>r.historical),current=m.rows.find(r=>r.visibility==='private')
  assert.equal(old.repo,'Svyable/matheconlib');assert.equal(old.pr,367)
  assert.equal(old.head,'67b3ff7b9d7663f47fced1db6f9bc2abebaed975')
  assert.equal(current.head,'b0ed71c7acbc7b74c57f9998509357d8e6f3b4fe')
  assert.equal(current.localName,'braid_exists_bottomMass_cutoff')
  assert.equal(old.supersededHead,current.head)
  assert.equal(current.replacesName,old.name)
  assert.equal(receiptLinks(old).source,'https://github.com/Svyable/matheconlib/blob/67b3ff7b9d7663f47fced1db6f9bc2abebaed975/MathEconLib/Probability/FinDist/ShortfallBraid.lean#L75-L77')
})
test('repository-qualified PR IDs separate unrelated #367',()=>{
  const m=matchLookup(data,'isDSICWith_comap_iff')
  assert.equal(m.kind,'exact');assert.equal(m.rows[0].repo,'matheconlib/matheconlib');assert.equal(m.rows[0].pr,367)
  assert.notEqual(m.rows[0].repositoryId,data.rows.find(r=>r.repo==='Svyable/matheconlib').repositoryId)
})
test('absence stays bounded and exact name case is preserved',()=>{
  assert.equal(matchLookup(data,'nonexistent_zzzz').rows.length,0)
  assert.equal(matchLookup(data,'EXISTS_BOTTOMMASS_CUTOFF').kind,'related')
  assert.equal(matchLookup(data,'').kind,'empty')
})
test('contradictory, duplicate and unsafe records fail closed',()=>{
  let x=structuredClone(data);x.rows.push(structuredClone(x.rows[0]));assert.throws(()=>validateSnapshot(x))
  x=structuredClone(data);x.rows[1].repositoryId+=1;assert.throws(()=>validateSnapshot(x))
  x=structuredClone(data);x.rows[0].path='../secrets.lean';assert.throws(()=>validateSnapshot(x))
  x=structuredClone(data);x.rows[0].visibility='private';assert.throws(()=>validateSnapshot(x))
  x=structuredClone(data);x.rows=x.rows.filter(r=>r.localName!=='braid_exists_bottomMass_cutoff');assert.throws(()=>validateSnapshot(x))
})

test('full public names, bare and named URLs, handles and numeric account IDs resolve generically',()=>{
  for(const url of ['?Sven%20Hardy%20Benson','?q=Sven%20Hardy%20Benson','?q=Sven+Benson','?@Svyable','?q=129682319']){
    const q=parseLookup(url),result=resolveIdentity(identity,q)
    assert.equal(result.kind,'exact');assert.equal(result.matches[0].id,129682319)
    assert.equal(routes(q,result).profile,'../profiles/?id=129682319')
  }
  assert.equal(resolveIdentity(identity,'BOCOWGILL').matches[0].id,1121490)
  assert.equal(resolveIdentity(identity,'fixture-builder').matches[0].id,987654321)
  const linked=resolveIdentity(identity,'@fixture-giga').matches[0]
  assert.equal(linked.id,987654321);assert.equal(identityLinks(linked).giga,'https://gigalean.org/@fixture-giga')
  const unlinked=resolveIdentity(identity,'@unlinked-fixture').matches[0]
  assert.equal(unlinked.id,null);assert.equal(identityLinks(unlinked).profile,null)
})
test('duplicate exact aliases are choices; inconsistent aliases and numeric IDs fail closed',()=>{
  const registry=structuredClone(aliasRegistry)
  registry.entries.push({...registry.entries[0],id:987654321,login:'fixture-builder',name:'Sven Hardy Benson',source:{label:'Test fixture source',url:'https://github.com/fixture-builder'}})
  const result=resolveIdentity(buildIdentityIndex(directory,registry),'Sven Hardy Benson')
  assert.equal(result.kind,'ambiguous');assert.deepEqual(result.matches.map(a=>a.id),[129682319,987654321].sort((a,b)=>a-b))
  assert.equal(routes('Sven Hardy Benson',result).exactProfile,null)
  for(const q of ['000129682319','0','9007199254740992'])assert.equal(resolveIdentity(identity,q).kind,'malformed-id')
  assert.equal(resolveIdentity(identity,'unknown-fake-identity').kind,'unknown')
  assert.throws(()=>buildIdentityIndex(null,aliasRegistry))
  assert.throws(()=>buildIdentityIndex(directory,null))
  const invalid=structuredClone(aliasRegistry);invalid.entries[0].login='wrong';assert.throws(()=>buildIdentityIndex(directory,invalid))
  const duplicate=structuredClone(directory);duplicate.index.push(duplicate.index[0]);duplicate.accounts++;assert.throws(()=>buildIdentityIndex(duplicate,aliasRegistry))
})
test('resolved PR author numeric identity differs from listed source-file author text',()=>{
  const m=matchLookup(data,'Sven Hardy Benson',resolveIdentity(identity,'Sven Hardy Benson'))
  const bo=m.rows.find(r=>r.pr===774)
  assert.equal(bo.author.id,1121490)
  assert.ok(m.reasons[receiptKey(bo)].some(r=>r.includes('Source-file listed author name text')))
  assert.ok(!m.reasons[receiptKey(bo)].includes('PR author account match'))
  const sven=m.rows.find(r=>r.repositoryId===1477282312)
  assert.ok(m.reasons[receiptKey(sven)].includes('PR author account match'))
  assert.equal(matchLookup(data,'exists_bottomMass_cutoff',resolveIdentity(identity,'Svyable')).exactCount,2)
})
