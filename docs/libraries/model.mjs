// SPDX-License-Identifier: 0BSD
import {sourceUrl, sourceProbe} from '../search/catalog.mjs'
import {fold, words} from '../search/order.mjs'
import {validDeclarationProject,validDeclarationProjects} from '../search/partitions.mjs'

export const systems = ['Lean','Isabelle','Rocq','Agda','Mizar','HOL Light','HOL4','Metamath','ACL2']
export const sources = {
  projects:'../search/projects.json', registry:'../registry.json', census:'../census/index.json',
  gigaCoverage:'gigalean-coverage.json', declarationBundle:'../search/declarations.json', legacy:'../census/legacy.json', researchCatalogs:'research-catalogs.json',
  agda:'../recon/agda-cohort.json', rocq:'rocq.json', afp:'afp.json', theories:'afp-files.json',
  mizar:'mizar.json', agdaPaths:'paths-agda.json', rocqPaths:'paths-rocq.json',
  acl2Paths:'paths-acl2.json', otherPaths:'paths-other.json'
}

// Opening examples across systems. File volume does not determine prominence.
const highlights = [
  ['leanprover-community/mathlib4','Mathlib'],['math-comp/math-comp','Mathematical Components'],
  ['First_Welfare_Theorem'],['agda/cubical','Cubical Agda'],['leanprover-community/physlib','Physlib'],
  ['matheconlib/matheconlib','MathEconLib'],['tarski'],['jrh13/hol-light','HOL Light'],
  ['HOL-Theorem-Prover/HOL','HOL4'],['metamath/set.mm','Metamath databases'],
  ['acl2/acl2','ACL2 Community Books'],['TauCetiProject/TauCeti','Tau Ceti'],
  ['UniMath/UniMath','UniMath'],['UniMath/agda-unimath','Agda UniMath'],
  ['isabelle-prover/mirror-isabelle','Isabelle distribution'],['agda/agda-stdlib','Agda standard library'],
  ['rocq-prover/stdlib','Rocq standard library'],['flyspeck/flyspeck','Flyspeck'],
  ['google-deepmind/formal-conjectures','Formal Conjectures'],['FormalChem/FormalChem','FormalChem']
]
const priority = new Map(highlights.map(([id,name],i)=>[id.toLowerCase(),{name,i}]))
const sha = value => /^[0-9a-f]{40}$/.test(value)
const encode = encodeURIComponent
const newRow = (system,id,kind,name=id)=>({system,id,kind,name,topics:[],packages:[],links:[],files:[]})

const positive = n=>Number.isSafeInteger(n)&&n>0
const natural = n=>Number.isSafeInteger(n)&&n>=0
const githubSlug = r=>typeof r==='string'&&/^[\w-]+\/[\w.-]+$/.test(r)&&
  r.split('/').every(p=>p!=='.'&&p!=='..')
const historyStates = new Set(['complete','partial','unavailable','not-recorded'])
function surveyObservation(gh,pages) {
  if (!Array.isArray(gh)||gh.length!==4||!positive(gh[0])||!positive(gh[1])||
      typeof gh[2]!=='boolean'||!natural(gh[3])) return null
  const page=pages?.[gh[3]]
  if (!Array.isArray(page)||!Number.isFinite(Date.parse(page[2]))||
      !/^[a-f0-9]{64}$/.test(page[4])) return null
  return {repositoryId:gh[0],ownerId:gh[1],organization:gh[2],at:page[2],pageSHA256:page[4]}
}
function dependencyObservation(dep) {
  if (!Array.isArray(dep)||dep.length!==3||!githubSlug(dep[0])||!sha(dep[1])||!positive(dep[2]))
    return null
  return {consumer:dep[0],head:dep[1],count:dep[2]}
}

// This is manifest metadata, not a complete declaration mirror or live
// API coverage. Local searchable counts are exact-revision matches only.
export function declarationCoverage(giga,bundle) {
  if (!giga) return null
  const p=giga.source,m=giga.declarationManifest
  if (giga.schemaVersion!==1||p?.repo!=='ricfulop/mit-cba-gigalean'||!sha(p.revision)||
      !sha(p.summaryBlob)||!sha(p.repositoriesBlob)||!sha(p.licenseBlob)||
      p.summaryPath!=='api/summary.json'||p.repositoriesPath!=='api/repos.json'||p.license!=='MIT'||
      !Number.isFinite(Date.parse(p.checkedAt))||!natural(p.totalRepositories)||
      !natural(p.lean4Repositories)||!natural(p.otherRepositories)||
      p.lean4Repositories+p.otherRepositories!==p.totalRepositories||
      !natural(p.gitLabLeanRepositories)||p.gitLabLeanRepositories>p.lean4Repositories||
      !natural(p.reportedLean4Files)||m?.path!=='index/decls_manifest.json'||!sha(m.blob)||
      !Number.isFinite(Date.parse(m.checkedAt))||!positive(m.repoCount)||!positive(m.rowCount)||
      !Array.isArray(m.repositories)||m.repositories.length!==m.repoCount)
    throw Error('Invalid GigaLean coverage receipt')
  const map=new Map()
  for (const row of m.repositories) {
    if (!githubSlug(row.repo)||!sha(row.head)||!positive(row.rows)||!positive(row.shards)||
        map.has(row.repo.toLowerCase())) throw Error('Invalid or duplicate declaration manifest row')
    map.set(row.repo.toLowerCase(),{...row,local:null})
  }
  if ([...map.values()].reduce((n,r)=>n+r.rows,0)!==m.rowCount) throw Error('Declaration row total mismatch')
  // The existing local projection may have a different catalogue revision.
  // A matching repo and exact declaration-source commit and input count binds it.
  let localKnown=false
  if (bundle?.schemaVersion===1 && validDeclarationProjects(bundle.projects)) {
    const seen=new Set()
    localKnown=bundle.projects.every(x=>{
      if (!validDeclarationProject(x)||!githubSlug(x.repo)||!sha(x.head)||!positive(x.inputCount)||!natural(x.count)||
          x.count>x.inputCount||seen.has(x.repo.toLowerCase())) return false
      seen.add(x.repo.toLowerCase())
      return true
    })&&
      natural(bundle.count)&&bundle.projects.reduce((n,x)=>n+x.count,0)===bundle.count
    if (localKnown) for (const x of bundle.projects) {
      const row=map.get(x.repo.toLowerCase())
      if (row?.head===x.head&&row.rows===x.inputCount) row.local=x.count
    }
  }
  return {map,source:p,manifest:m,localKnown,
    localRepositories:localKnown?[...map.values()].filter(r=>r.local!==null).length:null,
    localRows:localKnown?[...map.values()].reduce((n,r)=>n+(r.local??0),0):null}
}


// A historical registry name is an evidence class of its own: neither a
// current Git tree nor a Lean4/GigaLean observation.
export function legacyCoverage(legacy) {
  if (!legacy) return null
  const s=legacy.source
  if (legacy.schemaVersion!==1||s?.repo!=='leanprover-contrib/leanprover-contrib'||
      s.path!=='projects/projects.yml'||!sha(s.revision)||!sha(s.blob)||!Array.isArray(legacy.entries))
    throw Error('Invalid legacy registry receipt')
  const entries=new Map(),ids=new Set()
  const pathOK=p=>typeof p==='string'&&p.endsWith('.lean')&&!/(^|\/)lakefile\.lean$/i.test(p)&&p.split('/').every(x=>x&&x!=='.'&&x!=='..'&&!/[\\\u0000-\u001f]/.test(x))
  for (const entry of legacy.entries) {
    const repo=entry?.repo,i=entry?.identity
    if (!githubSlug(repo)||entries.has(repo.toLowerCase())) throw Error('Invalid or duplicate legacy name')
    if (i!==null) {
      if (!i||!positive(i.githubId)||ids.has(i.githubId)||!githubSlug(i.canonicalRepo)||
          i.canonicalRepo.toLowerCase()!==repo.toLowerCase()||i.public!==true||typeof i.archived!=='boolean'||
          typeof i.defaultBranch!=='string'||!i.defaultBranch||!/^\d{4}-\d{2}-\d{2}$/.test(i.observedDate)||
          !sha(i.head)||!sha(i.tree)||!sha(i.packageBlob)||i.packagePath!=='leanpkg.toml'||
          !/^leanprover-community\/lean:3\.\d+\.\d+$/.test(i.leanVersion)||i.license!==null||
          !Array.isArray(i.files)||!i.files.length||!i.files.every(x=>Array.isArray(x)&&x.length===2&&pathOK(x[0])&&sha(x[1]))||
          new Set(i.files.map(x=>x[0])).size!==i.files.length) throw Error('Invalid legacy identity')
      ids.add(i.githubId)
    }
    entries.set(repo.toLowerCase(),{repo,identity:i})
  }
  return {source:s,entries}
}

// A proposal catalog is an observed repository/document, not a proof or PR receipt.
export function researchCatalogCoverage(data) {
  if (!data) return null
  if (data.schemaVersion!==1||!Number.isFinite(Date.parse(data.observedAt))||
      typeof data.scope!=='string'||!Array.isArray(data.entries))
    throw Error('Invalid research catalog receipt')
  const entries=new Map(),ids=new Set()
  for (const row of data.entries) {
    const m=row.manifest
    if (!githubSlug(row.repo)||entries.has(row.repo.toLowerCase())||
        !positive(Number(row.githubRepositoryId))||String(Number(row.githubRepositoryId))!==row.githubRepositoryId||
        ids.has(row.githubRepositoryId)||!positive(row.ownerId)||row.visibility!=='public'||row.archived!==false||
        typeof row.branch!=='string'||!row.branch||!sha(row.head)||!sha(row.manifestBlob)||
        row.manifestPath!=='catalog/manifest.json'||row.identitySource!=='https://api.github.com/repos/'+row.repo||
        typeof row.name!=='string'||!row.name||typeof row.domain!=='string'||!row.domain||
        typeof row.description!=='string'||!row.description||
        !m||!natural(m.elementCount)||!natural(m.moleculeCount)||!natural(m.proposedCount)||
        !natural(m.kernelVerifiedCount)||!natural(m.targetCount)||
        m.proposedCount+m.kernelVerifiedCount>m.moleculeCount||m.moleculeCount>m.targetCount)
      throw Error('Invalid research catalog observation '+row.repo)
    if (row.site!==null) {
      const r=row.siteReceipt
      if (typeof row.site!=='string'||row.site!=='https://'+row.repo.split('/')[0].toLowerCase()+'.github.io/'+row.repo.split('/')[1]+'/'||
          !r||!Number.isFinite(Date.parse(r.observedAt))||!sha(r.revision)||!positive(r.job)||
          typeof r.run!=='string'||!r.run.startsWith('https://github.com/'+row.repo+'/actions/runs/')||
          !/^[1-9]\d*$/.test(r.run.slice(('https://github.com/'+row.repo+'/actions/runs/').length)))
        throw Error('Unverified research catalog site '+row.repo)
    }
    ids.add(row.githubRepositoryId)
    entries.set(row.repo.toLowerCase(),row)
  }
  return {at:data.observedAt,entries}
}

export function coverageSummary(rows,census) {
  const lean=rows.filter(r=>r.system==='Lean')
  const count=state=>lean.filter(r=>r.historyStatus===state).length
  return {listings:lean.length,tracked:lean.filter(r=>r.tracked).length,
    discovery:count('discovery'),complete:census?count('complete'):null,
    partial:census?count('partial'):null,unavailable:census?count('unavailable'):null,
    notRecorded:count('not-recorded'),surveyLeads:lean.filter(r=>!r.tracked&&r.survey).length,
    dependencyLeads:lean.filter(r=>!r.tracked&&r.dependency).length,
    surveyOnly:lean.filter(r=>r.discoveryOnlySource==='survey').length,
    dependencyOnly:lean.filter(r=>r.discoveryOnlySource==='dependency').length,
    surveyAndDependency:lean.filter(r=>r.discoveryOnlySource==='survey+dependency').length,
    researchCatalogs:lean.filter(r=>r.researchCatalog).length,
    legacy:lean.filter(r=>r.legacy).length,legacyPinned:lean.filter(r=>r.legacy?.identity).length}
}

export function build(data) {
  const rows=[], repos=new Map()
  function repository(system,repo) {
    const key=system+'/'+repo.toLowerCase()
    if (!repos.has(key)) {
      const row=newRow(system,repo,'Repository')
      row.repo=repo
      repos.set(key,row)
      rows.push(row)
    }
    return repos.get(key)
  }
  for (const [repo,head,n,domains,truncated,primary,toolchain,cached] of data.projects) {
    const r=repository('Lean',repo)
    r.topics=Object.keys(domains).sort((a,b)=>domains[b]-domains[a])
    r.keywords=[words(repo),primary,toolchain]
    r.inventory={n,truncated,cached}
    if (sha(head)) r.head=head
    r.inSearch=true
  }
  for (const lib of data.registry.libraries) {
    const r=repository('Lean',lib.repo)
    r.tracked=lib.role==='fork'?'fork':'primary'
    r.inSearch=true
    r.name=lib.name
    r.topics.unshift(lib.domain)
    r.description=lib.description
    if (sha(lib.head)) {
      r.links.push(['Registry tree',sourceUrl(lib.repo,lib.head)])
      r.head??=lib.head
      const probe=sourceProbe(lib)
      if (probe) {
        r.added=true
        r.fileHead=lib.head
        r.files=[probe.leanPath]
        r.cohort=lib.growthProbe?'latest':'earlier'
      }
    }
  }
  // Use each path only at the revision at which it was observed.
  for (const {repo,track,pkg,giga,tree,gh,dependency} of data.census?.rows||[]) {
    const survey=surveyObservation(gh,data.census?.githubPages)
    const dep=dependencyObservation(dependency)
    if (!pkg&&!tree&&!giga&&!track&&!survey&&!dep) continue
    if (!githubSlug(repo)) continue
    const r=repository('Lean',repo)
    if (survey) r.survey=survey
    if (dep) r.dependency=dep
    if (!pkg&&!tree&&!giga&&!track&&!r.inventory&&!r.tracked)
      r.discoveryOnlySource=survey&&dep?'survey+dependency':survey?'survey':'dependency'
    r.gigaSource=!!giga
    if (pkg) {
      r.packages.push([pkg[0],'https://reservoir.lean-lang.org/@'+pkg[0].split('/').map(encode).join('/')])
      if (sha(pkg[1])) r.head??=pkg[1]
    }
    if (r.tracked&&track?.[0]===r.tracked&&historyStates.has(track[1])) r.history=track
    if (!r.files.length) {
      if (tree && sha(tree[0])) {
        r.fileHead=tree[0]
        r.files=tree[2].map(([path])=>path)
      } else if (giga?.[2] && sha(giga[1])) {
        r.fileHead=giga[1]
        r.files=[giga[2]]
      }
    }
    r.links.push(['Coverage','../census/?q='+encode(repo)+'#results'])
  }


  // Use the curated historical receipt separately, even before the generated
  // census is refreshed. Join exact casefolded slugs only, never opaque IDs.
  const legacy=legacyCoverage(data.legacy)
  for (const {repo,identity} of legacy?.entries.values()||[]) {
    const r=repository('Lean',repo)
    if (identity&&((r.survey&&r.survey.repositoryId!==identity.githubId)||
        [...repos.values()].some(x=>x!==r&&x.survey?.repositoryId===identity.githubId))) {
      // Conflicting identity remains historical-name evidence only.
      r.legacy={identity:null,identityConflict:true}
    } else {
      r.legacy={identity}
      if (identity&&!r.files.length) {
        r.fileHead=identity.head
        r.head??=identity.head
        r.files=identity.files.map(([path])=>path)
        r.legacyFiles=true
      }
    }
    const s=legacy.source
    r.links.push(['Pinned Lean 3 registry','https://github.com/'+s.repo+'/blob/'+s.revision+'/'+s.path])
    if (r.legacy.identity) {
      const i=r.legacy.identity
      r.links.push(['Pinned Lean 3 package',sourceUrl(r.repo,i.head,i.packagePath)])
    }
  }

  // Catalog observations are joined by name and checked against known numeric
  // identity evidence. They never set tracked, inSearch, files or declaration data.
  const catalogs=researchCatalogCoverage(data.researchCatalogs)
  const knownIds=new Map(data.registry.libraries.filter(x=>x.githubRepositoryId)
    .map(x=>[String(x.githubRepositoryId),x.repo.toLowerCase()]))
  for (const r of rows) if(r.survey) knownIds.set(String(r.survey.repositoryId),r.repo.toLowerCase())
  for (const c of catalogs?.entries.values()||[]) {
    const key=c.repo.toLowerCase(),existing=repos.get('Lean/'+key)
    const knownName=knownIds.get(c.githubRepositoryId)
    const registered=data.registry.libraries.find(x=>x.repo.toLowerCase()===key)
    if (knownName&&knownName!==key||
        existing?.survey&&String(existing.survey.repositoryId)!==c.githubRepositoryId||
        registered?.githubRepositoryId&&String(registered.githubRepositoryId)!==c.githubRepositoryId) continue
    const r=repository('Lean',c.repo)
    r.researchCatalog={...c,observedAt:catalogs.at}
    if (!r.tracked&&!r.inventory&&!r.files.length) r.kind='Research catalog'
    r.head??=c.head
    if (!r.tracked) {
      r.name=c.name
      r.description??=c.description
    }
    r.topics.push(c.domain,'Lean research catalog')
    r.links.push(['Pinned research catalog',sourceUrl(c.repo,c.head,c.manifestPath)])
    if(c.site)r.links.push(['Project site',c.site],['Pages deployment receipt',c.siteReceipt.run+'/job/'+c.siteReceipt.job])
  }

  const declaration=declarationCoverage(data.gigaCoverage,data.declarationBundle)
  for (const row of declaration?.map.values()||[]) {
    const r=repository('Lean',row.repo)
    r.declaration=row
    r.links.push(['Declaration source tree',sourceUrl(row.repo,row.head)])
    if (row.local!==null) r.links.push(['Search local declarations','../search/?tab=declarations&repo='+encode(row.repo)])
    r.links.push(['GigaLean declaration search','../declarations/?repo='+encode(row.repo)+'&commit='+row.head])
  }

  for (const [pkg,versions,repo,topics] of data.rocq.rows) {
    const r=repo?repository('Rocq',repo):newRow('Rocq',pkg,'Package')
    if (!repo) rows.push(r)
    r.packages.push([pkg,data.rocq.source+'/tree/'+data.rocq.revision+'/released/packages/'+encode(pkg),versions])
    r.topics.push(...topics)
  }
  for (const lib of data.agda.libraries) {
    const r=repository('Agda',lib.repo)
    for (const {package:id,source} of lib.metadata) r.packages.push([id,source])
  }
  for (const {package:id,source} of data.agda.nonGitHub) {
    const r=newRow('Agda',id,'Package')
    r.packages.push([id,source])
    rows.push(r)
  }
  for (const shard of [data.agdaPaths,data.rocqPaths,data.acl2Paths,data.otherPaths]) {
    for (const [system,repo,head,at,dirs] of shard) {
      const r=repository(system,repo)
      r.head=r.fileHead=head
      r.at=at.slice(0,10)
      r.files=Object.entries(dirs).flatMap(([dir,names])=>names.map(name=>dir?dir+'/'+name:name))
    }
  }
  const afp=data.afp
  for (const [id,title,date,topics,url] of afp.rows) {
    const r=newRow('Isabelle',id,'AFP entry',title)
    r.topics=topics
    r.description='Submitted '+date+' · '+(afp.lgpl.includes(id)?'LGPL':'BSD')
    r.links.push(['AFP entry',url],['Theory folder',afp.source+'/tree/'+afp.revision+'/thys/'+encode(id)])
    r.fileHead=afp.revision
    r.fileRepo=afp.source.slice('https://github.com/'.length)
    r.files=data.theories[id].map(path=>'thys/'+id+'/'+path)
    rows.push(r)
  }
  for (const [id,title] of data.mizar.rows) {
    const r=newRow('Mizar',id,'MML file',title||id.toUpperCase())
    r.files=[id+'.miz']
    r.version=data.mizar.revision
    r.fileBase=data.mizar.source+'mml/'
    r.links.push(['Linked HTML',data.mizar.source+'html/'+encode(id)+'.html'])
    rows.push(r)
  }
  for (const r of rows) {
    const example=priority.get(r.id.toLowerCase())
    if (example?.name && r.repo) r.name=example.name
    if (r.system==='Lean') r.historyStatus=r.tracked?(r.history?.[1]||'not-recorded'):'discovery'
    r.order=example?.i??(r.added?30:r.tracked?31:r.files.length?32:33)
    if (r.inSearch) r.links.unshift(['Lean Search','../search/?repo='+encode(r.repo)])
    if (r.repo&&!r.links.some(([,url])=>url===sourceUrl(r.repo,r.head))) r.links.push([r.head?'Source tree':'Repository',sourceUrl(r.repo,r.head)])
    r.topics=[...new Set(r.topics.filter(Boolean))]
    r.key=fold([r.name,r.id,...(r.keywords?.slice(0,1)||[]),...r.packages.map(([id])=>id)].join(' '))
    r.text=fold([r.key,r.system,r.system==='Rocq'?'Coq':'',r.description,
      ...r.topics,...(r.keywords||[]),r.legacy?'Lean 3 era community registry':'',r.legacy?.identity?.leanVersion].join(' '))
    r.paths=r.files.map(fold)
  }
  return rows.sort((a,b)=>a.order-b.order||a.name.localeCompare(b.name,'en')||a.id.localeCompare(b.id,'en'))
}

export function fileUrl(r,path) {
  if (r.system==='Mizar') return r.fileBase+encode(path)
  return sourceUrl(r.fileRepo||r.repo,r.fileHead,path)
}

const filters={
  all:()=>true, source:r=>r.files.length>0, packages:r=>r.packages.length>0,
  new:r=>r.added, latest:r=>r.cohort==='latest', tracked:r=>r.tracked, archive:r=>!r.repo&&!r.packages.length,
  discovery:r=>r.historyStatus==='discovery',
  complete:r=>r.historyStatus==='complete', partial:r=>r.historyStatus==='partial',
  unavailable:r=>r.historyStatus==='unavailable', unrecorded:r=>r.historyStatus==='not-recorded',
  survey:r=>r.historyStatus==='discovery'&&r.survey,
  dependency:r=>r.historyStatus==='discovery'&&r.dependency,
  declarations:r=>!!r.declaration,
  'research-catalogs':r=>!!r.researchCatalog,
  legacy:r=>!!r.legacy,
  'legacy-pinned':r=>!!r.legacy?.identity
}
export function search(rows,{q='',system='',view='all'}={}) {
  const query=fold(q), terms=query?query.split(' '):[]
  const accept=Object.hasOwn(filters,view)?filters[view]:filters.all
  const counts=Object.fromEntries(systems.map(s=>[s,0]))
  const results=[]
  for (const row of rows) {
    if (!accept(row)) continue
    const missing=terms.filter(term=>!row.text.includes(term))
    // A conjunction cannot be satisfied by unrelated files in the same repository.
    const found=missing.length?row.files.filter((_,i)=>missing.every(t=>row.paths[i].includes(t))):row.files
    if (missing.length&&!found.length) continue
    counts[row.system]++
    if (system&&row.system!==system) continue
    const weight=!query?0:[row.id,row.name].some(x=>fold(x)===query)?0:
      terms.every(t=>row.key.includes(t))?1:missing.length?3:2
    results.push({row,found,weight})
  }
  if (query) results.sort((a,b)=>a.weight-b.weight)
  return {results,counts}
}
