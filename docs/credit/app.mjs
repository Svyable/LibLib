// SPDX-License-Identifier: 0BSD
import {rank,canonical,key,roles} from './ledger.mjs'
const $=id=>document.getElementById(id)
function el(tag,text,cls){
  const node=document.createElement(tag)
  node.textContent=text
  if(cls)node.className=cls
  return node
}
function link(title,href){
  const a=el('a',title)
  a.href=href
  return a
}
function action(title,fn){
  const b=el('button',title)
  b.onclick=fn
  return b
}
function start(data){
  const {events,profiles}=data
  const all=rank(data)
  const work=id=>events.find(e=>e.id===id)
  const fields=[...new Set(events.map(e=>e.field))]
  $('summary').replaceChildren(...[all.length+' contributors',events.length+' records',fields.length+' collections',all.reduce((s,r)=>s+r.total,0)/1000+' credits'].map(t=>el('span',t)))
  for(const [id,values] of Object.entries({field:fields,platform:[...new Set(all.map(r=>r.via))],role:[...new Set(events.map(e=>e.role))],kind:roles}))
    for(const value of values)$(id).add(new Option(value,value))
  for(const e of events)for(const id of ['picker','parent'])$(id).add(new Option(e.field+' · '+e.title,e.id))
  function profile(id){
    const r=all.find(x=>x.id===id)
    if(!r)return
    const url=location.href.split('#')[0]+'#person/'+id
    const card=$('card')
    const uses=events.filter(e=>e.links.some(k=>r.works.includes(k)))
    card.replaceChildren(el('small','All collections · '+r.via),el('h3',r.name),
      el('strong',r.total/1000+' credits · '+r.works.length+' records'),
      el('p',uses.length+' linked follow-ups, including same-author work. '+data.release),
      ...r.works.map(k=>el('p',work(k).role+' · '+work(k).title)),
      link('Permanent profile',url),
      action('Share profile',async()=>{
        try{
          if(navigator.share)await navigator.share({title:r.name+' · LibLib',url})
          else {await navigator.clipboard.writeText(url);card.append(el('p','Profile link copied'))}
        }catch{card.append(el('p',url))}
      }),action('Print or save card',()=>window.print()))
    for(const k of r.works)card.append(action('Explore '+work(k).role+' ↗',()=>go('work',k)))
    for(const b of $('board').children)b.classList.toggle('active',b.dataset.id===id)
  }
  function board(){
    const rows=rank(data,{field:$('field').value,role:$('role').value,platform:$('platform').value,reviewed:$('review').value})
    $('board').replaceChildren()
    for(const r of rows){
      const b=action('',()=>go('person',r.id))
      b.className='row'
      b.dataset.id=r.id
      b.append(el('span',r.rank),el('span',r.name+' · '+r.via),el('span',r.total/1000))
      $('board').append(b)
    }
    if(rows.length)profile(rows[0].id)
    else $('card').replaceChildren(el('p','No indexed records match. Coverage is partial.'))
  }
  function graph(e){
    $('picker').value=e.id
    const panel=el('div','','panel')
    panel.append(el('small',e.field+' / '+e.role+' / '+e.status),el('h3',e.title))
    for(const [id,n] of Object.entries(e.shares))
      panel.append(action(profiles[id][1]+' · '+n/1000,()=>go('person',id)))
    panel.append(link('Source ↗',e.source))
    if(e.source!==e.citation)panel.append(link('Attribution ↗',e.citation))
    if(e.status==='reviewed')panel.append(link('Review by '+profiles[e.review.by][1]+' ↗',e.review.source),el('p',e.review.note))
    panel.append(action('Attach a review',()=>{
      $('parent').value=e.id
      $('kind').value='Review'
      location.hash='submit'
    }))
    function adjacent(label,list){
      const side=el('div','','panel')
      side.append(el('small',label))
      if(!list.length)side.append(el('p','None indexed'))
      for(const item of list)side.append(action(item.role+' · '+item.title,()=>go('work',item.id)))
      return side
    }
    $('trail').replaceChildren(adjacent('Earlier work →',e.links.map(work)),panel,
      adjacent('→ Follow-ups',events.filter(x=>x.links.includes(e.id))))
  }
  function route(){
    const [type,id]=location.hash.slice(1).split('/')
    if(type==='work'&&work(id)){graph(work(id));$('graph').scrollIntoView()}
    if(type==='person'&&all.some(r=>r.id===id)){profile(id);$('card').scrollIntoView({block:'nearest'})}
  }
  function go(type,id){
    const hash='#'+type+'/'+id
    if(location.hash===hash)route()
    else location.hash=hash
  }
  for(const id of ['field','role','platform','review'])$(id).onchange=()=>{
    history.replaceState(null,'',location.pathname+location.search)
    board()
  }
  $('picker').onchange=()=>go('work',$('picker').value)
  document.querySelector('form').onsubmit=event=>{
    event.preventDefault()
    const box=$('draft')
    box.replaceChildren()
    try{
      const source=canonical($('url').value)
      const role=$('kind').value
      const existing=events.find(e=>key(e.source)===key(source)&&e.role===role)
      if(existing){box.append(link('Already indexed · inspect the record','#work/'+existing.id));return}
      const record={source,role,parent:$('parent').value,note:$('note').value.trim(),status:'pending'}
      if(record.note.length<10)throw Error('Add a checkable description')
      const body=JSON.stringify(record,null,2)
      const a=link('Download nomination','data:application/json;charset=utf-8,'+encodeURIComponent(body))
      a.download='nomination.json'
      box.append(el('p','Pending review · '+source),a,link('Preview public GitHub issue ↗',
        'https://github.com/Svyable/LibLib/issues/new?title='+encodeURIComponent('Contribution review · '+role)+'&body='+encodeURIComponent('    '+body.replaceAll('\n','\n    '))))
    }catch(error){box.textContent=error.message}
  }
  document.querySelector('form').oninput=()=>$('draft').replaceChildren()
  board()
  graph(events[0])
  window.onhashchange=route
  route()
}
fetch('./v1.json').then(r=>r.json()).then(start).catch(error=>{
  $('summary').textContent='Ledger unavailable · '+error.message
  console.error(error)
})
