// SPDX-License-Identifier: 0BSD
import {build, fileUrl, search, sources, systems} from './model.mjs'
import {fold} from '../search/order.mjs'
const $=id=>document.getElementById(id)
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
  if (!url.startsWith('../')&&!url.startsWith('https://')) throw Error('Invalid link')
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
  block.append(head,el('h2',r.name))
  if (r.id!==r.name) block.append(el('p',r.id,'slug'))
  const topics=r.topics.slice(0,2).map(t=>t.replaceAll('/',' › ').replaceAll('-',' ')).join(' · ')
  if (r.description||topics) block.append(el('p',r.description||topics,'subject'))
  const notes=[]
  if (r.inventory) notes.push(fmt(r.inventory.n)+(r.inventory.truncated?'+':'')+' Lean files in inventory'+(r.inventory.cached?' (cached)':''))
  if (r.history) {
    const [,status,n]=r.history
    notes.push('PR history '+status+(Number.isInteger(n)?' · '+plural(n,'merge'):''))
  }
  if (r.at) notes.push('Tree dated '+r.at)
  if (notes.length) block.append(el('p',notes.join(' · '),'notes'))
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
      r.system==='Lean'?plural(found.length,'sample'):plural(found.length,'file')
    const button=el('button','View '+caption)
    button.onclick=()=>showFiles(r,found)
    box.append(first,button)
    block.append(box)
  }
  const links=el('div',null,'links')
  for (const [label,url] of r.links) links.append(link(label,url))
  if (!r.links.length) links.append(link('Package metadata',r.packages[0][1]))
  block.append(links)
  return block
}

function start(data) {
  const rows=build(data)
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
  $('message').hidden=!!data.census
  if (!data.census) $('message').textContent='Lean coverage data is unavailable. Showing the project inventory and registry without the census supplement.'
  refresh()
}

Promise.all(Object.entries(sources).map(async ([key,url])=>{
  try {
    const res=await fetch(url)
    if (!res.ok) throw Error(url)
    return [key,await res.json()]
  } catch (err) {
    if (key==='census') return [key,null]
    throw err
  }
})).then(entries=>start(Object.fromEntries(entries))).catch(err=>{
  $('message').hidden=false
  $('message').textContent='Unable to load the indexes. Reload to retry or visit Lean Search.'
  console.error(err)
})
