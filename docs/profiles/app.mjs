// SPDX-License-Identifier: 0BSD
import {profileClaims} from '../claims/links.mjs'
import {gigaURL} from './links.mjs'
import {mountActivityTimeline,graphSubjects} from '../contribution-events/timeline.mjs'
const $=id=>document.getElementById(id)
const main=$('main'),params=new URLSearchParams(location.search),hero=129682319
const fmt=n=>Number(n).toLocaleString('en-US')
const date=s=>String(s).slice(0,10)
const qty=(n,label)=>fmt(n)+' '+label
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
  const a=node('a',title,cls)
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
function paginate(host,rows,render,size=15){
  let page=0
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
function directory(d){
  document.title='Explore contributors · LibLib'
  const search=node('input')
  search.type='search'
  search.id='filter'
  search.placeholder='Search by GitHub name or ID, or GigaLean handle'
  search.setAttribute('aria-label',search.placeholder)
  search.value=params.get('q')||''
  const accounts=new Map(d.index.map(a=>[a[0],a]))
  const linked=new Map(d.directory.filter(r=>r[6]).map(r=>[r[6],r]))
  let view=params.get('view')==='giga'?'GigaLean':'LibLib'
  const host=box(''),tools=box('searchbar'),intro=para('')
  const options=['Primary PRs','Fork PRs','World projects','Credit','Name']
  const gOptions=['Formal files','Declarations','Repositories','Papers','Handle']
  let sort=0
  function update(){
    const q=search.value.toLowerCase().trim().replace(/^@/,'')
    const giga=view==='GigaLean'
    const pool=giga?d.directory:d.index
    const filtered=pool.filter(r=>{
      if(view==='Linked'&&!linked.has(r[0]))return false
      const fields=giga?[r[0],r[6],accounts.get(r[6])?.[1]]:[r[0],r[1],linked.get(r[0])?.[0]]
      return !q||fields.some(v=>v&&String(v).toLowerCase().includes(q))
    })
    filtered.sort((a,b)=>(sort<4?b[sort+2]-a[sort+2]:0)||a[giga?0:1].localeCompare(b[giga?0:1]))
    intro.textContent=giga?'Public GigaLean snapshot · '+date(d.gigaAt)+'. Repository counts include forks.':'Each row is a GitHub account. A dash means no observation in this sample.'
    const value=n=>n?fmt(n):'—'
    paginate(host,filtered,rows=>giga?
      table(['GigaLean','LibLib','Formal files','Declarations','Repos','Papers'],rows.map(([h,kind,f,c,r,p,id])=>[
        ([...graphSubjects.values()].includes(h.toLowerCase())?line(link('@'+h+' ↗',gigaURL(h)),link('Bounded graph','../contribution-graph/?login='+encodeURIComponent(h))):link('@'+h+' ↗',gigaURL(h))),id?link(accounts.get(id)[1],'?id='+id):'—',fmt(f),fmt(c),fmt(r),fmt(p)]),[2,3,4,5]):
      table(['Contributor','Primary PRs','Fork PRs','World projects','Credits','GigaLean'],rows.map(([id,name,m,f,w,c])=>[
        link(name,'?id='+id),value(m),value(f),value(w),value(c/1000),linked.has(id)?link('@'+linked.get(id)[0]+' ↗',gigaURL(linked.get(id)[0])):'—']),[1,2,3,4]),25)
  }
  function reset(v){
    view=v;sort=0
    const opts=view==='GigaLean'?gOptions:options
    tools.replaceChildren(search,select(opts,x=>{sort=opts.indexOf(x);update()}))
    update()
  }
  search.oninput=update
  main.replaceChildren(box('hero',box('',node('span','LibLib / Public directory','eyebrow'),node('h1','Contributors')),link('View Svyable →','?id='+hero,'action primary')),
    box('sheet',box('metrics',metric('GitHub accounts',d.accounts,'Across LibLib'),metric('Linked profiles',d.matched,'GigaLean matches'),metric('GigaLean profiles',d.directory.length,'Researchers and groups'),metric('Primary PR authors',d.primary,'Observed in tracked libraries'))),
    control(['LibLib','Linked','GigaLean'],view,reset,'tabs'),tools,intro,host)
  reset(view)
}
function summary(a,d){
  const g=a.giga
  const stats=box('sheet')
  if(!g){
    stats.append(line(node('span','LibLib activity','eyebrow'),node('span',date(d.at),'label')),
      box('metrics',metric('Primary PRs',a.main,'Observed merges'),metric('Fork PRs',a.fork,'Separate track'),metric('World projects',a.world.length,'Sampled projects'),metric('Credits',a.credit/1000,'Documented roles')),
      para('No unambiguous GigaLean match in this snapshot. Counts cover indexed activity only.'))
    return stats
  }
  const cohort=g.entity==='org'?'organizations':'researchers'
  const detail=box('info',document.createTextNode('Repository totals include forks and shared work. They do not measure individual authorship.'),
    link('Source snapshot ↗',github('ricfulop/mit-cba-gigalean')+'/blob/'+d.revision+'/api/profiles.json'))
  stats.append(line(node('span','GigaLean / Repository footprint','eyebrow'),node('span',date(d.gigaAt)+' · '+fmt(g.size)+' '+cohort,'label')),
    box('metrics',metric('Formal files',g.files,'#'+fmt(g.place)+' by files'),metric('Declarations',g.decls,'#'+fmt(g.declPlace)+' by declarations'),
      metric('Repositories',g.rows.length,'Distinct projects'),metric('Papers',g.papers.length,'Linked paper IDs')),detail)
  return stats
}

function activity(a,d){
  const root=box(''),chart=box('panel'),leaders=box('panel'),receipts=box('panel')
  const plot=node('div');plot.id='plot'
  const readout=para('');readout.id='readout';readout.setAttribute('aria-live','polite')
  const figures=box('kpis'),dates=box('dates line'),end=Date.parse(date(d.at)),day=86400000
  const range=select(['30 days','90 days','1 year','All dates'],()=>render())
  range.setAttribute('aria-label','Activity period')
  let role='Primary',repo='',bucket=null
  const chooser=control(['Primary','Outside namespace','Forks'],role,v=>{role=v;render()})
  chart.append(line(node('h2','Merged pull requests'),range),para(fmt(a.merges.filter(([,r,,f])=>!f&&r.split('/')[0].toLowerCase()!==a.login.toLowerCase()).length)+' primary merges outside '+a.login+'’s namespace across all dates. Grouped by UTC merge date.'),figures,chooser,plot,dates,readout)
  const labels=['30 days','90 days','1 year']
  function render(){
    repo='';bucket=null
    const rows=a.merges.filter(([,r,,fork])=>role==='Forks'?fork:!fork&&(role==='Primary'||r.split('/')[0].toLowerCase()!==a.login.toLowerCase()))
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
      paginate(host,matches,page=>table(['Merge date','Repository','Pull request'],page.map(([t,r,k])=>[t,link(r,github(r)),link('#'+k+' ↗',github(r)+'/pull/'+k)])),10)
    }
    show()
  }
  root.append(box('grid',chart,leaders),receipts,mountActivityTimeline(a.id))
  range.value=a.merges.some(r=>!r[3]&&Date.parse(r[0])>=end-29*day)?'30 days':'All dates'
  if(!a.main&&a.fork)chooser.lastChild.click()
  else render()
  return root
}
function repositories(a){
  const g=a.giga,inv=a.inventory,root=box('panel'),items=new Map()
  for(const [name,f,c,role] of g?.rows||[]){
    items.set(name.toLowerCase(),{name,f,c,role})
  }
  for(const p of inv?.projects||[]){
    const k=p.repo.toLowerCase()
    items.set(k,{...items.get(k),name:p.repo,sha:p.sha,files:p.files})
  }
  const rows=[...items.values()]
  const absent=rows.filter(r=>r.files&&r.f===undefined)
  root.append(node('h2','Repository coverage'))
  if(inv){
    root.append(para('GitHub inventory · '+date(inv.at)+' · '+fmt(inv.scanned)+' of '+fmt(inv.eligible)+' eligible repositories scanned. Public, non-fork, non-archived repositories only.'+(inv.stale?' Last available inventory.':'')),
      box('kpis',kpi(inv.projects.length,'With Lean files'),kpi(absent.length,'Outside GigaLean profile'),kpi(inv.projects.reduce((n,p)=>n+p.files,0),'Lean files in scan')))
    if(!inv.complete)root.append(node('p','Partial scan · '+inv.omitted+' omitted. See the inventory in the JSON export.','status'))
  }
  root.append(para('GigaLean counts come from its profile snapshot. The GitHub scan counts .lean files excluding common dependency and build directories. A dash means no count from that source.'))
  const host=box(''),search=node('input')
  search.type='search';search.placeholder='Filter repositories';search.setAttribute('aria-label','Filter repositories')
  let mode='All'
  function update(){
    const visible=rows.filter(r=>r.name.toLowerCase().includes(search.value.toLowerCase().trim())&&
      (mode==='All'||(mode==='GigaLean'?r.f!==undefined:r.f===undefined)))
    paginate(host,visible,page=>table(['Repository','Formal files','Declarations',...(inv?['GitHub scan']:[])],page.map(r=>[
      slug(r.name)?box('line',link(r.name,github(r.name)),link('Find files','../finder/?repo='+encodeURIComponent(r.name))):r.name,
      r.f===undefined?'—':fmt(r.f),r.c===undefined?'—':fmt(r.c),
      ...(inv?[r.sha?link(fmt(r.files)+' ↗',github(r.name)+'/tree/'+r.sha):'—']:[])
    ]),[1,2,3]))
  }
  search.oninput=update
  const tools=box('searchbar',search)
  if(inv)tools.append(control(['All','GigaLean','Outside GigaLean'],mode,v=>{mode=v;update()}))
  root.append(tools,host)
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
  if(a.reviews.length){
    root.append(box('stack',node('h3','Sampled PR approvals'),para('A review on the merged revision by this GitHub account. Independent attribution review is a separate process.')))
    for(const url of a.reviews)root.append(box('row',link(url.split('github.com/')[1].split('#')[0]+' ↗',url)))
  }
  return root
}
function world(a,d){
  const root=box('panel',node('h2','World index'),para('GitHub contributor counts in sampled projects on '+date(d.world)+'. Fields classify projects.'))
  if(a.world.length)root.append(table(['Project','Field','Commits'],a.world.map(([r,f,n])=>[link(r,github(r)+'/commits?author='+encodeURIComponent(a.login)),f,fmt(n)]),[2]))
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
function display(a,d){
  document.title=a.login+' · LibLib profile'
  const id=a.id,info=box('',node('span','Contributor / GitHub '+id,'eyebrow'),node('h1',a.login),
    para((a.place?'#'+fmt(a.place)+' of '+fmt(d.primary)+' by primary PRs · ':'')+fmt(a.main)+' primary merges · '+fmt(a.fork)+' fork merges'))
  const actions=box('actions',link('Find projects','../finder/?q='+encodeURIComponent(a.login+'/'),'action'))
  if(id===129682319)actions.append(link('Explore a documented declaration','../declarations/?repo=matheconlib%2Fmatheconlib&q=%22poisson_variance_eq%22','action'))
  if(graphSubjects.has(id))actions.append(link('Contribution graph','../contribution-graph/?id='+id,'action'))
  if(a.giga)actions.append(link('GigaLean ↗',gigaURL(a.giga.handle),'action primary'))
  actions.append(link('GitHub ↗',github(a.login),'action'),button('Share',async()=>{
    const url=new URL('?id='+id,location.href).href
    try{await navigator.clipboard.writeText(url);$('notice').textContent='Profile link copied.'}
    catch{$('notice').replaceChildren(link('Permanent profile link',url))}
  }))
  const notice=para('');notice.id='notice';notice.setAttribute('role','status')
  const host=box('');host.id='content'
  const views={Activity:()=>activity(a,d),Repositories:()=>repositories(a),Claims:()=>profileClaims(id),Credits:()=>credits(a),World:()=>world(a,d),Compare:()=>compare(a,d)}
  const show=v=>{
    host.replaceChildren(views[v]())
    history.replaceState(null,'','?id='+id+'&tab='+v.toLowerCase())
  }
  const tab=Object.keys(views).find(v=>v.toLowerCase()===params.get('tab'))||(a.main+a.fork?'Activity':a.contributions.length?'Credits':a.giga?'Repositories':'World')
  const tabs=control(Object.keys(views),tab,show,'tabs')
  const highlight=box('focus')
  if(a.inventory?.projects.length&&a.giga){
    const known=new Set(a.giga.rows.map(row=>row[0].toLowerCase()))
    const missing=a.inventory.projects.filter(p=>!known.has(p.repo.toLowerCase()))
    highlight.append(node('b',fmt(missing.length)+' additional Lean projects'),
      node('span','Across '+fmt(a.inventory.projects.length)+' public non-fork repositories with Lean files, these have no GigaLean profile entry.'),
      link('Inspect coverage →','?id='+id+'&tab=repositories'))
  }else highlight.hidden=true
  const detail=node('details')
  detail.append(node('summary','Sources, coverage and export'))
  if(a.giga)detail.append(para('Matched through a unique public GitHub '+a.giga.match+'. This association does not authenticate the owner.'))
  detail.append(para('Primary and fork PRs use separate repository tracks. “Outside namespace” filters primary repositories by their owner name, without inferring independence. Credit and commit totals stay separate.'),
    box('stack actions',link('Account data',id===hero?'svyable.json':'data/'+id%64+'.json'),link('PR records','../receipts.json'),link('World sample','../credit/world.json'),link('Credit ledger','../credit/v1.json')))
  main.replaceChildren(box('hero',box('identity',monogram(a.login),info),actions),notice,summary(a,d),highlight,tabs,host,
    node('p','LibLib activity through '+date(d.at)+' UTC · '+d.complete+' of '+d.sources+' tracked libraries reported complete coverage. Missing records can change rankings.','note'),detail)
  host.replaceChildren(views[tab]())
}
async function start(){
  const d=await load('index.json')
  if(params.has('directory')){directory(d);return}
  const id=params.has('id')?Number(params.get('id')):hero
  const row=d.index.find(x=>x[0]===id)
  if(!row){
    main.replaceChildren(box('hero',node('h1','Account unavailable'),link('Search the directory →','?directory=1'),...(graphSubjects.has(id)?[link('Bounded contribution graph','../contribution-graph/?id='+id)]:[])))
    return
  }
  const a=id===hero?await load('svyable.json'):(await load('data/'+id%64+'.json'))[id]
  if(!a||a.id!==id||a.login!==row[1])throw Error('Snapshot mismatch')
  display(a,d)
}
start().catch(e=>{
  main.replaceChildren(box('hero',node('h2','Profile data unavailable'),link('Return to the contribution ledger','../credit/')))
  console.error(e)
})
