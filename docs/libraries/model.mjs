// SPDX-License-Identifier: 0BSD
import {sourceUrl, sourceProbe} from '../search/catalog.mjs'
import {fold, words} from '../search/order.mjs'

export const systems = ['Lean','Isabelle','Rocq','Agda','Mizar','HOL Light','HOL4','Metamath','ACL2']
export const sources = {
  projects:'../search/projects.json', registry:'../registry.json', census:'../census/index.json',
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
  for (const {repo,track,pkg,giga,tree} of data.census?.rows||[]) {
    if (!pkg&&!tree&&!giga&&!track) continue
    const r=repository('Lean',repo)
    if (pkg) {
      r.packages.push([pkg[0],'https://reservoir.lean-lang.org/@'+pkg[0].split('/').map(encode).join('/')])
      if (sha(pkg[1])) r.head??=pkg[1]
    }
    if (r.tracked&&track) r.history=track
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
    r.order=example?.i??(r.added?30:r.tracked?31:r.files.length?32:33)
    if (r.inSearch) r.links.unshift(['Lean Search','../search/?repo='+encode(r.repo)])
    if (r.repo&&!r.links.some(([,url])=>url===sourceUrl(r.repo,r.head))) r.links.push([r.head?'Source tree':'Repository',sourceUrl(r.repo,r.head)])
    r.topics=[...new Set(r.topics.filter(Boolean))]
    r.key=fold([r.name,r.id,...(r.keywords?.slice(0,1)||[]),...r.packages.map(([id])=>id)].join(' '))
    r.text=fold([r.key,r.system,r.system==='Rocq'?'Coq':'',r.description,
      ...r.topics,...(r.keywords||[])].join(' '))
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
  new:r=>r.added, latest:r=>r.cohort==='latest', tracked:r=>r.tracked, archive:r=>!r.repo&&!r.packages.length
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
