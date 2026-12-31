// SPDX-License-Identifier: 0BSD
import {measures,standings} from '../profiles/metrics.mjs'
const $=id=>document.getElementById(id)
const fmt=n=>n.toLocaleString('en-US')
const params=new URLSearchParams(location.search)
const gh='https://github.com/'
const encode=path=>path.split('/').map(encodeURIComponent).join('/')
function el(tag,text='',cls=''){
  const n=document.createElement(tag)
  n.className=cls
  n.textContent=text
  return n
}
function box(cls,...children){
  const n=el('div','',cls)
  n.append(...children)
  return n
}
function link(text,href,cls=''){
  const a=el('a',text,cls)
  a.href=href
  return a
}
function metric(title,value,detail){
  return box('metric',el('span',title),el('strong',fmt(value)),el('small',detail))
}
async function json(path){
  const res=await fetch(path)
  if(!res.ok)throw Error('No snapshot at '+path)
  return res.json()
}
const filters={
  all:()=>true,tracked:r=>r.track,gaps:r=>r.track&&r.track[1]!=='complete',direct:r=>r.tree,
  github:r=>r.gh,users:r=>r.gh&&!r.gh[2],untracked:r=>!r.track,other:r=>!r.giga,
  reservoir:r=>r.pkg,hints:r=>r.dependency,giga:r=>r.giga,legacy:r=>r.legacy,
  raw:r=>r.tree||r.giga?.[2]||r.legacy?.identity?.files.length
}
function show(data,profiles){
  if(profiles.version!==3||profiles.at!==data.at||profiles.revision!==data.revision)throw Error('Snapshot mismatch')
  const t=data.totals
  const accounts=new Map(profiles.index.map(row=>[row[0],row]))
  const id=Number(params.get('id')||129682319),a=accounts.get(id)
  $('stamp').textContent=' / '+data.at.slice(0,10)+' UTC'
  $('totals').append(metric('Repository names',t.names,'Across sampled sources'),
    metric('Raw Lean sources',t.raw,'Projects with file examples'),
    metric('Tracked histories',t.tracked,fmt(profiles.complete)+' reported complete'),
    metric('Primary PR authors',t.primary,'With observed merges'))
  $('warning').append(fmt(t.unresolved)+' unresolved merge markers are excluded from ranks. Accounts without PRs and projects outside tracking can have substantial Lean work. ',
    link('Inspect gaps →','?id='+id+'&filter=gaps#results'))
  if(a){
    $('account').textContent=a[1]+' →'
    $('account').href='../profiles/?id='+id
    for(const key of ['primary','defaults','outside','shared']){
      const [i,title]=measures[key],value=a[i],rank=standings(profiles.index,i)
      $('comparison').append(box('row',el('span',title),el('b',value?fmt(value):'—'),
        value?link('#'+fmt(rank.place(value))+' of '+fmt(rank.size),'../profiles/?directory=1&sort='+key+'&focus='+id):el('small','No observation')))
    }
  }else $('comparison').append(link('Find an indexed contributor →','../profiles/?directory=1'))
  for(const [n,title] of [[t.sampled,'GitHub contributors in sampled primary projects'],[t.sampleOnly,'Of those, no primary PR in this index'],[t.users,'User accounts owning GitHub sample projects'],[t.orgs,'Organizations owning GitHub sample projects']]){
    $('people').append(box('row',el('span',title),el('b',fmt(n))))
  }
  $('disclosure').textContent='Contributor lists cover '+fmt(t.contributorProjects)+' projects and can include non-Lean commits. Owner and contributor groups overlap. Ownership earns no activity credit.'
  $('blobCounts').append(metric('Lean paths',t.paths,'Across 30 repositories'),
    metric('Distinct contents',t.distinct,'Git blob IDs'),metric('Repeat contents',t.paths-t.distinct,'Additional paths'),
    metric('Shared contents',t.shared,'In two or more projects'))
  function render(r){
    const details=el('details'),head=el('summary')
    const state=r.track?.[1],count=r.track?.[2],problem=state&&state!=='complete'
    const scope=r.track?r.track[0]+' · '+state+(r.track[4]?' · '+fmt(r.track[4])+' unresolved':''):'Outside merge tracking'
    const sources=[r.tree?'Git tree':null,r.giga?'GigaLean':null,r.pkg?'Reservoir':null,r.dependency?'Dependency':null,r.gh?'GitHub':null,r.legacy?'Lean 3 registry':null].filter(Boolean)
    head.append(el('b',r.repo),el('small',sources.join(' · ')||'Registry'),el('small',scope,problem?'status':''))
    details.append(head)
    const repo=gh+r.repo
    const links=box('line',link('Repository ↗',repo))
    const note=s=>details.append(el('p',s))
    details.append(links)
    if(r.track){
      if(count!==null&&state!=='unavailable')note(fmt(count)+' observed merges · '+fmt(r.track[3])+' eligible authors. '+(r.track[4]?fmt(r.track[4])+' markers are unresolved.':''))
      else note('Merge history is unavailable or awaiting collection.')
      links.append(link('PR history','../?repo='+encodeURIComponent(r.repo)+'#leaderboards'))
      if(r.contributors)note(fmt(r.contributors[0])+' contributor accounts sampled on '+r.contributors[2].slice(0,10)+(r.contributors[1]?'.':' · partial list.'))
    }
    if(r.gh){
      const [rid,uid,org,page]=r.gh
      note('GitHub language search · '+data.githubPages[page][2].slice(0,10)+' · repository '+rid+' · '+(org?'organization':'user')+' '+uid+'. Language labels can include mixed projects.')
      links.append(link('Owner ↗',gh+r.repo.split('/')[0]))
      if(!org&&accounts.has(uid))links.append(link('Owner profile','../profiles/?id='+uid))
    }
    if(r.pkg||r.dependency){
      const [pkg,rev]=r.pkg||r.dependency
      const proof=gh+'leanprover/reservoir-index/blob/'+data.reservoir+'/'+encode(pkg.toLowerCase())
      links.append(link((r.pkg?'Reservoir package ':'Cited by ')+pkg+' ↗',proof+(r.pkg?'/metadata.json':'/versions.json')))
      if(rev)links.append(link('Source pin ↗',repo+'/tree/'+rev))
      if(r.dependency)note('Historical direct dependency reference. The cited source may have moved.')
    }
    function example(sha,path){
      details.append(box('line',link(path,repo+'/blob/'+sha+'/'+encode(path),'path'),
        link('Raw Lean ↗','https://raw.githubusercontent.com/'+r.repo+'/'+sha+'/'+encode(path))))
    }
    if(r.legacy){
      const s=data.legacySource,i=r.legacy.identity
      note('Listed in the historical Lean 3 community registry; current version, build and authorship are not inferred.')
      if(s)links.append(link('Pinned legacy registry ↗',gh+s.repo+'/blob/'+s.revision+'/'+s.path))
      if(i){
        note('Observed GitHub repository '+i.githubId+' · '+i.observedDate+' · '+i.leanVersion+
          ' · '+fmt(i.files.length)+' Lean source paths at a fixed revision · license unknown.')
        links.append(link('Lean 3 package ↗',repo+'/blob/'+i.head+'/'+i.packagePath))
        for(const [path] of i.files.slice(0,4))example(i.head,path)
      }
    }
    if(r.giga){
      const [n,sha,path,partial,cached]=r.giga
      note('GigaLean · '+fmt(n)+' files'+(partial?' · truncated':'')+(cached?' · cached':'')+(sha?' · '+sha.slice(0,12):' · no standard commit pin'))
      links.append(link('File finder','../finder/?repo='+encodeURIComponent(r.repo)))
      if(path)example(sha,path)
    }
    if(r.tree){
      const [sha,n,paths,distinct,exclusive]=r.tree
      note('Direct Git tree · '+fmt(n)+' paths · '+fmt(distinct)+' distinct contents · '+fmt(exclusive)+' found only here within the 30-tree comparison. Showing the first '+paths.length+'.')
      for(const [path] of paths)example(sha,path)
    }
    return details
  }
  const q=$('query'),filter=$('filter'),size=15
  if(Object.hasOwn(filters,params.get('filter')))filter.value=params.get('filter')
  q.value=params.get('q')||''
  let page=0
  const sorted=data.rows.sort((a,b)=>(b.track?.[4]||0)-(a.track?.[4]||0)||
    Number(!!b.track)-Number(!!a.track)||(b.track?.[3]||0)-(a.track?.[3]||0)||a.repo.localeCompare(b.repo))
  function update(){
    const term=q.value.trim().toLowerCase()
    const rows=sorted.filter(r=>filters[filter.value](r)&&(!term||
      [r.repo,r.pkg?.[0],r.dependency?.[0],r.gh?.[1],r.giga?.[2],...(r.tree?.[2]||[]).map(x=>x[0]),r.legacy?.identity?.leanVersion,...(r.legacy?.identity?.files||[]).map(x=>x[0])]
        .some(s=>s&&String(s).toLowerCase().includes(term))))
    const start=page*size
    $('count').textContent=rows.length?fmt(start+1)+'–'+fmt(Math.min(start+size,rows.length))+' of '+fmt(rows.length):'No matching projects'
    $('results').replaceChildren(...rows.slice(start,start+size).map(render))
    $('back').disabled=page===0
    $('forward').disabled=start+size>=rows.length
    const url=new URL(location.href)
    if(filter.value==='all')url.searchParams.delete('filter')
    else url.searchParams.set('filter',filter.value)
    if(term)url.searchParams.set('q',q.value)
    else url.searchParams.delete('q')
    history.replaceState(null,'',url)
  }
  q.oninput=filter.onchange=()=>{page=0;update()}
  $('back').onclick=()=>{page--;update()}
  $('forward').onclick=()=>{page++;update()}
  $('showTrees').onclick=()=>{q.value='';filter.value='direct';page=0;update()}
  update()
  $('loading').hidden=true
  $('overview').hidden=false
  if(['#results','#copies'].includes(location.hash))$(location.hash.slice(1)).scrollIntoView()
}
Promise.all([json('index.json'),json('../profiles/index.json')]).then(([data,profiles])=>show(data,profiles)).catch(e=>{
  $('loading').textContent='Matching source snapshots are unavailable. Please reload after the next build.'
  console.error(e)
})
