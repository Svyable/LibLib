// SPDX-License-Identifier: 0BSD
import './libraries-afp.test.mjs'
import './libraries-rocq.test.mjs'
import './libraries-mizar.test.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {build,coverageSummary,declarationCoverage,legacyCoverage,researchCatalogCoverage,fileUrl,search,sources,systems} from '../docs/libraries/model.mjs'

const read=path=>JSON.parse(readFileSync(new URL('../docs/libraries/'+path,import.meta.url)))
const data=Object.fromEntries(Object.entries(sources).map(([key,path])=>[key,key==='census'?null:read(path)]))
const rows=build(data)
const query=(q,system,view)=>search(rows,{q,system,view}).results
test('selected Git trees have matching pins and distinct safe paths',()=>{
  const pins=read('pins.json')
  const expected=new Map(pins.map(([s,r,h])=>[s+'/'+r,h]))
  const indexed=rows.filter(r=>r.at)
  assert.equal(expected.size,68)
  assert.equal(indexed.length,expected.size)
  assert.equal(new Set(expected.values()).size,expected.size)
  assert.equal(indexed.reduce((n,r)=>n+r.files.length,0),38927)
  for (const row of indexed) {
    assert.equal(row.fileHead,expected.get(row.system+'/'+row.repo))
    assert.match(row.fileHead,/^[a-f0-9]{40}$/)
    assert.ok(row.files.length>0)
    assert.equal(row.files.length,new Set(row.files).size)
    for (const path of row.files) {
      assert.doesNotMatch(path,/(^|\/)\.{1,2}(\/|$)|[\x00-\x1f\\]/)
      assert.ok(fileUrl(row,path).startsWith('https://github.com/'+row.repo+'/blob/'+row.fileHead+'/'))
    }
  }
})

test('package groups conserve IDs, ambiguous packages have no assigned repository',()=>{
  assert.deepEqual(new Set(rows.map(r=>r.system)),new Set(systems))
  for (const [system,n] of [['Rocq',616],['Agda',24]]) {
    const labels=rows.filter(r=>r.system===system).flatMap(r=>r.packages.map(([id])=>id))
    assert.equal(labels.length,n)
    assert.equal(new Set(labels).size,n)
  }
  assert.equal(rows.filter(r=>r.system==='Rocq'&&!r.repo).length,119)
  assert.equal(query('mathcomp','Rocq')[0].row.id,'math-comp/math-comp')
  assert.equal(query('MEL')[0].row.id,'matheconlib/matheconlib')
  assert.equal(query('tarski','Mizar')[0].row.name,'Tarski Grothendieck Set Theory')
  assert.equal(query('first welfare')[0].row.id,'First_Welfare_Theorem')
  assert.ok(query('Gödel','Isabelle').length)
})

test('filtered links use a single matching path in each system, with versioned MML and AFP',()=>{
  const {counts}=search(rows,{q:'Yoneda'})
  for (const system of ['Isabelle','Rocq','Agda','HOL4','Mizar']) assert.ok(counts[system]>0)
  const [{row,found}]=query('cubical Yoneda.agda','Agda')
  assert.equal(row.repo,'agda/cubical')
  assert.ok(found.some(p=>p==='Cubical/Categories/Yoneda.agda'))
  assert.ok(found.every(p=>/yoneda/i.test(p)))
  assert.equal(query('NoFileOfThisName123').length,0)
  const m=query('tarski','Mizar')[0].row
  assert.equal(fileUrl(m,m.files[0]),data.mizar.source+'mml/tarski.miz')
  const a=query('first welfare')[0].row
  assert.ok(fileUrl(a,a.files[0]).includes(data.afp.revision+'/thys/First_Welfare_Theorem/'))
})

test('Lean case aliases merge, and different inventory pins cannot replace intake evidence',()=>{
  const tracked=query('',null,'tracked')
  assert.equal(tracked.length,data.registry.libraries.length)
  const added=query('',null,'new')
  assert.equal(added.length,data.registry.libraries.filter(x=>x.intakeProbe||x.contributorProbe||x.gigaIntakeProbe||x.growthProbe).length)
  assert.equal(query('',null,'latest').length,data.registry.libraries.filter(x=>x.growthProbe).length)
  assert.ok(added.every(x=>x.row.tracked==='primary'&&x.row.files.length===1))
  const first=added[0].row
  const census={githubPages:[['2026',1,'2026-12-30T12:00:00Z',120,'b'.repeat(64)]],
    rows:[{repo:first.repo.toUpperCase(),track:['primary','partial',5,1,2],
      giga:[100,'a'.repeat(40),'Unrelated.lean'],pkg:['org/pkg',null]},
      {repo:'Language/Only',gh:[1,2,false,0]},
      {repo:'Dependency/Only',dependency:['consumer/pkg','a'.repeat(40),2]},
      {repo:'Both/Lead',gh:[3,4,true,0],dependency:['consumer/pkg','a'.repeat(40),1]},
      {repo:'Malformed/Lead',gh:[0,2,false,0]},
      {repo:'language/only',gh:[1,2,false,0]}]}
  const next=build({...data,census})
  assert.equal(next.length,rows.length+3)
  const row=next.find(r=>r.id===first.id)
  assert.deepEqual(row.files,first.files)
  assert.equal(row.fileHead,first.fileHead)
  assert.equal(row.history[2],5)
  assert.equal(row.packages[0][0],'org/pkg')
})

test('GigaLean manifest metadata binds all 31 historical repository pins, not author credit',()=>{
  const coverage=declarationCoverage(data.gigaCoverage,data.declarationBundle)
  assert.equal(coverage.manifest.repoCount,31)
  assert.equal(coverage.manifest.rowCount,4367585)
  assert.equal(coverage.source.totalRepositories,7444)
  assert.equal(coverage.source.lean4Repositories,7440)
  assert.equal(coverage.source.gitLabLeanRepositories,19)
  assert.equal(coverage.localRepositories,31)
  assert.equal(coverage.localRows,4367585)
  assert.equal(query('', 'Lean','declarations').length,31)
  const mathlib=rows.find(r=>r.id.toLowerCase()==='leanprover-community/mathlib4')
  assert.equal(mathlib.declaration.head,'9f5e3ee2890d150b4b0cd169c90365256c03287b')
  assert.equal(mathlib.links.filter(([name])=>name==='Search local declarations').length,1)
  const lex=rows.find(r=>r.id==='lexifina/lean-us-law')
  assert.equal(lex.declaration.rows,3677434)
  assert.equal(lex.declaration.local,3677434)
  assert.equal(lex.links.some(([name])=>name==='Search local declarations'),true)
  const changed=structuredClone(data.declarationBundle)
  changed.projects[0].head='f'.repeat(40)
  assert.equal(declarationCoverage(data.gigaCoverage,changed).localRepositories,30)
  assert.equal(declarationCoverage(data.gigaCoverage,null).localRows,null)
  const incomplete=structuredClone(data.declarationBundle)
  incomplete.projects.at(-1).corpusComplete=false
  assert.equal(declarationCoverage(data.gigaCoverage,incomplete).localRows,null)
  const reused=structuredClone(data.declarationBundle)
  reused.projects[1].file=reused.projects[0].file
  assert.equal(declarationCoverage(data.gigaCoverage,reused).localRows,null)
  const duplicate=structuredClone(data.gigaCoverage)
  duplicate.declarationManifest.repositories[0]=duplicate.declarationManifest.repositories[1]
  assert.throws(()=>declarationCoverage(duplicate,data.declarationBundle))
  const total=structuredClone(data.gigaCoverage)
  total.declarationManifest.rowCount++
  assert.throws(()=>declarationCoverage(total,data.declarationBundle))
})
test('survey and historic dependency additions stay discovery-only, missing histories never become complete',()=>{
  const repo='Fixture/NewSurvey',consumer='Fixture/Consumer'
  const census={githubPages:[['2026',1,'2026-12-30T12:00:00Z',10,'c'.repeat(64)]],
    rows:[{repo,gh:[9,11,false,0]}, {repo:'Fixture/NewDependency',dependency:[consumer,'e'.repeat(40),1]},
      {repo:'Fixture/NewBoth',gh:[10,11,false,0],dependency:[consumer,'e'.repeat(40),1]},
      {repo:'Fixture/BadPage',gh:[12,11,false,9]}]}
  const expanded=build({...data,census})
  const c=coverageSummary(expanded,census)
  assert.equal(c.listings,coverageSummary(rows,null).listings+3)
  assert.equal(c.tracked,data.registry.libraries.length)
  assert.equal(c.complete,0)
  assert.equal(c.notRecorded,c.tracked)
  assert.equal(c.surveyOnly,1)
  assert.equal(c.dependencyOnly,1)
  assert.equal(c.surveyAndDependency,1)
  assert.equal(c.tracked+c.discovery,c.listings)
  const matches=search(expanded,{q:'Fixture/New',view:'discovery'}).results
  assert.equal(matches.length,3)
  for (const {row} of matches) {
    assert.equal(row.tracked,undefined)
    assert.equal(row.history,undefined)
    assert.equal(row.head,undefined)
    assert.equal(row.files.length,0)
    assert.equal(row.inSearch,undefined)
    assert.equal(row.historyStatus,'discovery')
  }
  assert.equal(search(expanded,{q:'Fixture/New',view:'survey'}).results.length,2)
  assert.equal(search(expanded,{q:'Fixture/New',view:'dependency'}).results.length,2)
  assert.equal(coverageSummary(rows,null).complete,null)
  assert.equal(search(expanded,{q:'Fixture/BadPage'}).results.length,0)
})

test('historical Lean 3 registry has distinct evidence, no invented GigaLean or Git tree status',()=>{
  const cert=legacyCoverage(data.legacy)
  assert.equal(cert.entries.size,20)
  assert.equal(query('', 'Lean','legacy').length,20)
  assert.deepEqual(query('', 'Lean','legacy-pinned').map(x=>x.row.repo),['gebner/super2'])
  const [result]=query('gebner/super2','Lean','legacy')
  const r=result.row
  assert.equal(r.legacy.identity.githubId,225600688)
  assert.equal(r.legacy.identity.leanVersion,'leanprover-community/lean:3.34.0')
  assert.equal(r.files.length,27)
  assert.equal(r.fileHead,'9bc5256c31750021ab97d6b59b7387773e54b384')
  assert.equal(r.gigaSource,undefined)
  assert.equal(r.at,undefined)
  assert.equal(r.tracked,undefined)
  assert.equal(r.historyStatus,'discovery')
  assert.equal(r.inSearch,undefined)
  assert.ok(fileUrl(r,r.files[0]).includes('/blob/'+r.fileHead+'/'))
  assert.equal(coverageSummary(rows,null).legacy,20)
  assert.equal(coverageSummary(rows,null).legacyPinned,1)
  assert.equal(query('asouther4/lean-social-choice','Lean','legacy')[0].row.legacy.identity,null)
  assert.equal(search(build({...data,legacy:null}),{view:'legacy'}).results.length,0)
  const duplicate=structuredClone(data.legacy)
  duplicate.entries.push(duplicate.entries[0])
  assert.throws(()=>legacyCoverage(duplicate))
  const unsafe=structuredClone(data.legacy);unsafe.entries.find(x=>x.identity).identity.files[0][0]='../escape.lean'
  assert.throws(()=>legacyCoverage(unsafe))
  const conflict=build({...data,census:{githubPages:[['2026',1,'2026-12-31T12:00:00Z',10,'a'.repeat(64)]],rows:[{repo:'gebner/super2',gh:[999,1,false,0]}]}})
  const bad=conflict.find(r=>r.repo==='gebner/super2')
  assert.equal(bad.legacy.identity,null)
  assert.equal(bad.legacy.identityConflict,true)
  assert.equal(bad.legacyFiles,undefined)
})

test('observed proposal catalogs enter native directory without merge, declaration or proof credit',()=>{
  const c=researchCatalogCoverage(data.researchCatalogs)
  assert.equal(c.entries.size,7)
  const matches=query('', 'Lean','research-catalogs')
  assert.equal(matches.length,7)
  assert.equal(coverageSummary(rows,null).tracked,data.registry.libraries.length)
  const without=build({...data,researchCatalogs:null})
  for (const {row:r} of matches) {
    const m=r.researchCatalog
    assert.equal(m.manifest.proposedCount,100)
    assert.equal(m.manifest.kernelVerifiedCount,0)
    if(m.name==='GeoLib')assert.equal(m.site,null)
    else {
      assert.equal(m.site,'https://svyable.github.io/'+m.name+'/')
      assert.ok(r.links.some(([label,url])=>label==='Project site'&&url===m.site))
      assert.ok(r.links.some(([label,url])=>label==='Pages deployment receipt'&&url===m.siteReceipt.run+'/job/'+m.siteReceipt.job))
    }
    assert.equal(r.historyStatus,'discovery')
    assert.equal(r.tracked,undefined)
    assert.equal(r.inSearch,undefined)
    assert.equal(r.declaration,undefined)
    assert.equal(r.files.length,0)
    assert.ok(r.links.some(([label,url])=>label==='Pinned research catalog'&&url==='https://github.com/'+m.repo+'/blob/'+m.head+'/catalog/manifest.json'))
    assert.equal(query(m.name,'Lean','research-catalogs').length,1)
  }
  assert.equal(search(without,{view:'research-catalogs'}).results.length,0)
  const bad=structuredClone(data.researchCatalogs)
  bad.entries.push(bad.entries[0])
  assert.throws(()=>researchCatalogCoverage(bad))
  const wrongId=structuredClone(data.researchCatalogs)
  wrongId.entries[1].githubRepositoryId=wrongId.entries[0].githubRepositoryId
  assert.throws(()=>researchCatalogCoverage(wrongId))
  const site=structuredClone(data.researchCatalogs)
  delete site.entries[0].siteReceipt
  assert.throws(()=>researchCatalogCoverage(site))
  const conflict=build({...data,census:{githubPages:[['2027',1,'2027-01-02T12:00:00Z',10,'a'.repeat(64)]],
    rows:[{repo:'Svyable/MatterLib',gh:[999,129682319,false,0]}]}})
  assert.equal(search(conflict,{q:'MatterLib',view:'research-catalogs'}).results.length,0)
})
