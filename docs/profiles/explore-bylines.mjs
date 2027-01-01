// SPDX-License-Identifier: 0BSD
import {sources,readSource,find,filterWorks,related,exportProfile} from './bylines.mjs'

const $=id=>document.getElementById(id)
const fmt=n=>n.toLocaleString('en-US')
const count=(n,s)=>fmt(n)+' '+s+(n===1?'':'s')
const data=new Map()
function load(path){
  if(!data.has(path))data.set(path,fetch(path).then(r=>{
    if(!r.ok)throw Error('Missing data')
    return r.json()
  }))
  return data.get(path)
}
function node(tag,content,cls){
  const el=document.createElement(tag)
  if(content!=null)el.append(content)
  if(cls)el.className=cls
  return el
}
function link(text,href,cls){
  const a=node('a',text,cls)
  a.href=href
  return a
}
const route=parts=>'bylines.html?'+new URLSearchParams(parts)
const byline=(source,by)=>route({source,by})
const project=project=>'./?'+new URLSearchParams({directory:1,project})
const label=(index,extra)=>node('div',index.name+(extra?' · '+extra:''),'label')
const here=new URLSearchParams(location.search)
const selected=here.get('source')||'',by=here.get('by'),work=here.get('work')
const detail=by!==null||work!==null
const size=12
let page=Math.max(1,Math.floor(Number(here.get('page'))||1))
let view=here.get('view')==='works'||detail?'works':'names'

function coverage(index){
  const {code,revision,status,date,unit,total,works,profiles,note,repo,url,file,method}=index
  const row=node('div',null,'scope')
  row.dataset.source=code
  const head=node('div',label(index,status))
  head.append(node('strong',fmt(works.length)+' of '+fmt(total)+' '+unit),
    node('p',count(profiles.size,code==='afp'?'AFP ID':'byline')))
  const body=node('div',node('p',note))
  const links=node('div',null,'record-links')
  const rev=revision.length===40?revision.slice(0,9):revision
  links.append(link('Source '+rev+(date?' · '+date.slice(0,10):''),url),
    link('JSON',file||code+'-credits.json'))
  if(method)links.append(link('Method','https://github.com/Svyable/LibLib/blob/main/docs/profiles/'+method))
  if(repo)links.append(link('PR authors →',project(repo)))
  body.append(links)
  row.append(head,body)
  return row
}

function card({index,profile:p,matches}){
  const box=node('article',null,'card'),url=byline(index.code,p.key)
  box.dataset.source=index.code
  const roles=[...new Set(matches.map(m=>m.role))].join(' + ')
  const text=matches.length===p.items.length?count(p.items.length,'record'):
    fmt(matches.length)+' of '+count(p.items.length,'record')+' match'
  const sample=matches[0].work
  box.append(label(index,roles),node('h2',link(p.name,url)),
    node('p',sample.title),link(text+' →',url,'card-foot'))
  return box
}

function record({index,work:w,role}){
  const box=node('article',null,'record'),people=node('div',null,'by')
  box.dataset.source=index.code
  box.append(label(index,role),node('h2',link(w.title,w.links[0][1])),
    node('p',[w.detail,...(index.code==='afp'?w.tags:[])].join(' · ')))
  for(const c of w.credits){
    const name=c.name+(c.role==='Contributor'?' (contributor)':'')
    people.append(c.key===by?node('b',name):link(name,byline(index.code,c.key)))
  }
  const links=node('div',null,'record-links')
  for(const [title,url] of w.links)links.append(link(title+' ↗',url))
  if(work===null)links.append(link('Record link',route({source:index.code,work:w.id})))
  box.append(people,links)
  return box
}

function profile(index,p){
  $('title').textContent=p.name
  document.title=p.name+' · '+index.name+' byline · LibLib'
  const first=index.code==='afp'?'AFP ID '+p.key:'Exact byline in '+index.name
  const authored=p.items.filter(i=>i.role==='Author').length
  const roles=index.code==='afp'?fmt(authored)+' as author · '+fmt(p.items.length-authored)+' as contributor':count(authored,'record')
  $('lead').textContent=first+' · '+roles+'. '+index.note
  const save=node('button','Export all records')
  save.onclick=()=>{
    const url=URL.createObjectURL(new Blob([JSON.stringify(exportProfile(index,p),null,2)],{type:'application/json'}))
    const a=link('Download JSON',url)
    a.download='liblib-'+index.code+'-byline.json'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(url),2000)
  }
  $('actions').append(save,link('Search this name across sources',route({q:p.name}),'action'))
  const peers=related(p)
  for(const item of peers)$('together').add(new Option(item.name+' · '+fmt(item.count),item.key))
  $('together').hidden=!peers.length
  if(here.has('with')){
    if(!peers.some(c=>c.key===here.get('with')))return false
    $('together').value=here.get('with')
  }
  $('source').hidden=true
  $('role').hidden=index.code!=='afp'
  $('q').placeholder='Filter by work or another listed name'
  $('q').setAttribute('aria-label',$('q').placeholder)
  const summary=$('suggestions')
  if(peers.length){
    summary.append('Listed with')
    for(const c of peers.slice(0,3))summary.append(link(c.name+' ('+fmt(c.count)+')',route({source:index.code,by,with:c.key})))
  }else summary.hidden=true
  if(index.code!=='afp')$('context').append(node('p','Different contributors may share a byline. Other spellings stay separate.'))
  return true
}

function sourceContext(index){
  const box=$('context')
  box.replaceChildren()
  if(!index){
    box.append(node('p','Names stay separate by source. Equal spellings alone do not link accounts.'))
    return
  }
  const intro=fmt(index.works.length)+' of '+fmt(index.total)+' '+index.unit+' with bylines. '
  const p=node('p',intro+index.note)
  if(index.repo)p.append(' ',link('See '+index.name+' PR authors →',project(index.repo)))
  box.append(p)
}

function unavailable(text){
  $('title').textContent='Record unavailable'
  $('lead').textContent=text
  $('count').textContent=''
  $('actions').replaceChildren(link('Search all bylines →','bylines.html','action'))
  $('browse').hidden=true
}

async function start(){
  if((selected&&!sources.has(selected))||(detail&&!selected)||(by!==null&&work!==null))
    return unavailable('A record link needs one known source and one byline or work key.')
  const codes=detail?[selected]:[...sources.keys()]
  const results=await Promise.allSettled(codes.map(code=>readSource(code,load)))
  const indexes=new Map(),warnings=[]
  results.forEach((r,i)=>{
    const code=codes[i]
    if(r.status==='rejected'){
      warnings.push(sources.get(code).name+' is unavailable. Its coverage is unknown.')
      return
    }
    const index=r.value
    if(index.status&&index.status!=='Catalog')warnings.push('Palomar · '+index.status+' at revision '+index.revision+'.')
    indexes.set(code,index)
    $('scope').append(coverage(index))
  })
  $('warning').textContent=warnings.join(' ')
  $('coverage').hidden=!indexes.size
  if(!indexes.size||(detail&&!indexes.has(selected)))return unavailable('The requested source could not be loaded or validated.')
  const index=indexes.get(selected)
  const p=index?.profiles.get(by)
  if(detail){
    $('source').add(new Option(index.name,selected))
    $('crumb').textContent='← '+index.name+' bylines'
    $('crumb').href=route({source:selected})
    if(work!==null){
      const w=index.byWork.get(work)
      if(!w)return unavailable('No byline record for this exact work key in the selected snapshot. This does not rule out a credited contribution.')
      $('title').textContent=index.name+' record'
      $('lead').textContent=index.note
      document.title=w.title+' · LibLib'
      $('count').textContent=count(w.credits.length,'listed byline')
      $('list').append(record({index,work:w}))
      return
    }
    if(!p||!profile(index,p))return unavailable('This exact byline or shared record is absent from the selected snapshot.')
  }else{
    $('view').hidden=false
    $('actions').append(link('Coverage & data ↓','#coverage','action'))
    for(const [code,info] of sources){
      const option=new Option(info.name+(indexes.has(code)?'':' · unavailable'),code)
      $('source').add(option)
    }
    $('suggestions').append('Try')
    for(const q of ['Yoneda','Hölzl','Tarski','Erdős'])$('suggestions').append(link(q,route({q})))
    const accounts=link('Search GitHub accounts →','./?directory=1')
    accounts.id='accounts'
    $('suggestions').append(accounts)
  }
  $('source').value=selected
  $('q').value=(here.get('q')||'').slice(0,220)
  if(!detail||selected==='afp')$('role').value=['Author','Contributor'].includes(here.get('role'))?here.get('role'):''
  $('browse').hidden=false
  function render(){
    const q=$('q').value,source=$('source').value,role=$('role').value,withKey=$('together').value
    const params=new URLSearchParams()
    if(source)params.set('source',source)
    if(p)params.set('by',p.key)
    if(withKey)params.set('with',withKey)
    if(q)params.set('q',q)
    if(role)params.set('role',role)
    if(!detail&&view==='works')params.set('view',view)
    const missing=source&&!indexes.has(source)
    if(!detail){
      $('accounts').href='./?'+new URLSearchParams({directory:1,q})
      for(const key of ['names','works'])$(key).setAttribute('aria-pressed',String(key===view))
      sourceContext(indexes.get(source))
      if(missing)$('context').replaceChildren()
    }
    const rows=p?filterWorks(p,{q,role,withKey}).map(r=>({...r,index})):
      find(indexes.values(),{source,q,role,view})
    const last=Math.max(1,Math.ceil(rows.length/size))
    page=Math.min(page,last)
    if(page>1)params.set('page',page)
    const url=location.pathname+(params.size?'?'+params:'')
    if(location.pathname+location.search!==url)history.replaceState(null,'',url)
    const start=(page-1)*size,end=Math.min(start+size,rows.length)
    $('pages').hidden=last<=1
    $('prev').disabled=page<=1
    $('next').disabled=page>=last
    $('list').classList.toggle('cards',view==='names'&&rows.length>0)
    $('list').replaceChildren(...rows.slice(start,end).map(view==='names'?card:record))
    const unit=view==='names'?'byline':'record'
    $('count').textContent=missing?'Source unavailable':(rows.length>size?fmt(start+1)+'–'+fmt(end)+' of ':'')+count(rows.length,unit)
    if(!rows.length){
      const note=missing?'Choose another source or try again later.':
        indexes.get(source)?.works.length===0?'No qualifying author headers were found in the scanned files.':
        'No matching records in the available sources. Try fewer words or clear the filters.'
      $('list').append(node('p',note,'empty'))
    }
  }
  const refresh=()=>{page=1;render()}
  $('q').oninput=refresh
  $('together').onchange=refresh
  $('source').onchange=()=>{
    if($('source').value&&$('source').value!=='afp'&&$('role').value==='Contributor')$('role').value=''
    refresh()
  }
  $('role').onchange=()=>{
    if($('role').value==='Contributor')$('source').value='afp'
    refresh()
  }
  for(const key of ['names','works'])$(key).onclick=()=>{view=key;refresh()}
  $('reset').onclick=()=>{
    if(!detail)$('source').value=''
    $('q').value=$('role').value=$('together').value=''
    refresh()
    $('q').focus()
  }
  for(const [key,n] of [['prev',-1],['next',1]])$(key).onclick=()=>{
    page+=n
    render()
    if($(key).disabled)$(n===1?'prev':'next').focus({preventScroll:true})
    $('results').scrollIntoView()
  }
  render()
  if(location.hash==='#coverage')$('coverage').scrollIntoView()
}
start().catch(()=>unavailable('The byline index could not be displayed. Check the source files or retry.'))
