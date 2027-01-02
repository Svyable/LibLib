// SPDX-License-Identifier: 0BSD
const $=id=>document.getElementById(id)
const fmt=n=>n==null?'—':n.toLocaleString('en-US')
const date=s=>s?String(s).slice(0,10):'Unknown date'
const el=(tag,text='',className='')=>Object.assign(document.createElement(tag),{className,textContent:text})
function link(label,url){
  try{if(new URL(url).protocol==='https:')return Object.assign(el('a',label),{href:url})}catch{}
  return el('span',label+' unavailable')
}
const aLocal=(text,href)=>Object.assign(el('a',text),{href})
const statuses={body:'Proof body',gap:'Explicit gap',axiom:'Axiom',statement:'Unclassified',megatheorem:'Megatheorem',unavailable:'Source unavailable',unmatched:'Name unmatched'}
const changes={closed:'Gap marker removed',reopened:'Gap marker appeared',baseline:'Baseline',same:'Unchanged',changed:'Edited',added:'Added',removed:'Removed'}
const repoURL=repo=>'https://github.com/'+repo.split('/').map(encodeURIComponent).join('/')
const source=(repo,pin,path,n)=>repoURL(repo)+'/blob/'+pin+'/'+path.split('/').map(encodeURIComponent).join('/')+(n?'#L'+n:'')
const memo=new Map()
function load(path){
  if(!memo.has(path))memo.set(path,(async()=>{
    const url=new URL(path,location.href)
    if(url.origin!==location.origin)throw Error()
    const r=await fetch(url)
    if(!r.ok)throw Error()
    return r.json()
  })().catch(e=>{memo.delete(path);throw e}))
  return memo.get(path)
}
const params=new URLSearchParams(location.search),pageSize=15
let d,byRepo,tab='statements',page=1,version=0,result=[]
function paperCoverageNote(c){
  if(!c)return ' Source-row reconciliation is not recorded for this historical snapshot.'
  const q=c.quarantinedRows,dups=c.identicalDuplicateRows
  return ' Imported '+fmt(c.acceptedRows)+' of '+fmt(c.sourceRows)+' source rows.'
    +(q?' Partial paper coverage: '+fmt(q)+' rows quarantined ('+fmt(c.malformedRows)+' malformed links/fields; '+fmt(c.conflictingRows)+' conflicting association rows).':' No quarantined rows.')
    +(dups?' '+fmt(dups)+' identical duplicate rows collapsed.':'')
}
function overview(){
  $('status').textContent='Snapshot · '+date(d.at)+' UTC'
  const sum=k=>d.projects.reduce((s,p)=>s+(p[k]||0),0)
  for(const [caption,value] of [['Projects',d.projects.length],['Declarations',sum('current')],['New declarations',sum('added')],['Gap markers removed',sum('closed')],['Remaining explicit gaps',sum('gaps')]]){
    const card=el('div')
    card.append(el('dt',caption),el('dd',fmt(value)))
    $('metrics').append(card)
  }
  $('span').textContent=d.days+'-day window'
  for(const p of [...d.projects].sort((a,b)=>b.added-a.added||a.repo.localeCompare(b.repo))){
    const row=el('div','','project'),name=el('div'),button=el('button',p.repo)
    button.onclick=()=>{switchTab('statements',p.repo);$('browse').scrollIntoView()}
    name.append(el('small',p.field),button)
    const track=el('div'),bar=el('div','','bar')
    const before=p.before??0,peak=Math.max(1,before,p.current)
    bar.style.setProperty('--before',100*before/peak+'%')
    bar.style.setProperty('--after',100*p.current/peak+'%')
    const numbers=el('b',p.base?fmt(before)+' → '+fmt(p.current):fmt(p.current)+' baseline')
    track.append(numbers,bar)
    const delta=el('div','','delta')
    if(p.base)delta.append(el('span','+'+fmt(p.added)+' added'),el('span','−'+fmt(p.removed)+' removed'))
    delta.append(el('span',fmt(p.gaps)+' gaps','caution'),el('span',fmt(p.axioms)+' axioms'))
    if(p.closed||p.reopened)delta.append(el('span',p.closed+' gap → body'),el('span',p.reopened+' body → gap'))
    if(p.base){
      const explain=el('small','Gaps · '+fmt(p.oldGaps)+' before, '+fmt(p.entered)+' in, '+fmt(p.exited)+' out')
      explain.className='balance'
      delta.append(explain)
    }
    const rev=el('div','','rev')
    rev.append(link(date(p.at)+' ↗',repoURL(p.repo)+'/tree/'+p.sha))
    if(p.base)rev.append(p.base===p.sha?el('small','Same revision'):link('Diff from '+date(p.baseAt),repoURL(p.repo)+'/compare/'+p.base+'...'+p.sha))
    if(p.omitted)rev.append(el('small',p.omitted+' ambiguous keys omitted'))
    row.append(name,track,delta,rev)
    $('projects').append(row)
  }
  for(const x of [...d.errors,...d.proposals.missing.map(repo=>({repo,error:'Proposals unavailable'}))]){
    $('errors').hidden=false
    $('errors').append(el('p',x.repo+' · '+x.error))
  }
  $('giga').href=repoURL('ricfulop/mit-cba-gigalean')+'/tree/'+d.pin
}
function article(x){
  const box=el('article'),heading=el('h3'),tag=el('div','','tags'),text=el('p'),links=el('div','','links')
  if(tab==='statements'){
    const {p,row:[name,path,line,kind,status,delta,oldLine,oldStatus]}=x
    heading.textContent=name
    tag.append(el('small',p.repo+' · '+kind),el('span',statuses[status],status==='gap'||status==='axiom'?'caution':''))
    if(delta!=='same')tag.append(el('span',changes[delta]))
    text.textContent=path
    links.append(aLocal('Find project','../finder/?repo='+encodeURIComponent(p.repo)))
    const params=new URLSearchParams({repo:p.repo,q:name,commit:delta==='removed'?p.base:p.sha,sorry_free:'false'})
    links.append(aLocal('Search header at pin','../declarations/?'+params))
    if(delta!=='removed')links.append(link('Source L'+line,source(p.repo,p.sha,path,line)))
    if(p.base&&(oldLine||delta==='removed'))links.append(link('Earlier '+(statuses[oldStatus]||'source')+' ↗',source(p.repo,p.base,path,oldLine||line)))
  }else if(tab==='proposals'){
    const url=repoURL(x.repo)+'/pull/'+x.number
    heading.textContent=x.title
    tag.append(el('small',x.repo+' #'+x.number),el('span',x.draft?'Draft':'Open','caution'))
    text.textContent=(x.author?'@'+x.author+' · ':'')+date(x.updated)+' · '+x.paths.length+' Lean paths'+(x.partial?' (partial sample)':'')
    text.append(el('code',x.paths.slice(0,3).map(y=>y[0]).join(' · '),'block'))
    links.append(link('Proposal ↗',url),link('Head '+x.sha.slice(0,9),repoURL(x.repo)+'/commit/'+x.sha),link('Review changes ↗',url+'/files'))
  }else if(tab==='catalogs'){
    const [repo,id,title,domain,status,path,n,caveat]=x
    tag.append(el('small',repo+' · '+(domain||'Catalog')),el('span',status))
    heading.textContent=title||id
    text.textContent=id+' · '+fmt(n)+' declarations'
    const pin=byRepo.get(repo)?.sha
    if(pin&&path)links.append(link('Catalog source ↗',source(repo,pin,path)))
    if(pin)links.append(link('Semantic metadata ↗',source(repo,pin,'catalog/semantic_metadata.yaml')))
    if(caveat)text.append(el('span',caveat,'caution block'))
  }else if(tab==='papers'){
    const [id,repo,domain,path,url]=x
    tag.append(el('small',domain||'Paper reference'))
    heading.textContent=id
    text.textContent=repo+(path?' · '+path:'')
    if(url)links.append(link('Indexed project ↗',url))
    if(/^arXiv:[0-9]{4}\.[0-9]{4,5}(v[0-9]+)?$/.test(id))links.append(link('arXiv ↗','https://arxiv.org/abs/'+id.slice(6)))
    if(byRepo.has(repo))links.append(aLocal('Project declarations','?repo='+encodeURIComponent(repo)+'#browse'))
  }else{
    tag.append(el('small',x.repo+' · '+x.kind),el('span',x.domain))
    heading.textContent=x.name
    text.textContent=fmt(x.downstream_corollaries)+' downstream corollaries · '+fmt(x.downstream_files)+' files'
    if(x.type_sig)text.append(el('code',x.type_sig,'block'))
    tag.append(el('span','Current · '+statuses[x.observed],'caution'))
    if(x.nowSha&&x.nowLine)links.append(link('Rechecked source L'+x.nowLine,source(x.repo,x.nowSha,x.path,x.nowLine)))
    if(x.path&&x.head_sha)links.append(link('Indexed source ↗',source(x.repo,x.head_sha,x.path,x.line)))
  }
  box.append(tag,heading,text,links)
  return box
}
function show(){
  const pages=Math.max(1,Math.ceil(result.length/pageSize))
  page=Math.min(page,pages)
  $('prev').disabled=page===1
  $('next').disabled=page===pages
  $('page').textContent=page+' / '+fmt(pages)
  $('count').textContent=fmt(result.length)+' results'
  $('download').disabled=!result.length
  const items=result.slice((page-1)*pageSize,page*pageSize).map(article)
  $('list').replaceChildren(...(items.length?items:[el('p','No matching records. Try a different project or change filter.')]))
  const u=new URLSearchParams({tab})
  for(const [k,id] of [['q','q'],['repo','repo'],['status','statusFilter'],['delta','delta'],['now','now'],['audit','audit']]){
    if($(id).value)u.set(k,$(id).value)
  }
  if(page!==1)u.set('page',page)
  $('link').href='?'+u+'#browse'
  history.replaceState(null,'','?'+u+location.hash)
}
async function search(reset=true,all=null){
  const v=++version,repo=$('repo').value,delta=$('delta').value,status=$('statusFilter').value
  if(reset)page=1
  $('count').textContent='Reading records…'
  $('list').replaceChildren()
  $('prev').disabled=$('next').disabled=$('download').disabled=true
  const terms=$('q').value.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const match=fields=>{
    if(!terms.length)return true
    const str=fields.join(' ').toLowerCase()
    return terms.every(w=>str.includes(w))
  }
  try{
    if(tab==='statements'){
      const ps=d.projects.filter(p=>!repo||p.repo===repo)
      const shards=await Promise.all(ps.map(p=>load(p.records)))
      if(v!==version)return
      const buckets={closed:[],reopened:[],added:[],removed:[],changed:[],baseline:[],same:[]}
      shards.forEach((shard,i)=>{
        const p=ps[i]
        for(const row of shard){
          const change=row[5]
          if(status&&status!==row[4])continue
          if(delta==='edits'?['same','baseline'].includes(change):delta?change!==delta:change==='removed')continue
          if(match([p.repo,p.field,row[0],row[1],row[3]]))buckets[change].push({p,row})
        }
      })
      result=Object.values(buckets).flat()
    }else{
      const records=all||await load(tab+'.json')
      if(v!==version)return
      result=records.filter(x=>(!repo||repo===owner(x))&&
        (!$('now').value||x.observed===$('now').value)&&
        (!$('audit').value||Boolean(x[7])===($('audit').value==='yes'))&&
        match(Array.isArray(x)?x:Object.values(x)))
    }
    show()
  }catch{if(v===version)$('count').textContent='Unable to load this collection. Retry with Search.'}
}
const owner=x=>tab==='targets'||tab==='proposals'?x.repo:x[tab==='papers'?1:0]
async function switchTab(next,repo='',first=false){
  const v=++version
  tab=next
  const lean=tab==='statements'
  const info={
    statements:['Name, module, project or field','Current declarations include source bodies and open gaps. Select All changes to include removed declarations.'],
    proposals:['Title, path, author or project',fmt(d.proposals.count)+' open PRs with Lean paths across a bounded sample. Up to 20 recent proposals and 100 files per proposal. Pending work is excluded from the revision totals. '+d.proposals.missing.length+' project feeds unavailable.'],
    catalogs:['Catalog title, ID or domain','The upstream projects report these statuses. Read the caveats and source before reusing a result.'],
    papers:['Paper identifier, project, path or domain',fmt(d.paperCount)+' GigaLean links for '+fmt(d.paperIDs)+' distinct IDs · '+date(d.paperAt)+'. A project link alone does not establish that the paper is fully formalized.'+paperCoverageNote(d.paperCoverage)],
    targets:['Target name, type signature or domain',fmt(d.targetCount)+' historical GigaLean targets · '+date(d.targetAt)+'. Downstream counts reflect that snapshot. Current labels use the same path and exact scanned name on '+date(d.at)+'. The statement or assumptions may have changed.']
  }[tab]
  document.querySelectorAll('[data-tab]').forEach(a=>a.setAttribute('aria-current',a.dataset.tab===tab?'page':'false'))
  $('scope').textContent=info[1]
  $('q').placeholder=info[0]
  $('q').value=first?(params.get('q')||'').slice(0,180):''
  $('nowLabel').hidden=tab!=='targets'
  $('auditLabel').hidden=tab!=='catalogs'
  $('now').value=first&&tab==='targets'?params.get('now')||'':''
  $('audit').value=first&&tab==='catalogs'?params.get('audit')||'':''
  $('filterLabel').hidden=$('deltaLabel').hidden=!lean
  $('statusFilter').value=first&&lean?params.get('status')||'':''
  $('delta').value=first&&lean?params.get('delta')||'':''
  $('repo').replaceChildren(new Option('All projects',''))
  $('list').replaceChildren()
  $('count').textContent='Opening collection…'
  $('prev').disabled=$('next').disabled=$('download').disabled=true
  try{
    const all=lean?null:await load(tab+'.json')
    if(v!==version)return
    const projects=lean?d.projects.map(p=>p.repo):[...new Set(all.map(owner).filter(Boolean))]
    for(const r of projects.sort())$('repo').add(new Option(r,r))
    if(projects.includes(repo))$('repo').value=repo
    page=first?Math.max(1,parseInt(params.get('page'),10)||1):1
    await search(false,all)
    if(first&&location.hash==='#browse')$('browse').scrollIntoView()
  }catch{if(v===version)$('count').textContent='Could not open collection. Select it again to retry.'}
}
async function init(){
  d=await load('index.json')
  byRepo=new Map(d.projects.map(p=>[p.repo,p]))
  overview()
  $('ready').hidden=false
  for(const a of document.querySelectorAll('[data-tab]'))a.onclick=e=>{e.preventDefault();switchTab(a.dataset.tab)}
  for(const id of ['repo','statusFilter','delta','now','audit'])$(id).onchange=()=>search()
  $('form').onsubmit=e=>{e.preventDefault();search()}
  $('form').onreset=e=>{e.preventDefault();switchTab(tab)}
  $('prev').onclick=()=>{page--;show()}
  $('next').onclick=()=>{page++;show()}
  $('download').onclick=()=>{
    const records=tab==='statements'?result.map(({p,row})=>[p.repo,...row]):result
    const data={view:$('link').href,collection:tab,snapshot:d,records}
    const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
    const a=el('a')
    a.href=url
    a.download='LibLib-'+tab+'.json'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(url),60000)
  }
  if(location.hash==='#browse')$('overview').open=false
  const requested=params.get('tab')
  await switchTab(['statements','catalogs','papers','targets','proposals'].includes(requested)?requested:'statements',params.get('repo')||'',true)
}
init().catch(()=>{$('status').textContent='Snapshot unavailable. Reload to retry.'})
