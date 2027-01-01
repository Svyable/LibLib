// SPDX-License-Identifier: 0BSD
import {featured, words as aliases, relevance} from '../search/order.mjs'
const $=id=>document.getElementById(id)
const el=(tag,text='',cls='')=>Object.assign(document.createElement(tag),{textContent:text,className:cls})
const a=(title,href)=>Object.assign(el('a',title),{href})
const fmt=n=>n==null?'—':n.toLocaleString('en-US')
const gh='https://github.com/',up='ricfulop/mit-cba-gigalean',size=20
const controls=['q','mode','domain','order']
const read=async path=>{
  const r=await fetch(path)
  if(!r.ok)throw Error('Unavailable snapshot')
  return r.json()
}
const terms=q=>q.toLowerCase().split(/\s+/).filter(Boolean)
const hit=(s,words)=>words.every(w=>s.includes(w))
let data,rows,byName,pack,page=0,generation=0,worker
function url(repo='',offset=page){
  const u=new URLSearchParams()
  for(const k of controls)if($(k).value)u.set(k,$(k).value)
  if(offset)u.set('page',offset)
  if(repo)u.set('repo',repo)
  return '?'+u
}
function metric(title,value){
  const s=el('span',title)
  s.prepend(el('b',fmt(value)))
  return s
}
function item(r){
  const row=el('div','','item'),info=el('div'),metrics=el('div','','metrics')
  info.append(el('small',r.lang+' · '+r.domain+(r.fork?' · fork':'')),el('br'),a(r.repo,url(r.repo)))
  if(r.description)info.append(el('p',r.description))
  metrics.append(metric('GigaLean files',r.files),metric('PR authors',r.authors),metric('Merged PRs',r.merges))
  row.append(info,metrics)
  return row
}
function file(r,path,blob){
  const line=el('div','','file')
  const encoded=path.split('/').map(encodeURIComponent).join('/')
  line.append(a(path,gh+r.repo+'/blob/'+(blob?'HEAD':r.sha)+'/'+encoded))
  if(blob)line.append(a('Pinned blob','https://api.github.com/repos/'+r.repo+'/git/blobs/'+blob))
  line.append(el('small',blob?'GitHub · current path':'GigaLean · '+r.sha.slice(0,8)))
  return line
}
function paths(){
  return pack??=read('paths.json').then(x=>{
    if(x.revision!==data.revision)throw Error('Mixed revisions')
    return x.pack
  }).catch(error=>{pack=null;throw error})
}
async function display(){
  const id=++generation,mode=$('mode').value,words=terms($('q').value),field=$('domain').value,k=$('order').value
  const allowed=r=>!field||field===r.domain
  $('list').replaceChildren()
  $('order').disabled=mode==='paths'
  $('note').textContent=mode==='paths'?'Searching the featured snapshots…':'Choose a repository to inspect its files. Dashes mean no observation. PR authors count unique accounts within each repository.'
  let found=0,items=[]
  if(mode==='paths'){
    const files=await paths()
    if(id!==generation)return
    for(const group of files){
      const r=byName.get(group.repo.toLowerCase())
      if(!r||!allowed(r))continue
      for(const entry of group.rows){
        const [path,blob]=group.local?entry:[entry,null]
        if(!hit((r.repo+' '+path).toLowerCase(),words))continue
        if(found++>=page*size&&items.length<size){
          const box=el('div')
          box.append(a(r.repo,url(r.repo)),file(r,path,blob))
          items.push(box)
        }
      }
    }
    $('note').textContent='Featured paths include two separate snapshots when a project appears in both. For other projects, select a repository and search its file index.'
  }else{
    const filtered=rows.filter(r=>allowed(r)&&hit(r.search,words))
    const match=new Map()
    if(words.length && k==='authors'){
      for(const r of filtered)match.set(r,relevance(r.repo,$('q').value))
    }
    filtered.sort((x,y)=>((match.get(y)||0)-(match.get(x)||0))||
      (k==='name'?0:(y[k]??-1)-(x[k]??-1))||x.repo.localeCompare(y.repo))
    found=filtered.length
    items=filtered.slice(page*size,(page+1)*size).map(item)
  }
  if(page&&page*size>=found){page=0;return display()}
  $('list').replaceChildren(...items)
  $('total').textContent=fmt(found)+' results · '+(page+1)+' / '+fmt(Math.max(1,Math.ceil(found/size)))
  $('prev').disabled=!page
  $('next').disabled=(page+1)*size>=found
}
function report(e){$('note').textContent='Unable to load this snapshot. Refresh to retry. '+e.message}
function refresh(){
  worker?.terminate()
  $('focus').hidden=true
  page=0
  history.replaceState(null,'',url())
  display().catch(report)
}
async function detail(r){
  const box=$('focus'),nav=el('nav'),summary=el('div','','metrics')
  box.hidden=false
  nav.append(a('Close',url()),a('GitHub ↗',gh+r.repo))
  if(featured(r.repo)||r.lang==='lean4' && r.files!=null)
    nav.append(a('Lean Search','../search/?repo='+encodeURIComponent(r.repo)))
  const problem=/^svyable\/erdos-(\d+)(?:-|$)/i.exec(r.repo)
  nav.append(a('Claim explorer','../claims/?q='+encodeURIComponent(problem?.[1]??r.repo)))
  if(r.sha)nav.append(a('Source '+r.sha.slice(0,10),gh+r.repo+'/tree/'+r.sha))
  if(r.lang==='lean4')nav.append(a('Declaration explorer','../declarations/?repo='+encodeURIComponent(r.repo)+(r.sha?'&commit='+encodeURIComponent(r.sha):'')))
  if(r.files!=null)nav.append(a('GigaLean record ↗',gh+up+'/blob/'+data.revision+'/directory/by-repo/'+r.repo.replace('/','__')+'.md'))
  if(r.pr)nav.append(a('Latest indexed PR · '+r.last,gh+r.repo+'/pull/'+r.pr))
  if(/^Svyable\//i.test(r.repo))nav.append(a('Svyable profile','../profiles/?id=129682319'))
  summary.append(metric('GigaLean files',r.files),metric('GitHub scan',r.scan),metric('PR authors',r.authors),metric(r.fork?'Fork PRs':'Merged PRs',r.merges))
  box.append(el('small',r.domain),el('h2',r.repo),summary,nav,el('p',[r.toolchain,r.license,r.partial?'Truncated tree':'',r.status].filter(Boolean).join(' · ')))
  if(r.people){
    const details=el('details'),links=el('nav')
    details.append(el('summary','Contributor profiles and observed PR counts'))
    for(const [id,name,n] of r.people)links.append(a(name+' · '+n,'../profiles/?id='+id))
    details.append(links)
    box.append(details)
  }
  const form=el('form'),input=el('input'),button=el('button','Find files','go'),hint=el('p'),matches=el('div')
  matches.id='matches';input.placeholder='Filter file paths';input.id='path';input.type='search'
  input.setAttribute('aria-label','Filter file paths')
  form.append(input,button)
  box.append(form,hint,matches)
  box.scrollIntoView()
  if(!r.local&&!r.bundled&&(!r.sha||!r.parts.length)){
    hint.textContent='No pinned path index available.'
    form.hidden=true;return
  }
  const local=!!(r.local||r.bundled)
  hint.textContent=local?'Loading featured paths…':'Search downloads up to '+fmt(Math.ceil(r.bytes/1024))+' KiB of compressed GigaLean metadata directly from GitHub.'
  function show(n,list){
    hint.textContent=fmt(n)+' matching path records · showing '+list.length
    matches.replaceChildren(...list.map(([path,id])=>file(r,path,id)))
  }
  let groups
  function search(){
    const words=terms(input.value)
    if(local){
      if(!groups)return
      let n=0
      const list=[]
      for(const g of groups)for(const v of g.rows){
        const row=g.local?v:[v,null]
        if(hit(row[0].toLowerCase(),words)){n++;if(list.length<100)list.push(row)}
      }
      show(n,list)
    }else{
      worker?.terminate()
      hint.textContent='Reading pinned metadata…'
      worker=new Worker('paths.mjs',{type:'module'})
      worker.onmessage=({data:d})=>{
        if(d.error)hint.textContent=d.error
        else show(d.n,d.list)
      }
      worker.onerror=()=>{hint.textContent='File index unavailable. Open the source above.'}
      worker.postMessage({revision:data.revision,r,words})
    }
  }
  form.onsubmit=e=>{e.preventDefault();search()}
  if(local){
    groups=(await paths()).filter(g=>g.repo===r.repo)
    input.oninput=search
    search()
  }
}
async function start(){
  data=await read('index.json')
  rows=data.repos
  byName=new Map(rows.map(r=>[r.repo.toLowerCase(),r]))
  for(const r of rows)r.search=[r.repo,aliases(r.repo),r.lang,r.domain,r.description,r.toolchain].join(' ').toLowerCase()
  $('status').textContent=fmt(data.catalogSize)+' GigaLean repositories · '+fmt(data.additional)+' LibLib additions · '+fmt(data.bundled)+' featured path records'
  $('source').href=gh+up+'/blob/'+data.revision+'/api/repos.json'
  $('dates').textContent='GigaLean '+data.asOf+' · Merge receipts '+data.at+' · GitHub inventory '+data.inventoryAt+(data.stale?' (stale)':'')
  for(const name of [...new Set(rows.map(r=>r.domain))].sort())$('domain').add(new Option(name,name))
  for(const [title,repo] of [['Mathlib','leanprover-community/mathlib4'],['Physlib','leanprover-community/physlib'],['MEL','matheconlib/matheconlib'],['Tau Ceti','TauCetiProject/TauCeti'],['Proof Atlas','Svyable/500'],['FraudLib','Svyable/FraudLib']])
    $('examples').append(a(title,'?repo='+encodeURIComponent(repo)))
  $('examples').append(a('Palomar','../registrations/'),a('Svyable','?q=Svyable%2F'))
  const p=new URLSearchParams(location.search)
  for(const k of controls)if(p.has(k)){
    const old=$(k).value
    $(k).value=p.get(k)
    if(!$(k).value)$(k).value=old
  }
  page=Math.max(0,Math.min(100000,parseInt(p.get('page'))||0))
  $('form').onsubmit=e=>{e.preventDefault();refresh();$('results').scrollIntoView()}
  $('reset').onclick=()=>location.assign('./')
  for(const k of controls.slice(1))$(k).onchange=refresh
  for(const [key,step] of [['prev',-1],['next',1]])$(key).onclick=()=>{
    page+=step;history.replaceState(null,'',url());display().catch(report);$('results').scrollIntoView()
  }
  await display()
  const r=byName.get(p.get('repo')?.toLowerCase())
  if(r)await detail(r)
  else if(p.has('repo'))$('note').textContent='This repository has no matching entry in this snapshot.'
}
start().catch(report)
