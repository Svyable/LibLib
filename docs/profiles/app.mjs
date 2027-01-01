// SPDX-License-Identifier: 0BSD
import {profileClaims} from '../claims/links.mjs'
import {concentration} from './breakdown.mjs'
import {measures,formal,standings,directoryRow,outsideNamespace,externalProjects} from './metrics.mjs'
import {getResearch,research} from './research.mjs'
import {evidencePanel} from './evidence.mjs'
import {loadReuse,profileRemovals} from '../reuse/removal.mjs'
import {primaryProjects} from './projects.mjs'
import {buildIdentityIndex} from './identity.mjs'
import {gigaURL} from './links.mjs'
import {mountActivityTimeline,graphSubjects} from '../contribution-events/timeline.mjs'
const $=id=>document.getElementById(id)
const main=$('main'),params=new URLSearchParams(location.search),hero=129682319
const fmt=n=>Number(n).toLocaleString('en-US')
const date=s=>String(s).slice(0,10)
const node=(tag,txt='',cls='')=>{
  const e=document.createElement(tag)
  e.textContent=txt
  e.className=cls
  return e
}
function box(cls,...children){const e=node('div','',cls);e.append(...children);return e}
const para=s=>node('p',s)
const line=(...children)=>box('line',...children)
const github=repo=>'https://github.com/'+repo
const link=(title,href,cls='')=>{
  const a=node('a',title.replace(/ ↗$/, ' →'),cls)
  const u=new URL(href,location.href)
  if(u.origin!==location.origin&&u.protocol!=='https:')throw Error('Invalid URL')
  a.href=u.href
  return a
}
function button(title,fn,cls=''){
  const b=node('button',title,cls)
  b.onclick=fn
  return b
}
function control(labels,selected,change,cls='chips'){
  const e=box(cls)
  for(const title of labels){
    const b=button(title,()=>{
      for(const child of e.children)child.setAttribute('aria-pressed',String(b===child))
      change(title)
    })
    b.setAttribute('aria-pressed',String(title===selected))
    e.append(b)
  }
  return e
}
function metric(label,value,detail){
  return box('metric',node('span',label),node('strong',fmt(value)),node('small',detail))
}
function kpi(n,label){return box('',node('b',fmt(n),'big'),node('span',label))}
const slug=s=>/^[\w.-]+\/[\w.-]+$/.test(s)
function table(names,rows,nums=[]){
  const t=node('table'),head=t.createTHead().insertRow(),body=t.createTBody()
  names.forEach((label,i)=>head.append(node('th',label,nums.includes(i)?'num':'')))
  for(const cells of rows){
    const row=body.insertRow()
    for(const [i,value] of cells.entries()){
      const td=row.insertCell()
      if(nums.includes(i))td.className='num'
      td.append(value)
    }
  }
  return box('scroll',t)
}
function paginate(host,rows,render,size=15,initial=0){
  let page=Math.floor(initial/size)
  function display(){
    if(!rows.length){host.replaceChildren(para('No records match this selection.'));return}
    const start=page*size
    const prev=button('← Previous',()=>{page--;display()})
    const next=button('Next →',()=>{page++;display()})
    prev.disabled=page===0
    next.disabled=start+size>=rows.length
    const text=fmt(start+1)+'–'+fmt(Math.min(start+size,rows.length))+' of '+fmt(rows.length)
    host.replaceChildren(box('pager',node('span',text),box('chips',prev,next)),render(rows.slice(start,start+size)))
  }
  display()
}
function select(values,handler){
  const sel=node('select')
  sel.setAttribute('aria-label','Sort by')
  for(const v of values)sel.add(new Option(v,v))
  sel.onchange=()=>handler(sel.value)
  return sel
}
async function load(path){
  const r=await fetch(path)
  if(!r.ok)throw Error('Source unavailable')
  return r.json()
}
function monogram(name){
  const holder=box('seal')
  holder.setAttribute('aria-hidden','true')
  holder.innerHTML='<svg viewBox="0 0 100 100" width="100%"><circle cx="50" cy="50" r="46" fill="#162a3a" stroke="#39566b"/><ellipse cx="50" cy="50" rx="48" ry="27" transform="rotate(-40 50 50)" fill="none" stroke="#628ca3"/><circle cx="50" cy="50" r="31" fill="#1b3e49" stroke="#79e5ca"/><circle cx="78" cy="13" r="5" fill="#ffcc80"/><circle cx="15" cy="78" r="4" fill="#b5a6fa"/><text x="50" y="60" font-size="29" font-weight="650" text-anchor="middle" fill="#b6ffea"></text></svg>'
  holder.querySelector('text').textContent=name.slice(0,2).toUpperCase()
  return holder
}
const displayCount=(key,v)=>v?fmt(key==='credit'?v/1000:v):'—'
const jump=(id,key)=>'?directory=1&sort='+key+'&focus='+id
const rankText=(ranking,v)=>ranking.place(v)?'#'+fmt(ranking.place(v))+' of '+fmt(ranking.size):'—'

function directory(d,aliases=new Map()){
  document.title='Explore contributors · LibLib'
  const search=node('input')
  search.type='search'
  search.id='filter'
  search.placeholder='GitHub name or ID, public alias or GigaLean handle'
  search.setAttribute('aria-label',search.placeholder)
  search.value=params.get('q')||''
  const accounts=new Map(d.index.map(a=>[a[0],a]))
  const linked=new Map(d.directory.filter(r=>r[6]).map(r=>[r[6],r]))
  let view=params.get('view')==='giga'?'GigaLean':params.get('view')==='linked'?'Linked':'LibLib'
  const host=box(''),tools=box('searchbar'),intro=para('')
  const bylines=link('Search formalization bylines →','bylines.html','action primary')
  const projects=primaryProjects(d)
  const picker=node('select'),status=para('')
  status.id='project-status'
  status.setAttribute('role','status')
  picker.setAttribute('aria-label','Filter contributors by primary repository')
  picker.add(new Option('All primary repositories',''))
  for(const {repo} of [...projects.values()].sort((a,b)=>a.repo.localeCompare(b.repo)))
    picker.add(new Option(repo,repo))
  const requested=params.get('project')
  if(requested){
    const project=projects.get(requested.toLowerCase())
    if(!project)picker.add(new Option('Unknown primary repository',requested))
    picker.value=project?.repo||requested
  }
  picker.onchange=()=>{focus=0;update()}
  intro.className='directory-note'
  let sort=params.get('sort'),focus=Number(params.get('focus'))
  function update(){
    const q=search.value.toLowerCase().trim().replace(/^@/,'')
    bylines.href='bylines.html'+(q?'?'+new URLSearchParams({q:search.value}):'')
    const giga=view==='GigaLean'
    const scoped=!giga&&!!picker.value
    const project=scoped&&projects.get(picker.value.toLowerCase())
    const pool=giga?d.directory:d.index
    const name=giga?0:1
    const info=giga?formal:measures
    const [col,,detail]=info[sort]??[null,'Name','Alphabetical listing.']
    const filtered=pool.filter(r=>{
      if(scoped&&!project?.counts?.has(r[0]))return false
      if(view==='Linked'&&!linked.has(r[0]))return false
      const fields=giga?[r[0],r[6],accounts.get(r[6])?.[1]]:[r[0],r[1],linked.get(r[0])?.[0],...(aliases.get(r[0])||[])]
      return !q||fields.some(v=>v&&String(v).toLowerCase().includes(q))
    })
    filtered.sort((a,b)=>(col?(b[col]||0)-(a[col]||0):0)||a[name].localeCompare(b[name])||(giga?0:a[0]-b[0]))
    const rank=col&&!giga?standings(pool,col):null
    const when=sort==='world'||sort==='commits'?date(d.world):sort==='credit'||sort==='work'?d.release:date(d.at)
    intro.textContent=giga?'GigaLean · '+date(d.gigaAt)+' · Repository totals include forks and shared work.':
      detail+' '+(rank?fmt(rank.size)+' accounts with records · '+when+'. Ranks stay fixed when filtering. ':'')+'A dash means no observation.'
    const query=new URLSearchParams({directory:1,sort})
    status.hidden=!scoped
    if(scoped){
      query.set('project',picker.value)
      status.textContent='This repository is outside the tracked primary list. Choose a listed project.'
      if(project){
        const {repo,counts,status:coverage}=project
        const summary=!counts?'Project breakdown unavailable.':counts.size?
          fmt(filtered.length)+' of '+fmt(counts.size)+' observed accounts shown. Project PRs link to receipts. All other columns use the full directory.':
          'No eligible accounts observed.'
        status.textContent=repo+' · '+date(d.at)+' UTC · History '+coverage+'. '+summary+
          (coverage==='complete'?'':' Coverage is incomplete. Missing records are unknown.')
      }
    }
    if(view!=='LibLib')query.set('view',giga?'giga':'linked')
    if(q)query.set('q',search.value)
    if(focus)query.set('focus',focus)
    history.replaceState(null,'','?'+query)
    const columns=[...new Set([...(rank?[sort]:[]),'primary','outside','shared','repos','month','fork'])].slice(0,5)
    const index=focus&&!giga?filtered.findIndex(r=>r[0]===focus):-1
    paginate(host,filtered,rows=>{
      if(giga)return table(['GigaLean','LibLib','Formal files','Declarations','Repos','Papers'],rows.map(([h,kind,f,c,r,p,id])=>[
        ([...graphSubjects.values()].includes(h.toLowerCase())?line(link('@'+h+' ↗',gigaURL(h)),link('Bounded graph','../contribution-graph/?login='+encodeURIComponent(h))):link('@'+h+' ↗',gigaURL(h))),id?link(accounts.get(id)[1],'?id='+id):'—',fmt(f),fmt(c),fmt(r),fmt(p)]),[2,3,4,5])
      function receipts([id,login]){
        const count=project.counts.get(id)
        const a=link(fmt(count),'?id='+id+'&tab=activity&repo='+encodeURIComponent(project.repo)+'#receipts')
        a.setAttribute('aria-label',fmt(count)+' merged PRs by '+login+' in '+project.repo)
        return a
      }
      const result=table(['Rank','Contributor',...(scoped?['Project PRs']:[]),...columns.map(k=>measures[k][1]),'GigaLean'],rows.map(r=>[
        rank?.place(r[col])?'#'+fmt(rank.place(r[col])):'—',link(r[1],'?id='+r[0]),
        ...(scoped?[receipts(r)]:[]),
        ...columns.map(k=>displayCount(k,r[measures[k][0]])),linked.has(r[0])?link('@'+linked.get(r[0])[0]+' ↗',gigaURL(linked.get(r[0])[0])):'—'
      ]),[0,...Array.from({length:columns.length+Number(scoped)},(_,i)=>i+2)])
      rows.forEach((r,i)=>{if(r[0]===focus)result.querySelector('tbody').rows[i].className='focused'})
      return result
    },25,Math.max(0,index))
  }
  function reset(v){
    view=v
    const info=view==='GigaLean'?formal:measures
    const opts=Object.keys(info).concat('name')
    if(!opts.includes(sort))sort=opts[0]
    const labels=opts.map(k=>info[k]?.[1]??(view==='GigaLean'?'Handle':'Name'))
    const chooser=select(labels,x=>{sort=opts[labels.indexOf(x)];focus=0;update()})
    chooser.value=labels[opts.indexOf(sort)]
    tools.replaceChildren(search,...(view==='GigaLean'?[]:[picker]),chooser)
    update()
  }
  search.oninput=()=>{focus=0;update()}
  main.replaceChildren(box('hero',box('',node('span','LibLib / Public directory','eyebrow'),node('h1','Contributors')),bylines),
    box('sheet',box('metrics',metric('GitHub accounts',d.accounts,'Across LibLib'),metric('Linked profiles',d.matched,'GigaLean matches'),metric('GigaLean profiles',d.directory.length,'Researchers and groups'),metric('Primary PR authors',d.primary,'Observed in tracked libraries'))),
    box('focus',link('View Svyable →','?id='+hero),link('Inspect coverage and raw Lean files →','../census/'),node('span','Only tracked merges contribute to PR ranks.')),
    control(['LibLib','Linked','GigaLean'],view,v=>{focus=0;sort=null;reset(v)},'tabs'),tools,status,intro,host)
  reset(view)
}
function profileHighlights(a,data){
  const links=box('highlights')
  function add(n,singular,plural,tab){
    if(n)links.append(link(fmt(n)+' '+(n===1?singular:plural),'?id='+a.id+'&tab='+tab+'#content'))
  }
  const reviews=(a.evidence?.discussions.filter(x=>x.kind==='review').length||0)+(a.reviews?.length||0)
  add(a.reviewedBy?.length,'PR reviewed by Svyable','PRs reviewed by Svyable','credits')
  add(a.contributions.length,'credited work','credited works','credits')
  if(!data?.reviews)add(reviews,'sampled review','sampled reviews','credits')
  add(a.evidence?.reuse.reduce((n,r)=>n+r.distinctUses,0),'sampled proof use','sampled proof uses','credits')
  if(a.evidence?.reuse.length)loadReuse().then(({reuse,removal})=>{
    for(const direction of ['reuseOut','reuseIn']){
      const tests=profileRemovals(removal,a.id,direction)
      if(!tests)continue
      const providing=direction==='reuseOut'
      const matches=a.evidence.reuse.filter(r=>r[providing?'provider':'consumer'].id===String(a.id))
      if(matches.reduce((n,r)=>n+r.distinctUses,0)!==tests.total||
        !matches.every(r=>r.observedAt===reuse.observedAt&&r.clients.every(c=>
          reuse.groups.some(g=>g.client.head===c.head&&g.client.number===c.number&&g.client.repository===c.repository))))continue
      const label=providing?'supplied':'used'
      links.append(link('MEL uses '+label+' · '+tests.original+' of '+tests.total+' verified in original modules · '+tests.adapted+' in an adapted example · '+tests.day,'../reuse/#removals'))
    }
  }).catch(()=>{}) // Retain the source-only highlight if replay evidence cannot be validated.
  if(!data?.['source-scan'])add(a.inventory?.projects.length,'Lean project in scan','Lean projects in scan','repositories')
  if(!links.children.length)add(a.world.length,'sampled project','sampled projects','world')
  if(!links.children.length&&a.giga)add(a.giga.rows.length,'GigaLean repository','GigaLean repositories','repositories')
  return links
}
function summary(a,d,row){
  const g=a.giga,stats=box('sheet')
  const activity=a.main||a.fork
  const top=activity?['primary','outside','shared','repos']:['world','commits','work','credit']
  const tiles=box('metrics')
  for(const key of top){
    const [i,label,description]=measures[key],v=row[i],ranking=standings(d.index,i)
    const tile=box('metric',node('span',label),node('strong',displayCount(key,v)))
    tile.title=description
    if(v)tile.append(link(rankText(ranking,v)+' →',jump(a.id,key)))
    else tile.append(node('small','No record'))
    tiles.append(tile)
  }
  stats.append(line(node('span',activity?'Tracked primary merges':'LibLib / Sampled activity','eyebrow'),
    link('Compare all ranks →','?id='+a.id+'&tab=compare#content')),tiles)
  if(activity){
    const sub=box('breakdown')
    if(a.bases){
      const p=a.bases.primary
      sub.append(node('span',fmt(p.default)+' default branch · '+fmt(p.other)+' other'+(p.unknown?' · '+fmt(p.unknown)+' unknown':'')))
    }
    for(const [n,label] of [[a.main-row[10],'in own namespace'],[a.fork,'fork merges']]){
      const el=node('span')
      el.append(node('b',fmt(n)), ' '+label)
      sub.append(el)
    }
    sub.append(node('span',date(d.at)+' UTC · '+d.complete+'/'+d.sources+' complete histories'))
    const gaps=(d.histories||[]).reduce((n,r)=>n+r[3],0)
    const caution=box('info')
    caution.append(node('strong','Sample ranks only. '),'Outside excludes each account’s own namespace. Multi-author requires two observed PR authors. ',
      link(fmt(gaps)+' unresolved merge markers · Inspect coverage →','../census/?id='+a.id))
    stats.append(sub,caution)
    const audit=concentration(a,d,{node,box,line,link,fmt})
    if(audit){
      stats.append(audit)
      if(location.hash==='#sensitivity'){
        audit.open=true
        requestAnimationFrame(()=>audit.scrollIntoView())
      }
    }
  }else stats.append(para('World sample · '+date(d.world)+' · Credit ledger · '+d.release))
  if(a.identityOnly){
    const r=a.identityAssociation.receipt
    stats.append(box('info',node('strong','Repository owner · discovery only'),
      node('span','Public ownership links this account to '+r.repo+'. It does not establish individual authorship or earn PR credit.'),
      link('Owner record →',a.identityAssociation.source?'../census/?q='+encodeURIComponent(r.repo)+'#results':r.githubMetadataURL)))
  }
  if(g){
    const cohort=g.entity==='org'?'organizations':'researchers'
    const detail=box('info',document.createTextNode('Repository totals include forks and shared work. Individual authorship is unknown.'),
      link('Source snapshot ↗',github('ricfulop/mit-cba-gigalean')+'/blob/'+d.revision+'/api/profiles.json'))
    const cohortRows=d.directory.filter(r=>r[1]===g.entity)
    const tiles=box('metrics')
    const counts=[,,g.files,g.decls,g.rows.length,g.papers.length]
    for(const [i,label] of Object.values(formal)){
      const v=counts[i]
      const rank=v?'#'+fmt(1+cohortRows.filter(r=>r[i]>v).length)+' by '+label.toLowerCase():'No linked record'
      tiles.append(metric(label,v,rank))
    }
    const head=line(node('span','GigaLean / Repository footprint','eyebrow'),node('span',date(d.gigaAt)+' · '+fmt(g.size)+' '+cohort,'label'))
    head.classList.add('formal')
    stats.append(head,tiles,detail)
  }else stats.append(para('No unambiguous GigaLean match in this snapshot.'))
  const external=row[10]&&externalProjects(a,d.catalog)
  if(external?.total){
    const panel=node('details','','rank-check')
    panel.id='external-projects'
    const {total,matched,rows}=external
    panel.append(node('summary','Outside namespace · '+fmt(matched)+' of '+fmt(total)+' primary PRs in projects listed by GigaLean'),
      para('LibLib merges through '+date(d.at)+' UTC. Catalog cards match repository names on '+date(d.catalog.at)+'. A card does not establish that its pinned revision includes a PR.'),
      table(['Project','Primary PRs','GigaLean catalog',...(g?['On profile']:[])],
        rows.map(({repo,count,card,listed})=>[repo,
          link(fmt(count)+' →','?id='+a.id+'&tab=activity&repo='+encodeURIComponent(repo)+'#receipts'),
          card?link('Record ↗',card):'—',...(g?[listed?'Yes':'No']:[])]),[1]),
      node('small','A dash means no matching catalog card in this sample.'+
        (g?' Profile entries use the separate '+date(d.gigaAt)+' attribution snapshot.':'')+' These PRs already count toward primary activity.'))
    stats.append(panel)
    if(location.hash==='#external-projects'){
      panel.open=true
      requestAnimationFrame(()=>panel.scrollIntoView())
    }
  }
  return stats
}
function rankTable(a,d,row){
  const root=box('panel')
  const rows=Object.entries(measures).map(([key,[i,label,scope]])=>{
    const v=row[i],rank=standings(d.index,i)
    const name=node('div','','definition')
    name.append(node('b',label),node('small',scope))
    return [name,displayCount(key,v),v?link(rankText(rank,v)+' →',jump(a.id,key)):'—']
  })
  root.append(node('h2','LibLib rankings'),
    para('Each rank compares accounts with a positive observation for that measure. Equal counts share a place. A dash means no observation.'),
    para('Merges through '+date(d.at)+' UTC · World sample '+date(d.world)+(d.worldStale?' (last available)':'')+' · Credits '+d.release+'.'),
    table(['Measure','Count','Rank'],rows,[1,2]))
  return root
}
function activity(a,d){
  const root=box(''),chart=box('panel'),leaders=box('panel'),receipts=box('panel')
  const plot=node('div');plot.id='plot'
  const readout=para('');readout.id='readout';readout.setAttribute('aria-live','polite')
  const figures=box('kpis'),dates=box('dates line'),end=Date.parse(date(d.at)),day=86400000
  const range=select(['30 days','90 days','1 year','All dates'],()=>render())
  range.setAttribute('aria-label','Activity period')
  let role='Primary',repo='',bucket=null
  let requested=a.merges.find(r=>r[1]===params.get('repo'))
  const baseNote=para('')
  const chooser=control(['Primary','Outside namespace','Forks'],role,v=>{role=v;render()})
  chart.append(line(node('h2','Merged pull requests'),range),para(fmt(a.merges.filter(([,r,,f])=>!f&&outsideNamespace(a.login,r)).length)+' primary merges outside '+a.login+'’s namespace across all dates. Grouped by UTC merge date.'),figures,chooser,baseNote,plot,dates,readout)
  const labels=['30 days','90 days','1 year']
  function render(){
    repo=requested?.[1]||'';requested=null;bucket=null
    const rows=a.merges.filter(([,r,,fork])=>role==='Forks'?fork:!fork&&(role==='Primary'||outsideNamespace(a.login,r)))
    const base=a.bases?.[role==='Forks'?'fork':'primary']
    baseNote.hidden=!base||role==='Outside namespace'
    if(!baseNote.hidden)baseNote.textContent='All dates · '+fmt(base.default)+' to the registered default branch · '+fmt(base.other)+' to other branches'+(base.unknown?' · '+fmt(base.unknown)+' unknown':'')
    const first=rows.length?Date.parse(rows.at(-1)[0]):end
    const n=[30,90,365][labels.indexOf(range.value)]||Math.max(1,1+Math.round((end-first)/day))
    const from=end-day*(n-1)
    const active=rows.filter(r=>Date.parse(r[0])>=from)
    const width=Math.max(1,Math.ceil(n/30))
    const bins=Array.from({length:Math.ceil(n/width)},(_,i)=>({count:0,start:new Date(from+i*width*day).toISOString().slice(0,10),end:new Date(Math.min(end,from+((i+1)*width-1)*day)).toISOString().slice(0,10)}))
    const groups=new Map()
    for(const [t,r] of active){
      bins[Math.floor((Date.parse(t)-from)/(width*day))].count++
      groups.set(r,1+(groups.get(r)||0))
    }
    figures.replaceChildren(kpi(active.length,'In period'),kpi(groups.size,'Repositories'),kpi(rows.length,'All dates'))
    dates.replaceChildren(node('span',bins[0].start),node('span',width===1?'Daily':width+' days per bar'),node('span',bins.at(-1).end))
    const peak=Math.max(1,...bins.map(b=>b.count))
    const rest=active.length?'Select a bar to inspect its PRs.':'No recorded merges in this selection.'
    readout.textContent=rest
    plot.replaceChildren()
    for(const b of bins){
      const label=b.start+(b.start===b.end?'':' to '+b.end)+' · '+fmt(b.count)+' merges'
      const col=button('',()=>{
        bucket=bucket===b?null:b
        for(const c of plot.children)c.setAttribute('aria-pressed',String(c===col&&!!bucket))
        readout.textContent=bucket?label:rest
        show()
      })
      col.style.setProperty('--h',100*b.count/peak+'%')
      col.disabled=!b.count
      col.title=label;col.setAttribute('aria-label',label);col.setAttribute('aria-pressed','false')
      col.onfocus=col.onmouseenter=()=>{if(!bucket)readout.textContent=label}
      col.onblur=col.onmouseleave=()=>{if(!bucket)readout.textContent=rest}
      plot.append(col)
    }
    const sorted=[...groups].sort((x,y)=>y[1]-x[1])
    leaders.replaceChildren(node('h3','Top destinations'),para('Choose a repository to see the merged PRs.'))
    for(const [name,total] of sorted.slice(0,6)){
      const pick=link(name,'#receipts')
      pick.onclick=()=>{repo=name;show()}
      const bar=node('i');bar.style.width=100*total/sorted[0][1]+'%'
      leaders.append(box('bar',line(pick,node('span',fmt(total))),bar))
    }
    if(!groups.size)leaders.append(para('No destinations in this period.'))
    const sel=select(['All repositories',...sorted.map(x=>x[0])],v=>{repo=v==='All repositories'?'':v;show()})
    sel.setAttribute('aria-label','Filter pull requests by repository')
    function show(){
      sel.value=repo||'All repositories'
      const matches=active.filter(([t,r])=>(!repo||r===repo)&&(!bucket||(t>=bucket.start&&t<=bucket.end)))
      const host=box('stack')
      receipts.id='receipts'
      receipts.replaceChildren(line(node('h3','Merge records'),sel))
      if(bucket)receipts.append(button('Clear date filter ×',()=>{bucket=null;for(const c of plot.children)c.setAttribute('aria-pressed','false');readout.textContent=rest;show()}))
      receipts.append(host)
      paginate(host,matches,page=>table(['Merge date','Repository','Pull request','Evidence'],page.map(([t,r,k,,method,sha])=>[
        t,link(r,github(r)),link('#'+k+' ↗',github(r)+'/pull/'+k),
        method&&/^[0-9a-f]{40}$/.test(sha)?link(method==='tauceti-queue'?'Tau Ceti queue':'Mathlib Bors',github(r)+'/commit/'+sha):'GitHub native'
      ])),10)
    }
    show()
  }
  root.append(box('grid',chart,leaders),receipts,mountActivityTimeline(a.id))
  range.value=!requested&&a.merges.some(r=>!r[3]&&Date.parse(r[0])>=end-29*day)?'30 days':'All dates'
  if(requested?.[3]||(!a.main&&a.fork))chooser.lastChild.click()
  else render()
  return root
}
function repositories(a,d){
  const g=a.giga,inv=a.inventory,root=box('panel'),items=new Map()
  const tracking=new Map((d.tracking||[]).map(([r,role,status])=>[r.toLowerCase(),role+' · '+status]))
  function item(name){
    const key=name.toLowerCase()
    if(!items.has(key))items.set(key,{name,track:tracking.get(key),merges:0})
    return items.get(key)
  }
  for(const [name,f,c] of g?.rows||[])Object.assign(item(name),{f,c})
  for(const p of inv?.projects||[])Object.assign(item(p.repo),{name:p.repo,sha:p.sha,files:p.files})
  for(const [,name,,fork] of a.merges){
    const r=item(name)
    r.merges++;r.fork=fork
  }
  const rows=[...items.values()].sort((a,b)=>b.merges-a.merges||(b.files||0)-(a.files||0))
  const absent=rows.filter(r=>r.files&&r.f===undefined)
  root.append(node('h2','Repository coverage'))
  if(inv){
    const tracked=rows.filter(r=>r.files&&r.track).length
    root.append(para('GitHub inventory · '+date(inv.at)+' · '+fmt(inv.scanned)+' of '+fmt(inv.eligible)+' eligible repositories scanned. Public, non-fork, non-archived repositories only.'+(inv.stale?' Last available inventory.':'')),
      box('kpis',kpi(inv.projects.length,'With Lean files'),kpi(tracked,'In merge tracking'),kpi(absent.length,'Outside GigaLean profile'),kpi(inv.projects.reduce((n,p)=>n+p.files,0),'Lean files in scan')))
    if(!inv.complete)root.append(node('p','Partial scan · '+inv.omitted+' omitted. See the inventory in the JSON export.','status'))
  }
  root.append(para('Includes PR destinations, even when absent from the GigaLean profile. Select a merge count to inspect the records. A dash means no observation.'))
  if(inv)root.append(para('GitHub counts .lean files outside common build and dependency directories. GigaLean reports repository totals, including shared work.'))
  const host=box(''),search=node('input')
  search.type='search';search.placeholder='Filter repositories';search.setAttribute('aria-label','Filter repositories')
  let mode='All'
  const filters={'All':()=>true,'PR destinations':r=>r.merges,'Untracked':r=>!r.track}
  if(g)filters.GigaLean=r=>r.f!==undefined
  if(inv)filters['Outside GigaLean']=r=>r.files&&r.f===undefined
  function update(){
    const visible=rows.filter(r=>r.name.toLowerCase().includes(search.value.toLowerCase().trim())&&filters[mode](r))
    paginate(host,visible,page=>table(['Repository','Merged PRs','LibLib tracking',...(inv?['GitHub scan']:[]),...(g?['Formal files','Declarations']:[])],page.map(r=>[
      slug(r.name)?box('line',link(r.name,github(r.name)),link('Find files','../finder/?repo='+encodeURIComponent(r.name))):r.name,
      r.merges?link(fmt(r.merges),'?id='+a.id+'&tab=activity&repo='+encodeURIComponent(r.name)+'#receipts'):'—',
      node('span',r.track||'Untracked',r.track&&!r.track.endsWith('· complete')?'status':''),
      ...(inv?[r.sha?link(fmt(r.files)+' ↗',github(r.name)+'/tree/'+r.sha):'—']:[]),
      ...(g?[r.f===undefined?'—':fmt(r.f),r.c===undefined?'—':fmt(r.c)]:[])
    ]),[1,3,4,5]))
  }
  search.oninput=update
  root.append(box('searchbar',search,control(Object.keys(filters),mode,v=>{mode=v;update()})),host)
  update()
  if(g?.papers.length){
    root.append(node('h3','Linked paper IDs'))
    for(const id of g.papers)root.append(para(id))
  }
  return root
}
function credits(a){
  const root=box('panel',node('h2','Credited work'),para('Documented shares and separate upstream review evidence.'))
  if(a.credit){
    root.append(box('kpis',kpi(a.credit/1000,'Credits'),kpi(a.contributions.length,'Documented contributions')))
    for(const [k,role,title,c] of a.contributions)root.append(box('row',link(role+' · '+title,'../credit/#work/'+k),node('small',fmt(c/1000)+' credits')))
  }else root.append(para('No curated roles recorded yet.'))
  root.append(box('stack',link('Nominate a contribution →','../credit/#submit')))
  if(a.reviewedBy?.length){
    const records=node('details')
    records.append(node('summary','Reviews received from Svyable on '+a.reviewedBy.length+' sampled PRs'),
      para('These events identify the reviewer. They do not imply approval or add credit to the PR author.'))
    for(const r of a.reviewedBy)records.append(box('row',node('span',r.repo+' #'+r.number),
      box('entry-links',...r.sources.map((s,i)=>link('Review '+(i+1)+' ↗',s)))))
    root.append(records)
  }
  const evidence=evidencePanel(a)
  if(evidence)root.append(evidence)
  if(a.reviews?.length){
    root.append(box('stack',node('h3','Sampled PR approvals'),para('A review on the merged revision by this GitHub account. Independent attribution review is a separate process.')))
    for(const url of a.reviews)root.append(box('row',link(url.split('github.com/')[1].split('#')[0]+' ↗',url)))
  }
  return root
}
function world(a,d){
  const root=box('panel',node('h2','World index'),para('GitHub contributor counts in sampled projects on '+date(d.world)+'. Fields classify projects.'))
  if(a.world.length)root.append(box('kpis',kpi(a.world.length,'Sampled projects'),kpi(a.world.reduce((sum,r)=>sum+r[2],0),'Commit occurrences')),
    para('Counts can lag and include the same commit in more than one project.'+(d.worldStale?' Last available sample.':'')),table(['Project','Field','Commits'],a.world.map(([r,f,n])=>[link(r,github(r)+'/commits?author='+encodeURIComponent(a.login)),f,fmt(n)]),[2]))
  else root.append(para('No projects in the current sample.'))
  root.append(box('stack',link('Browse all fields →','../credit/world.html')))
  return root
}

function compare(a,d){
  const root=box('panel'),g=a.giga
  const sv=d.directory.find(row=>row[6]===hero)
  const current=d.directory.find(row=>row[6]===a.id)
  root.append(node('h2',a.id===hero?'Svyable in the GigaLean snapshot':'Compare with Svyable'))
  if(g&&sv){
    const cohort=d.directory.filter(r=>r[1]===g.entity)
    root.append(para('Rank is one plus the number of profiles with a strictly larger count in the same group. Ties share a place.'))
    const metrics=['Formal files','Declarations','Repositories','Linked papers']
    const position=i=>1+cohort.filter(r=>r[i]>current[i]).length
    const benchmark=metrics.map((label,i)=>{
      const k=i+2,top=[...cohort].sort((a,b)=>b[k]-a[k])[Math.min(99,cohort.length-1)][k]
      return [label,fmt(current[k]),current[k]?'#'+fmt(position(k)):'—',fmt(a.id===hero?top:sv[k])]
    })
    root.append(table(['Metric',a.login,'Rank',a.id===hero?'100th profile':'Svyable'],benchmark,[1,2,3]))
    root.append(para('Reference group · '+fmt(g.size)+' '+(g.entity==='org'?'organizations':'researchers')+' on '+date(d.gigaAt)+'. Snapshot ranks can differ from GigaLean’s live ordering.'))
  }else root.append(para('No unambiguous GigaLean match for this comparison.'))
  const s=d.index.find(r=>r[0]===hero)
  if(a.id!==hero&&s){
    root.append(box('stack',node('h3','LibLib activity')),table(['Metric',a.login,'Svyable'],[
      ['Primary PRs',fmt(a.main),fmt(s[2])],['Fork PRs',fmt(a.fork),fmt(s[3])],['Sampled projects',fmt(a.world.length),fmt(s[4])],['Credits',fmt(a.credit/1000),fmt(s[5]/1000)]
    ],[1,2]),link('Open Svyable →','?id='+hero))
  }
  root.append(box('stack',link('Explore the GigaLean directory →','?directory=1&view=giga')))
  return root
}
function display(a,d,row,data,aliases){
  const work=data&&research(a,data,{node,box,para,line,link,kpi,control,paginate,fmt,date})
  document.title=a.login+' · LibLib profile'
  const id=a.id,info=box('',node('span','Contributor / GitHub '+id,'eyebrow'),node('h1',a.login),
    profileHighlights(a,data))
  if(a.evidence?.roles.some(x=>x.value==='published'&&x.source==='https://mathecon.dev/'))
    info.querySelector('h1').after(link('MathEconLib core contributor ↗','https://mathecon.dev/#people','project-role'))
  const actions=box('actions'),explore=box('explore',link('Find projects','../finder/?q='+encodeURIComponent(a.login+'/')))
  for(const name of aliases.get(id)||[a.login]){
    explore.append(link('Search bylines for '+name,'bylines.html?'+new URLSearchParams({q:name})))
  }
  if(id===hero)explore.append(link('Explore a documented declaration','../declarations/?repo=matheconlib%2Fmatheconlib&q=%22poisson_variance_eq%22'))
  if(graphSubjects.has(id))explore.append(link('Contribution graph','../contribution-graph/?id='+id))
  if(a.giga)actions.append(link('GigaLean ↗',gigaURL(a.giga.handle),'action primary'))
  actions.append(link('GitHub ↗',github(a.login),'action'),button('Share',async()=>{
    const url=location.href
    try{await navigator.clipboard.writeText(url);$('notice').textContent='Profile link copied.'}
    catch{$('notice').replaceChildren(link('Permanent profile link',url))}
  }))
  const notice=para('');notice.id='notice';notice.setAttribute('role','status')
  const host=box('');host.id='content'
  const views={Activity:()=>activity(a,d),...work?.views,Repositories:()=>repositories(a,d),Claims:()=>profileClaims(id),Credits:()=>credits(a),World:()=>world(a,d),Compare:()=>box('',rankTable(a,d,row),compare(a,d))}
  const show=v=>{
    host.replaceChildren(views[v]())
    history.replaceState(null,'','?id='+id+'&tab='+v.toLowerCase())
  }
  const tab=Object.keys(views).find(v=>v.toLowerCase()===params.get('tab'))||(a.main+a.fork?'Activity':a.contributions.length||a.reviewedBy?.length?'Credits':a.giga?'Repositories':'World')
  const tabs=control(Object.keys(views),tab,show,'tabs')
  if(work)tabs.id='profile-tabs'
  if(work)for(const card of work.tiles.querySelectorAll('a')){
    const key=new URL(card.href).searchParams.get('tab')
    card.onclick=e=>{
      if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return
      e.preventDefault()
      tabs.children[Object.keys(views).findIndex(v=>v.toLowerCase()===key)].click()
      history.replaceState(null,'',card.href)
      tabs.scrollIntoView()
    }
  }
  const highlight=box('focus')
  if(a.inventory?.projects.length&&a.giga){
    const known=new Set(a.giga.rows.map(row=>row[0].toLowerCase()))
    const missing=a.inventory.projects.filter(p=>!known.has(p.repo.toLowerCase()))
    highlight.append(node('b',fmt(missing.length)+' additional Lean projects'),
      node('span','in the GitHub scan outside this GigaLean profile.'),
      link('Inspect coverage →','?id='+id+'&tab=repositories#content'))
  }else highlight.hidden=true
  const detail=node('details')
  detail.append(node('summary','Sources, coverage and export'))
  if(a.giga)detail.append(para('Matched through a unique public GitHub '+a.giga.match+'. This association does not authenticate the owner.'))
  detail.append(para('Primary and fork PRs use separate repository tracks. “Outside namespace” filters primary repositories by their owner name, without inferring independence. Credit and commit totals stay separate.'),
    box('stack actions',link('Account data',id===hero?'svyable.json':'data/'+id%64+'.json'),link('PR records','../receipts.json'),link('World sample','../credit/world.json'),link('Credit ledger','../credit/v1.json')))
  main.replaceChildren(box('hero',box('identity',monogram(a.login),info),actions),notice,...(work?[line(node('span','Contribution evidence','eyebrow'),node('small','Separate samples · Open a card for dates and sources','muted')),work.tiles]:[]),summary(a,d,row),highlight,explore,tabs,host,
    node('p','LibLib activity through '+date(d.at)+' UTC · '+d.complete+' of '+d.sources+' tracked libraries reported complete coverage. Missing records can change rankings.','note'),detail)
  host.replaceChildren(views[tab]())
}
async function start(){
  const d=await load('index.json')
  const aliases=new Map()
  try{
    const names=await load('name-aliases.json')
    const ids=buildIdentityIndex(d,names)
    for(const [id,entry] of ids.byId)if(entry.aliases.length)aliases.set(id,entry.aliases.map(x=>x.name))
  }catch{
    // Missing or conflicting public aliases must never suppress the account directory.
  }
  if(params.has('directory')){directory(d,aliases);return}
  const id=params.has('id')?Number(params.get('id')):hero
  const row=d.index.find(x=>x[0]===id)
  if(!row){
    main.replaceChildren(box('hero',node('h1','Account unavailable'),link('Search the directory →','?directory=1'),...(graphSubjects.has(id)?[link('Bounded contribution graph','../contribution-graph/?id='+id)]:[])))
    return
  }
  const a=id===hero?await load('svyable.json'):(await load('data/'+id%64+'.json'))[id]
  if(!a||a.id!==id||a.login!==row[1])throw Error('Snapshot mismatch')
  const calculated=directoryRow(a,d.at)
  if(d.version===3&&(calculated.some((n,i)=>n!==row[i])||a.place!==standings(d.index,2).place(a.main)))throw Error('Inconsistent account metrics')
  display(a,d,calculated,await getResearch(a,load),aliases)
  if(location.hash==='#content'&&$('profile-tabs'))$('profile-tabs').scrollIntoView()
  else if(['#receipts','#content'].includes(location.hash))$(location.hash.slice(1))?.scrollIntoView()
}
start().catch(e=>{
  main.replaceChildren(box('hero',node('h2','Account data unavailable'),link('Browse formalization bylines →','bylines.html'),link('Return to the contribution ledger','../credit/')))
  console.error(e)
})
