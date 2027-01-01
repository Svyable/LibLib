// SPDX-License-Identifier: 0BSD
// One shared daily directory, lazy-loaded account details.
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {join} from 'node:path'
import {rank} from '../docs/credit/ledger.mjs'
import {gigaURL} from '../docs/profiles/links.mjs'
import {attachEvidence} from './profile-evidence.mjs'
import {breakdown} from '../docs/profiles/breakdown.mjs'
import {directoryRow} from '../docs/profiles/metrics.mjs'
import {summarize} from './ingest.mjs'
import {pickerTargets,validate} from './lean-search-breadth.mjs'
import {addIdentityOnly} from './profile-identity.mjs'
const login=/^[a-z0-9-]{1,39}$/i, slug=/^[a-z0-9-]+\/[a-z0-9._-]+$/i
const uid=x=>Number.isSafeInteger(x)&&x>0
const count=x=>Number.isSafeInteger(x)&&x>=0
const lower=x=>String(x).toLowerCase()
const user=129682319
function add(map,key,value){
  if(!map.has(key))map.set(key,new Set())
  map.get(key).add(value)
}
function positions(items,get){
  const ordered=[...items].sort((a,b)=>get(b)-get(a))
  let place=0
  return new Map(ordered.map((p,i)=>{
    if(!i||get(p)!==get(ordered[i-1]))place=i+1
    return [p,place]
  }))
}

// Follow the static portal's profileStatsFromSeed. A repository repeated
// across roles contributes its first counts. Each paper ID counts once.
export function footprint(p){
  const repos=new Map(),papers=new Set()
  for(const a of p.attributions){
    if(a.paper_id)papers.add(a.paper_id)
    if(!a.repo||repos.has(a.repo))continue
    if(!count(a.file_count??0)||!count(a.decl_count??0))throw Error('Invalid formal count')
    repos.set(a.repo,[a.repo,a.file_count??0,a.decl_count??0,a.role])
  }
  const rows=[...repos.values()]
  const sum=i=>rows.reduce((n,r)=>n+r[i],0)
  return {handle:p.handle,entity:p.entity_type,files:sum(1),decls:sum(2),papers:[...papers],rows}
}

export function crosswalk(seed,people){
  const owners=new Map(),accounts=new Map(),handles=new Map()
  for(const a of people.values())for(const name of a.names)add(accounts,lower(name),a.id)
  for(const p of seed.profiles){
    add(handles,lower(p.handle),p)
    for(const c of p.connected_accounts||[])if(c.provider==='github'){
      const url=String(c.external_url).match(/^https:\/\/github\.com\/([\w-]+)\/?$/i)
      if(url)add(owners,lower(url[1]),p)
      if(c.external_handle)add(owners,lower(c.external_handle),p)
    }
  }
  const profiles=seed.profiles.map(footprint)
  for(const entity of new Set(profiles.map(p=>p.entity))){
    const cohort=profiles.filter(p=>p.entity===entity)
    const files=positions(cohort,p=>p.files),decls=positions(cohort,p=>p.decls)
    for(const p of cohort)Object.assign(p,{place:files.get(p),declPlace:decls.get(p),size:cohort.length})
  }
  const links={},directory=[]
  for(const [i,p] of seed.profiles.entries()){
    const stats=profiles[i]
    if(!gigaURL(p.handle)||handles.get(lower(p.handle)).size!==1)continue
    const item=[p.handle,stats.entity,stats.files,stats.decls,stats.rows.length,stats.papers.length,null,stats.place]
    directory.push(item)
    const refs=(p.connected_accounts||[]).filter(c=>c.provider==='github')
    if(refs.length!==1)continue
    const c=refs[0],name=lower(c.external_handle),ids=accounts.get(name)
    if(!login.test(name)||ids?.size!==1||owners.get(name)?.size!==1||
       lower(c.external_url).replace(/\/$/,'')!=='https://github.com/'+name)continue
    const id=[...ids][0],account=people.get(id)
    if(lower(account.login)!==name||!p.attributions.some(a=>a.role==='repo_owner'&&slug.test(a.repo)&&lower(a.repo.split('/')[0])===name))continue
    const hint=p.avatar_url?.match(/^https:\/\/avatars\.githubusercontent\.com\/u\/(\d+)(?:\?|$)/)?.[1]
    if(hint&&Number(hint)!==id)continue
    if(c.external_id&&lower(c.external_id)!==name&&String(c.external_id)!==String(id))continue
    // Avatar paths can veto conflicting links but never establish identity.
    if(links[id])throw Error('More than one profile matched a numeric account')
    account.giga={...stats,match:hint?'login, repository and GitHub avatar ID':'login and repository'}
    links[id]=p.handle
    item[6]=id
  }
  return {links,directory}
}

export function compile({registry,receipts,world,ledger,seed,reviewed,badges,reuse,badgeSeed,graph,projection,activity,inventory,revision,identityObservations,survey}){
  const people=new Map(),libs=new Map(registry.libraries.map(l=>[l.id,l]))
  function ensure(id,name,date=''){
    if(!uid(id)||typeof name!=='string'||!login.test(name)||/^(ghost|web-flow|github-actions|dependabot)$/i.test(name))return
    if(!people.has(id))people.set(id,{id,login:name,names:new Set(),date,main:0,fork:0,merges:[],world:[],reviews:[],contributions:[],credit:0})
    const a=people.get(id)
    a.names.add(name)
    if(date>a.date){a.login=name;a.date=date}
    return a
  }
  const authors=new Map(),accepted=[]
  summarize(registry,receipts.records,receipts.coverage,receipts.observedAt,accepted)
  for(const r of accepted){
    const l=libs.get(r.library)
    if(!l||!Number.isFinite(Date.parse(r.mergedAt))||Date.parse(r.mergedAt)>Date.parse(receipts.observedAt))continue
    const number=Number(r.id?.split('#')[1])
    if(!uid(number)||r.url!=='https://github.com/'+l.repo+'/pull/'+number)continue
    const a=ensure(r.actorId,r.actor,r.mergedAt)
    if(!a)continue
    add(authors,l.repo,a.id)
    const fork=l.role==='fork'
    a[fork?'fork':'main']++
    const branch=l.branch||l.defaultBranch
    const base=!branch||!r.baseRef?'unknown':r.baseRef===branch?'default':'other'
    a.bases??={primary:{default:0,other:0,unknown:0},fork:{default:0,other:0,unknown:0}}
    a.bases[fork?'fork':'primary'][base]++
    const event=[new Date(r.mergedAt).toISOString().slice(0,10),l.repo,number,Number(fork)]
    if(['bors-canonical-history','tauceti-queue'].includes(r.mergeEvidence))
      event.push(r.mergeEvidence,r.mergeCommit)
    a.merges.push(event)
  }
  const sampled=new Set()
  for(const g of world.groups){
    if(!slug.test(g.repo))continue
    for(const [id,name,n] of g.rows){
      const a=ensure(id,name,g.at||world.at)
      const key=id+'@'+lower(g.repo)
      if(!a||!uid(n)||sampled.has(key))continue
      sampled.add(key)
      a.world.push([g.repo,g.field,n])
    }
  }
  for(const p of world.pulls||[]){
    ensure(p.id,p.login,p.merged)
    if(p.approval){
      const v=p.approval
      const a=ensure(v.id,v.by,v.at)
      if(a&&p.id!==v.id&&/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+#pullrequestreview-\d+$/.test(v.source)&&!a.reviews.includes(v.source))a.reviews.push(v.source)
    }
  }
  for(const b of [...(badges?.records||[]),...(badges?.recognition||[])])ensure(Number(b.actorId),b.login)
  for(const g of reuse?.groups||[])for(const obj of [g.client,...g.edges.map(e=>e.provider)])ensure(Number(obj.actor?.id),obj.actor?.login)
  for(const row of rank(ledger,{platform:'GitHub'})){
    const a=ensure(Number(row.id.slice(3)),row.name)
    if(!a)continue
    a.credit=row.total
    for(const k of row.works){
      const e=ledger.events.find(v=>v.id===k)
      a.contributions.push([e.id,e.role,e.title,e.shares[row.id]])
    }
  }
  // The PR author receives the review link, never reviewer or ranking credit.
  if(reviewed&&reviewed.reviewer.id!==user)throw Error('Review identity mismatch')
  for(const {repo,number,author,events} of reviewed?.pulls||[]){
    const account=ensure(author.id,author.login)
    if(!account||author.id===user)throw Error('Invalid reviewed PR author')
    account.reviewedBy??=[]
    account.reviewedBy.push({repo,number,by:user,sources:events.map(e=>e.source)})
  }
  attachEvidence(people,{badges,badgeSeed,reuse,graph,projection,activity})
  const identityCount=addIdentityOnly({data:identityObservations,seed,people,ensure,survey,revision})
  const {links,directory}=crosswalk(seed,people)
  // These accounts were added after all contribution/evidence ingestion. They
  // may link their external footprint but never acquire a PR, review or score.
  for(const a of people.values())if(a.identityOnly){
    if(!links[a.id]||a.main||a.fork||a.credit||a.merges.length||a.world.length||a.reviews.length||a.contributions.length)throw Error('Identity-only observations cannot carry contributor credit')
    a.giga.match='repository-owner association (discovery-only; no contribution observations)'
  }
  const all=[...people.values()]
  const active=all.filter(a=>a.main>0),places=positions(active,a=>a.main)
  const index=[],shards=Array.from({length:64},()=>({}))
  for(const a of all){
    delete a.names
    delete a.date
    if(a.id===user&&inventory?.owner===user)a.inventory=inventory
    a.place=places.get(a)||null
    a.shared=a.merges.filter(([,repo,,fork])=>!fork&&authors.get(repo).size>=2).length
    a.merges.sort((x,y)=>y[0].localeCompare(x[0]))
    index.push(directoryRow(a,receipts.observedAt))
    shards[a.id%64][a.id]=a
  }
  const statuses=new Map(receipts.coverage.map(c=>[c.library,c.status]))
  const tracking=registry.libraries.map(l=>[l.repo,l.role==='fork'?'fork':'primary',statuses.get(l.id)||'pending'])
  const evidence=new Map(receipts.coverage.map(c=>[c.library,c]))
  const histories=registry.libraries.map(l=>{
    const c=evidence.get(l.id)
    return [l.repo,c?.recordsCount??null,authors.get(l.repo)?.size||0,c?.unresolvedBors??0]
  })
  const meta={version:3,breakdown:breakdown(all),histories,at:receipts.observedAt,world:world.at,worldStale:!!world.stale,release:ledger.release,
    tracking,sources:tracking.length,complete:tracking.filter(r=>r[2]==='complete').length,
    gigaAt:seed.generated_at_utc,revision,matched:Object.keys(links).length,accounts:index.length,primary:active.length,identityOnly:identityCount}
  return {meta,index,directory,links,shards}
}

// Keep catalog matches separate from identity resolution and all rank inputs.
export function projectCatalog(snapshot,registry,discovered){
  const {source,libraries}=validate(snapshot,pickerTargets(registry,discovered))
  const primary=new Set(registry.libraries.filter(l=>l.role!=='fork').map(l=>lower(l.repo)))
  return {at:source.checkedAt,revision:source.revision,
    repos:libraries.filter(l=>l.status!=='missing'&&primary.has(lower(l.repo))).map(l=>l.repo)}
}

export async function build(site,source,revision,inventoryPath,receiptsPath){
  const parse=async p=>JSON.parse(await readFile(p,'utf8'))
  const dir=join(site,'profiles')
  await mkdir(join(dir,'data'),{recursive:true})
  const registry=await parse(join(site,'registry.json'))
  const catalog=projectCatalog(await parse(join(site,'search/breadth.json')),registry,await parse(join(site,'locks/discovery.json')))
  const {index,meta,links,directory,shards}=compile({registry,receipts:await parse(receiptsPath||join(site,'receipts.json')),
    ledger:await parse(join(site,'credit/v1.json')),world:await parse(join(site,'credit/world.json')),
    badgeSeed:await parse(join(site,'social/observations/2026-12-29.json')),
    graph:await parse(join(site,'contribution-graph/pilot.json')),
    projection:await parse(join(site,'contribution-events/sample-projection.json')),
    activity:await parse(join(site,'recon/activity-metrics-pilot.json')),
    badges:await parse(join(site,'badges/evidence.json')),reuse:await parse(join(site,'reuse/pilot.json')),
    reviewed:await parse(join(dir,'reviews.json')),
    inventory:await parse(inventoryPath),seed:await parse(source),revision,
    survey:await parse(join(site,'census/github.json')),
    identityObservations:await parse(join(site,'recon/gigalean-owner-associations.json'))})
  const save=(file,data)=>writeFile(join(dir,file+'.json'),JSON.stringify(data)+'\n')
  const sv=shards[user%64][user]
  if(!sv||links[user]!=='svyable'||!sv.giga.files||!sv.giga.decls)throw Error('Inspect Svyable identity or GigaLean format change')
  console.log('Profile directory',JSON.stringify({...meta,breakdown:undefined,histories:undefined,tracking:undefined}),'GigaLean profiles',directory.length)
  console.log('Svyable',JSON.stringify({primary:sv.main,fork:sv.fork,place:sv.place,world:sv.world.length,credit:sv.credit,
    files:sv.giga.files,decls:sv.giga.decls,repos:sv.giga.rows.length,papers:sv.giga.papers.length,fileRank:sv.giga.place,
    declRank:sv.giga.declPlace,of:sv.giga.size,inventory:sv.inventory?.projects.length,
    extra:sv.inventory?.projects.filter(p=>!sv.giga.rows.some(r=>lower(r[0])===lower(p.repo))).length,
    metrics:index.find(r=>r[0]===user),
    external:sv.merges.filter(r=>!r[3]&&!lower(r[1]).startsWith('svyable/')).length,
    primaryRepos:new Set(sv.merges.filter(r=>!r[3]).map(r=>r[1])).size}))
  await Promise.all([save('index',{...meta,index,directory,catalog}),save('links',links),save('svyable',sv),
    ...shards.map((s,i)=>save('data/'+i,s))])
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await build(...process.argv.slice(2))
