// SPDX-License-Identifier: 0BSD
import {build, coverageSummary, declarationCoverage, legacyCoverage, researchCatalogCoverage, fileUrl, search, sources, systems} from './model.mjs?v=research-catalogs-20270102'
import {fold} from '../search/order.mjs'
import {isGln,bridgeNote,bridgeHints} from '../search/bridge-links.mjs'
const $=id=>document.getElementById(id)
const suggestBridges=bridgeHints($('bridgeHint'))
const fmt=n=>n.toLocaleString('en-US')
const plural=(n,s,many=s+'s')=>fmt(n)+' '+(n===1?s:many)
function el(tag,text,cls) {
  const x=document.createElement(tag)
  if (text!=null) x.textContent=text
  if (cls) x.className=cls
  return x
}
function link(name,url,cls) {
  const a=el('a',name,cls)
  if (!url.startsWith('../')&&!url.startsWith('https://')&&!url.startsWith('?')) throw Error('Invalid link')
  a.href=url
  return a
}
function pager(back,forward,label,page,size,total) {
  $(back).disabled=!page
  $(forward).disabled=(page+1)*size>=total
  $(label).textContent=total?fmt(page*size+1)+'–'+fmt(Math.min(total,(page+1)*size))+' of '+fmt(total):'No matches'
}

function showFiles(row,paths) {
  const size=12
  let page=0
  $('title').textContent=row.name
  $('revision').textContent=row.version||row.fileHead
  $('path').value=''
  function refresh() {
    const words=fold($('path').value).split(' ')
    const list=paths.filter(p=>words.every(w=>fold(p).includes(w)))
    $('files').replaceChildren(...list.slice(page*size,(page+1)*size).map(p=>link(p,fileUrl(row,p))))
    pager('before','after','position',page,size,list.length)
    $('files').scrollTop=0
  }
  $('before').onclick=()=>{page--;refresh()}
  $('after').onclick=()=>{page++;refresh()}
  $('path').oninput=()=>{page=0;refresh()}
  $('close').onclick=()=>$('paths').close()
  refresh()
  $('paths').showModal()
}

function card({row:r,found}) {
  const block=el('article')
  block.dataset.system=r.system
  const head=el('div',null,'meta')
  head.append(el('b',r.system),el('span',r.kind))
  if (r.tracked) head.append(el('span',r.added?'Newly tracked':'Tracked '+r.tracked,'tracking'))
  else if (r.system==='Lean') head.append(el('span','Discovery only','discovery-badge'))
  block.append(head,el('h2',r.name))
  if (r.id!==r.name) block.append(el('p',r.id,'slug'))
  const topics=r.topics.slice(0,2).map(t=>t.replaceAll('/',' › ').replaceAll('-',' ')).join(' · ')
  if (r.description||topics) block.append(el('p',r.description||topics,'subject'))
  const notes=[]
  if (r.gigaSource&&!r.inventory) notes.push('GigaLean source discovery')
  if (r.inventory) notes.push(fmt(r.inventory.n)+(r.inventory.truncated?'+':'')+' Lean files in inventory'+(r.inventory.cached?' (cached)':''))
  if (r.history) {
    const [,status,n]=r.history
    notes.push('PR history '+status+(status!=='unavailable'&&Number.isInteger(n)?' · '+plural(n,'observed merge'):''))
  } else if (r.tracked) notes.push('PR history not recorded in this snapshot')
  else if (r.system==='Lean') notes.push('No tracked PR history')
  if (r.survey) notes.push('GitHub survey '+r.survey.at.slice(0,10)+' · repository ID '+r.survey.repositoryId)
  if (r.dependency) notes.push('Historic Reservoir dependency of '+r.dependency.consumer+' · '+r.dependency.head.slice(0,8))
  if (r.legacy) notes.push(r.legacy.identity?'Historical Lean 3 registry · pinned '+r.legacy.identity.leanVersion+' · repository ID '+r.legacy.identity.githubId+' · licence unknown · no current build claim':r.legacy.identityConflict?'Historical Lean 3 registry · identity conflict unresolved':'Historical Lean 3 registry · current version and identity not independently verified')
  if (r.researchCatalog) {
    const c=r.researchCatalog,m=c.manifest
    notes.push('Observed research catalog '+c.observedAt.slice(0,10)+' · repository ID '+c.githubRepositoryId+
      ' · '+fmt(m.proposedCount)+' proposed targets · '+fmt(m.kernelVerifiedCount)+
      ' catalog entries marked kernel-verified (not independently certified by this index)'+
      (c.site?'':' · Pages not verified at this observation'))
  }
  if (r.declaration) notes.push(fmt(r.declaration.rows)+' reported declaration rows · pinned '+r.declaration.head.slice(0,8)+
    (r.declaration.local===null?' · manifest metadata only':' · '+fmt(r.declaration.local)+' rows in local projection'))
  if (r.at) notes.push('Tree dated '+r.at)
  if (notes.length) block.append(el('p',notes.join(' · '),'notes'))
  if (r.system==='Lean'&&isGln(r.repo)) {
    const note=el('p',null,'subject')
    note.append(...bridgeNote(link))
    block.append(note)
  }
  if (r.packages.length) {
    const d=el('details',null,'packages')
    d.append(el('summary',plural(r.packages.length,'package')))
    for (const [id,url,n] of r.packages) d.append(link(id+(n?' · '+plural(n,'version'):''),url))
    block.append(d)
  }
  if (found.length) {
    const box=el('div',null,'source')
    const first=link(found[0],fileUrl(r,found[0]),'filename')
    const caption=found.length<r.files.length?plural(found.length,'match','matches'):
      r.system==='Lean'&&!r.legacyFiles?plural(found.length,'sample'):plural(found.length,'file')
    const button=el('button','View '+caption)
    button.onclick=()=>showFiles(r,found)
    box.append(first,button)
    block.append(box)
  }
  const links=el('div',null,'links')
  for (const [label,url] of r.links) links.append(link(label,url))
  if(r.system==='Isabelle'||r.system==='Mizar'){
    const source=r.system==='Isabelle'?'afp':'mizar'
    links.append(link('Check bylines','../profiles/bylines.html?'+new URLSearchParams({source,work:r.id})))
  }
  if(r.system==='Lean'&&r.tracked==='primary')
    links.append(link('PR authors','../profiles/?'+new URLSearchParams({directory:1,project:r.repo})))
  if (!r.links.length) links.append(link('Package metadata',r.packages[0][1]))
  block.append(links)
  return block
}

function coveragePanel(data,rows,manifest) {
  const c=coverageSummary(rows,data.census)
  const show=n=>n===null?'—':fmt(n)
  const stats=[
    ['Lean listings',c.listings,''],['Discovery only',c.discovery,'discovery'],
    ['Tracked histories',c.tracked,'tracked'],['Complete histories',c.complete,'complete'],
    ['Partial histories',c.partial,'partial'],['Unavailable histories',c.unavailable,'unavailable'],
    ['Not recorded',c.notRecorded,'unrecorded']
  ]
  if (data.researchCatalogs) stats.push(['Research catalogs',c.researchCatalogs,'research-catalogs'])
  if (data.legacy) stats.push(['Historical Lean 3 names',c.legacy,'legacy'],['Pinned Lean 3 identities',c.legacyPinned,'legacy-pinned'])
  for (const [label,n,view] of stats) {
    const tile=el(view?'a':'div',null,'coverage-stat')
    if (view) tile.href='?system=Lean&view='+view
    tile.append(el('strong',show(n)),el('span',label))
    $('leanCoverage').append(tile)
  }
  const snapshot=data.census?.at
  $('coverageScope').textContent=(snapshot?'PR collection snapshot '+snapshot.replace('T',' ').slice(0,16)+' UTC. ':
    'PR collection snapshot unavailable; shown discovery is incomplete. ')+
    'Only tracked merged-PR histories enter the existing ledger. Complete means the bounded collector completed its history scope, not a proof audit or whole-world coverage.'
  $('discoverySources').textContent='Additional repository-name leads: '+fmt(c.surveyOnly)+' GitHub survey only, '+
    fmt(c.dependencyOnly)+' historical Reservoir dependency only, '+fmt(c.surveyAndDependency)+
    ' both. '+(data.census?'These were already present in the census; source files and PR history are not implied.':'Census missing, so these counts cannot describe the full discovery cohort.')
  if (!data.census) $('discoverySources').textContent='GitHub survey and historical dependency supplement unavailable.'
  $('legacyScope').textContent=data.legacy?'Historical Lean 3 registry: '+fmt(c.legacy)+' listed names, '+fmt(c.legacyPinned)+' independently pinned repository/package identities. Legacy listing does not imply current Lean4, source availability, or a verified build.':'Historical Lean 3 registry unavailable; no coverage inferred.'
  if (!manifest) {
    $('manifestScope').textContent='Pinned GigaLean declaration manifest unavailable.'
    return
  }
  const {source,manifest:m,localKnown,localRepositories,localRows}=manifest
  $('manifestScope').textContent='GigaLean repository export '+source.checkedAt.slice(0,10)+': '+
    fmt(source.totalRepositories)+' reported repositories ('+fmt(source.lean4Repositories)+' Lean4, '+
    fmt(source.otherRepositories)+' other; '+fmt(source.gitLabLeanRepositories)+' Lean repositories on GitLab). '+
    'Its historical declaration manifest is dated '+m.checkedAt.slice(0,10)+'.'
  const stats2=[
    ['Manifest repositories',m.repoCount],['Reported declaration rows',m.rowCount],
    ['Locally searchable exact pins',localKnown?localRepositories:null],
    ['Local projection rows',localKnown?localRows:null]
  ]
  for (const [label,n] of stats2) {
    const item=el('div',null,'coverage-stat')
    item.append(el('strong',show(n)),el('span',label))
    $('declarationCoverage').append(item)
  }
  const origin='https://github.com/'+source.repo+'/blob/'+source.revision+'/'
  $('manifestLinks').append(link('See all manifest repositories','?system=Lean&view=declarations'),
    link('Pinned repository summary',origin+source.summaryPath),
    link('Pinned declaration manifest',origin+m.path),link('GigaLean licence',origin+'LICENSE'))
  $('manifestNote').textContent='Reported rows can include definitions, instances and axioms. They are not verified proofs or author credit. Local rows match the exact historical pins; live API coverage can differ.'
}

function start(data) {
  let manifest=null
  const warnings=[]
  if (!data.census) warnings.push('Lean census supplement unavailable')
  try {if (!legacyCoverage(data.legacy)) warnings.push('Historical Lean 3 registry unavailable')} catch {data.legacy=null;warnings.push('Invalid historical Lean 3 registry receipt')}
  try {if (!researchCatalogCoverage(data.researchCatalogs)) warnings.push('Research catalog supplement unavailable')} catch {data.researchCatalogs=null;warnings.push('Invalid research catalog receipt')}
  try {
    manifest=declarationCoverage(data.gigaCoverage,data.declarationBundle)
    if (!manifest) warnings.push('GigaLean declaration manifest unavailable')
    else if (!manifest.localKnown) warnings.push('Local declaration projection metadata unavailable')
  } catch {
    data.gigaCoverage=null
    warnings.push('Invalid GigaLean coverage receipt')
  }
  const rows=build(data)
  coveragePanel(data,rows,manifest)
  const filters=new URLSearchParams(location.search)
  let system=systems.find(s=>s===filters.get('system'))||''
  let page=Math.max(0,parseInt(filters.get('page'),10)||1)-1
  const size=12
  const q=$('q'),view=$('view')
  q.value=(filters.get('q')||'').slice(0,q.maxLength)
  view.value=filters.get('view')
  if (!view.value) view.value='all'
  const chips=['',...systems].map(s=>{
    const chip=el('button',s||'All')
    chip.append(el('span'))
    chip.onclick=()=>{system=s;page=0;refresh()}
    $('systems').append(chip)
    return [s,chip]
  })
  for (const s of systems) {
    const list=rows.filter(r=>r.system===s)
    const parts=[
      plural(list.filter(r=>r.repo).length,'repository','repositories'),
      plural(list.reduce((n,r)=>n+r.packages.length,0),'package'),
      plural(list.filter(r=>r.kind==='AFP entry').length,'AFP entry','AFP entries'),
      plural(list.reduce((n,r)=>n+r.files.length,0),'source link')
    ].filter(t=>!t.startsWith('0 '))
    $('summary').append(el('b',s),el('span',parts.join(' · ')))
  }
  function refresh() {
    suggestBridges((!system||system==='Lean')&&view.value==='all'?q.value:'')
    const {results,counts}=search(rows,{q:q.value,system,view:view.value})
    const total=Object.values(counts).reduce((a,b)=>a+b,0)
    for (const [s,chip] of chips) {
      chip.setAttribute('aria-pressed',String(s===system))
      chip.lastChild.textContent=fmt(s?counts[s]:total)
    }
    page=Math.min(page,Math.max(0,Math.ceil(results.length/size)-1))
    $('count').textContent=results.length?plural(results.length,'listing')+(system?' · '+system:''):'No matches. Try another system or clear filters.'
    $('list').replaceChildren(...results.slice(page*size,(page+1)*size).map(card))
    pager('prev','next','page',page,size,results.length)
    $('output').hidden=false
    const url=new URL(location.href)
    url.search=''
    if (q.value) url.searchParams.set('q',q.value)
    if (system) url.searchParams.set('system',system)
    if (view.value!=='all') url.searchParams.set('view',view.value)
    if (page) url.searchParams.set('page',page+1)
    if (url.href!==location.href) history.replaceState(null,'',url)
  }
  function jump() {
    refresh()
    $('start').scrollIntoView()
  }
  $('form').onsubmit=e=>{e.preventDefault();page=0;jump()}
  $('next').onclick=()=>{page++;jump()}
  $('prev').onclick=()=>{page--;jump()}
  $('reset').onclick=()=>{system='';view.value='all';q.value='';page=0;refresh();q.focus()}
  q.oninput=()=>{page=0;refresh()}
  view.onchange=()=>{page=0;system='';refresh()}
  $('controls').hidden=false
  $('coverage').hidden=false
  $('message').hidden=!warnings.length
  if (warnings.length) $('message').textContent=warnings.join('. ')+'. Showing available records only.'
  refresh()
}

Promise.all(Object.entries(sources).map(async ([key,url])=>{
  try {
    const res=await fetch(url)
    if (!res.ok) throw Error(url)
    return [key,await res.json()]
  } catch (err) {
    if (['census','gigaCoverage','declarationBundle','legacy','researchCatalogs'].includes(key)) return [key,null]
    throw err
  }
})).then(entries=>start(Object.fromEntries(entries))).catch(err=>{
  $('message').hidden=false
  $('message').textContent='Unable to load the indexes. Reload to retry or visit Lean Search.'
  console.error(err)
})
