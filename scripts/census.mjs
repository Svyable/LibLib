// SPDX-License-Identifier: 0BSD
import {readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
const lower=x=>x.toLowerCase()
const validName=x=>typeof x==='string'&&/^[-\w]+\/(?!\.{1,2}$)[\w.-]+$/.test(x)
const sha=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x)
const natural=x=>Number.isSafeInteger(x)&&x>0
export function pathOK(p){
  return typeof p==='string'&&p.endsWith('.lean')&&!/[\x00-\x1f\\]/.test(p)&&
    p.split('/').every(s=>s&&s!=='.'&&s!=='..')&&!/(^|\/)lakefile\.lean$/i.test(p)
}
function joinLegacy(projects,ensure,legacy){
  if(!legacy)return
  const s=legacy.source
  if(legacy.schemaVersion!==1||s?.repo!=='leanprover-contrib/leanprover-contrib'||
      s.path!=='projects/projects.yml'||!sha(s.revision)||!sha(s.blob)||!Array.isArray(legacy.entries))
    throw Error('Invalid legacy registry receipt')
  const seen=new Set()
  const ids=new Map()
  // Never decode opaque provider IDs or merge uncertain name aliases.
  for(const [key,r] of projects){
    const id=r.id??r.gh?.[0]
    if(id!==undefined&&id!==null){
      if(!ids.has(id))ids.set(id,new Set())
      ids.get(id).add(key)
    }
  }
  for(const {repo,identity} of legacy.entries){
    if(!validName(repo)||seen.has(lower(repo)))throw Error('Invalid or duplicate legacy name '+repo)
    const key=lower(repo)
    seen.add(key)
    const r=ensure(repo)
    if(identity!==null){
      const i=identity
      if(!i||!natural(i.githubId)||!validName(i.canonicalRepo)||lower(i.canonicalRepo)!==key||
          i.public!==true||typeof i.archived!=='boolean'||!i.defaultBranch||
          !/^\d{4}-\d{2}-\d{2}$/.test(i.observedDate)||!sha(i.head)||!sha(i.tree)||!sha(i.packageBlob)||
          i.packagePath!=='leanpkg.toml'||!/^leanprover-community\/lean:3\.\d+\.\d+$/.test(i.leanVersion)||
          i.license!==null||!Array.isArray(i.files)||!i.files.length||
          !i.files.every(([p,h])=>pathOK(p)&&sha(h))||
          new Set(i.files.map(([p])=>p)).size!==i.files.length)
        throw Error('Invalid legacy identity evidence '+repo)
      const old=r.id??r.gh?.[0]
      if((old!=null&&old!==i.githubId)||[...(ids.get(i.githubId)||[])].some(name=>name!==key))
        throw Error('Conflicting legacy numeric repository ID '+repo)
      ids.set(i.githubId,new Set([key]))
      r.id=i.githubId
    }
    r.legacy={sourceName:repo,identity}
  }
}
export function combine({registry,github,reservoir,trees,profile,world,inventory,legacy}){
  const projects=new Map(),ghIDs=new Set(),users=new Map(),orgs=new Set()
  function ensure(name){
    if(!validName(name))throw Error('Bad repository name '+name)
    const k=lower(name)
    if(!projects.has(k))projects.set(k,{repo:name})
    return projects.get(k)
  }
  if(profile.version!==3||profile.world!==world.at)throw Error('Profile snapshot mismatch')
  const observed=new Map(profile.histories.map(([repo,...counts])=>[repo,counts]))
  const tracking=new Map(profile.tracking.map(([repo,...track])=>[repo,track]))
  for(const lib of registry.libraries){
    const r=ensure(lib.repo)
    r.track=[...tracking.get(lib.repo),...observed.get(lib.repo)]
    if(lib.githubRepositoryId)r.id=Number(lib.githubRepositoryId)
    if(lib.githubNodeId)r.node=lib.githubNodeId
  }
  for(const a of inventory.repositories){
    if(a.proof_assistant!=='lean4'||!validName(a.full_name))continue
    const r=ensure(a.full_name)
    const p=Object.values(a.sample_paths_by_domain||{}).flat().find(pathOK)
    r.giga=[a.formal_files,sha(a.head_sha)?a.head_sha:null,sha(a.head_sha)&&p?p:null,!!a.truncated,!!a.sync_status?.startsWith('cached_on_error')]
  }
  for(const [repo,pkg,head,,,node] of reservoir.rows){
    const r=ensure(repo)
    if(r.node&&r.node!==node)throw Error('Conflicting Reservoir repository '+repo)
    r.pkg=[pkg,head]
  }
  for(const [repo,head,pkg,,count] of reservoir.dependencies)ensure(repo).dependency=[pkg,head,count]
  for(const [id,repo,uid,org,page] of github.rows){
    const r=ensure(repo)
    if(!natural(id)||!natural(uid)||ghIDs.has(id)||r.gh||r.id&&r.id!==id||!github.pages[page])
      throw Error('Duplicate or conflicting GitHub source '+repo)
    ghIDs.add(id)
    r.gh=[id,uid,org,page]
    if(org)orgs.add(uid)
    else users.set(uid,repo.split('/')[0])
  }
  for(const [repo,head,n,paths,distinct,exclusive] of trees.rows){
    const r=ensure(repo)
    if(!sha(head)||!natural(n)||!natural(distinct)||distinct>n||exclusive<0||exclusive>distinct||
        !paths.length||!paths.every(([p,h])=>pathOK(p)&&sha(h)))throw Error('Invalid tree '+repo)
    r.tree=[head,n,paths,distinct,exclusive]
  }
  joinLegacy(projects,ensure,legacy)
  const primary=new Set(),sampled=new Set()
  for(const g of world.groups){
    const r=projects.get(lower(g.repo))
    if(r?.track?.[0]!=='primary'||!g.pages)continue
    r.contributors=[g.rows.length,!!g.closed,g.at||world.at]
    for(const [id] of g.rows)sampled.add(id)
  }
  const accounts=new Set(profile.index.map(r=>r[0]))
  for(const row of profile.index)if(row[2])primary.add(row[0])
  const rows=[...projects.values()]
  const totals={names:rows.length,tracked:tracking.size,primary:primary.size,
    raw:rows.filter(r=>r.giga?.[2]||r.tree||r.legacy?.identity?.files.length).length,github:ghIDs.size,
    legacy:rows.filter(r=>r.legacy).length,legacyPinned:rows.filter(r=>r.legacy?.identity).length,
    packages:reservoir.rows.length,hints:reservoir.dependencies.length,
    contributorProjects:rows.filter(r=>r.contributors).length,
    sampled:sampled.size,sampleOnly:[...sampled].filter(id=>!primary.has(id)).length,
    users:users.size,orgs:orgs.size,ownerMatches:[...users.keys()].filter(id=>accounts.has(id)).length,
    outsideGiga:rows.filter(r=>!r.giga).length,unresolved:rows.reduce((n,r)=>n+(r.track?.[4]||0),0),
    paths:trees.rows.reduce((n,r)=>n+r[2],0),distinct:trees.distinct,shared:trees.shared}
  return {at:profile.at,revision:profile.revision,gigaAt:inventory.checked_at_utc,
    reservoir:reservoir.revision,githubPages:github.pages,legacySource:legacy?.source??null,totals,rows}
}
export async function buildCensus(root,inventory){
  const read=async f=>JSON.parse(await readFile(join(root,f+'.json'),'utf8'))
  const data=combine({registry:await read('registry'),profile:await read('profiles/index'),world:await read('credit/world'),
    github:await read('census/github'),reservoir:await read('census/reservoir'),trees:await read('census/trees'),legacy:await read('census/legacy'),inventory})
  console.log('Lean source coverage',JSON.stringify(data.totals))
  await writeFile(join(root,'census/index.json'),JSON.stringify(data)+'\n')
}
