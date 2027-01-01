// SPDX-License-Identifier: 0BSD
import {loadGraph,read,validateCorpus,scopes,axes,facts,negative,locationOf,searchable,fold} from './model.mjs'
import {bridgeHints} from '../search/bridge-links.mjs'
import {exactRecordURL} from '../registrations/model.mjs'

const $=id=>document.getElementById(id)
const el=(tag,text='',cls='')=>Object.assign(document.createElement(tag),{textContent:text,className:cls})
const box=(cls,...nodes)=>{const n=el('div','',cls);n.append(...nodes);return n}
const link=(label,href,cls='')=>Object.assign(el('a',label,cls),{href})
const para=t=>el('p',t)
const pill=(t,bad=false)=>el('span',t,'pill'+(bad?' negative':''))
const row=(...nodes)=>box('row',...nodes)
const details=(title,...nodes)=>{const d=el('details');d.append(el('summary',title),...nodes);return d}
const metric=(n,title)=>{const s=el('span',' '+title);s.prepend(el('b',n));return s}
const local=(label,args,cls='')=>link(label,'?'+new URLSearchParams(args),cls)
const source=path=>corpus.source+'/blob/'+corpus.revision+'/'+path
const problemId=n=>'erdos-'+n
const labelOf=id=>corpus.theory.find(t=>t.id===id)?.title??id
const human=s=>s.replaceAll('_',' ')
const controls=['query','collection','scope']
let corpus,problems,entries=[],filtered=[],page=0,selected,claimID
const size=10
for(const [k,v] of Object.entries(scopes))$('scope').add(new Option(v,k))

function checks(t){
  const dl=el('dl')
  for(const {axis,records} of facts(t)){
    const dd=el('dd',records.length?'':'Unrecorded')
    for(const f of records)dd.append(link(f.note+' ↗',f.url))
    dl.append(el('dt',axes[axis]),dd)
  }
  return dl
}
function proof(p,t){
  const b=box('proof')
  if(!t.origin){
    b.append(el('div','Written argument','label'),link(t.label+' ↗',t.url),checks(t))
    return b
  }
  const s=t.origin, r=s.record, nav=row(link('Proof lines '+t.line+'–'+t.end+' ↗',t.url))
  if(t.spec)nav.append(link('Challenge statement ↗',t.spec))
  if(t.card)nav.append(link('Plasma AI result card ↗',t.card))
  nav.append(link('Declaration explorer','../declarations/?'+new URLSearchParams({q:'"'+t.declaration+'"',repo:s.repo,commit:s.rev})))
  const commit='https://github.com/'+s.repo+'/commit/'+s.rev
  b.append(el('div','Lean proof · '+s.repo,'label'),el('h4',t.declaration),nav,
    row(link(s.rev.slice(0,10)+' ↗',commit),el('span',t.path),link('Git blob ↗','https://api.github.com/repos/'+s.repo+'/git/blobs/'+s.blobs[t.path])))
  if(r)b.append(row(link(r.id+' v'+r.version+' ↗',exactRecordURL(r)),el('span',r.authors.join(', '))))
  if(s.commitAuthor)b.append(row(link('Source commit author · GitHub '+s.commitAuthor,'../profiles/?id='+s.commitAuthor+'&tab=claims')))
  for(const e of t.uses??[]){
    const target=p.claims.find(c=>c.id===e.claim)
    const use=target?local(target.title,{problem:p.id,claim:target.id}):el('code',e.name)
    b.append(box('use',row('Uses',use,link('Call at line '+e.line+' ↗',locationOf(t,e.line))),para(e.reason)))
  }
  b.append(checks(t))
  if(s.ci)b.append(row(link('Successful repository workflow ↗',s.ci),'Recorded at this commit. Check the run for module coverage.'))
  return b
}
function claimPanel(p,c){
  const view=box('selected',pill(scopes[c.scope],negative(c)),el('h3',c.title),el('p',c.statement,'statement'))
  view.id='statement'
  const users=p.claims.filter(x=>x.proofs.some(t=>t.uses?.some(e=>e.claim===c.id)))
  if(users.length)view.append(row('Used by',...users.map(x=>local(x.title,{problem:p.id,claim:x.id}))))
  for(const t of c.proofs)view.append(proof(p,t))
  for(const r of c.related??[])view.append(details('Related literature · separate verification',link(r.label+' ↗',r.url,'detail-link'),checks(r)))
  return view
}
function corpusLinks(b,t){
  const path='wiki/problems/'+t.topic+'/E'+String(t.number).padStart(4,'0')+'/_index.md'
  b.append(row(pill('Corpus · '+t.status),pill('Answer · '+t.claim),pill('Catalog label · '+(t.label??'unrecorded'))),
    row(link('ErdősProblems.ai ↗','https://xn--erdsproblems-zhc.ai/problems/'+t.number),
      link('Pinned problem page ↗',source(path)),link('Bloom’s catalog ↗','https://www.erdosproblems.com/'+t.number)))
  const digests=t.library.map(id=>corpus.library[id])
  if(digests.length)b.append(details('All '+digests.length+' source digests linked by the corpus',
    ...digests.map(path=>link(human(path.split('/')[1])+' ↗',source('library/'+path+'.md'),'detail-link'))))
  const linked=corpus.theory.filter(r=>r.problems.includes(t.number))
  if(linked.length)b.append(details('Related theory cards · '+linked.length,...linked.map(r=>theoryLink(r.id))))
  for(const r of corpus.research.filter(r=>r.problems.includes(t.number)))
    b.append(link((r.status==='blocked'?'Blocked · ':'Research mention · ')+r.title+' ↗',source(r.path),'detail-link'))
}
function curated(b,{p,claims,notes,entry}){
  b.append(el('div',p.discipline+' / linked claims','label'),el('h2',p.title))
  if(p.context)b.append(para(p.context))
  const m=box('metrics',metric(p.claims.length,'distinct claims'),metric(p.artifacts.filter(t=>t.origin).length,'Lean targets'))
  if(p.records.length)m.append(metric(p.records.length,'registrations'))
  if(p.digests.length)m.append(metric(p.digests.length,'package digests'))
  b.append(m)
  if(p.note)b.append(para(p.note))
  if(p.digests.length)b.append(row(...p.digests.map(d=>link(human(d.split('/').at(-2).replace(/^.+?_erdos_\d+_/,''))+' ↗',d))))
  const uses=p.claims.flatMap(c=>c.proofs.flatMap(t=>(t.uses??[]).map(e=>{
    const target=p.claims.find(x=>x.id===e.claim)
    return box('edge',local(c.title,{problem:p.id,claim:c.id}),
      link('uses ↗',locationOf(t,e.line)),
      target?local(target.title,{problem:p.id,claim:target.id}):el('code',e.name))
  })))
  if(uses.length)b.append(details('Proof dependencies · '+uses.length+' recorded calls',
    para('Each middle link opens the call in the proof. Select either indexed claim to trace its dependencies.'),...uses))
  const list=box('choices')
  const c=claims.find(x=>x.id===claimID)??claims[0]
  for(const x of claims){
    const a=local(x.title,{...filters(),problem:p.id,claim:x.id})
    a.prepend(el('span',scopes[x.scope]+(x.proofs.length>1?' · '+x.proofs.length+' targets':'')))
    if(x===c)a.setAttribute('aria-current','true')
    list.append(a)
  }
  if(claims.length<p.claims.length)b.append(local('See all '+p.claims.length+' claims and context',{problem:p.id},'detail-link'))
  function attempts(){
    if(!notes.length)return
    b.append(el('h3','Obstructions and failed approaches'))
    for(const n of notes)b.append(box('proof',pill(n.kind,true),el('h4',n.title),para(n.text),link('Inspect source ↗',n.url)))
  }
  const first=$('collection').value==='negative'||($('query').value&&notes.length)
  if(first)attempts()
  if(c)b.append(list,claimPanel(p,c))
  if(!first)attempts()
  if(entry){b.append(el('h3','Problem record'));corpusLinks(b,entry)}
}
function theoryLink(id){return local(id+' · '+labelOf(id),{collection:'theory',problem:id},'detail-link')}
function renderDetail(){
  const b=$('detail')
  b.replaceChildren()
  if(!selected){
    b.append(el('h2','No matching evidence'),para('Try a broader term or reset the filters. Coverage is partial.'))
    return
  }
  const {type,entry:t,p}=selected
  if(p){curated(b,selected);return}
  if(type==='problems'){
    b.append(el('div','Erdős problems / '+human(t.topic),'label'),el('h2','Erdős #'+t.number),para('Search terms · '+t.keywords))
    corpusLinks(b,t)
    return
  }
  b.append(el('div',type==='theory'?'Theory / '+t.id:'Research note','label'),el('h2',t.title))
  if(type==='theory'){
    b.append(row(pill('Source status · '+t.status,t.status==='refuted'),...(t.stale?[pill('Stale verification',true)]:[]),
      link('Claim statement ↗',source(t.path))))
    if(t.lean)b.append(el('h4',t.lean))
    if(t.proof)b.append(link('Read recorded argument ↗',source(t.proof),'detail-link'))
    if(t.refutation)b.append(link('Read refutation ↗',source(t.refutation),'detail-link'))
    b.append(para('These are source labels. A recorded argument can have a refutation. LibLib has not replayed these cards.'),
      el('h3','Mathematical dependencies'),
      para('Plasma AI declares uses of results, definitions or hypotheses. Links to other pages and imports alone are excluded.'))
    const users=corpus.theory.filter(x=>x.dependsOn.includes(t.id))
    for(const [heading,ids] of [['Uses',t.dependsOn],['Used by',users.map(x=>x.id)]]){
      b.append(el('strong',heading+' · '+ids.length),box('',...ids.map(theoryLink)))
    }
  }else{
    b.append(pill(t.status==='blocked'?'Blocked approach':'Keyword match',t.status==='blocked'),
      para(t.status==='blocked'?'The source marks this approach blocked. The underlying question may remain open.':'This note mentions a possible obstruction. Its status is undetermined here.'),
      para('Search terms · '+t.keywords),link('Read research note ↗',source(t.path)))
  }
  if(t.problems.length)b.append(el('h3','Linked problems'),row(...t.problems.map(n=>local('#'+n,{problem:problemId(n)}))))
}

function index(){
  const numbers=new Map(corpus?.problems.map(t=>[t.number,t]))
  entries=problems.map(p=>({type:'curated',id:p.id,p,entry:numbers.get(p.number),title:p.title}))
  if(!corpus)return
  const covered=new Set(problems.map(p=>p.number))
  for(const t of corpus.problems){
    const title='Erdős #'+t.number+' · '+human(t.topic)
    const hay=fold([title,t.keywords,t.status,t.label,t.claim,...t.library.map(i=>human(corpus.library[i]))].join(' '))
    if(covered.has(t.number))entries.find(x=>x.p.number===t.number).hay=hay
    else entries.push({type:'problems',entry:t,id:problemId(t.number),title,hay})
  }
  for(const type of ['theory','research'])for(const t of corpus[type]){
    const id=t.id??t.path
    entries.push({type,id,entry:t,title:t.title,hay:fold([id,t.title,t.lean,t.keywords,t.status,...t.problems.map(n=>'Erdős #'+n)].join(' '))})
  }
}
function filter(){
  const scope=$('scope').value, mode=$('collection').value, q=fold($('query').value)
  const tokens=q.split(/\s+/)
  const test=hay=>tokens.every(s=>hay.includes(s))
  filtered=[]
  for(const x of entries){
    const {p,type,entry:t}=x
    if(!p){
      if(scope)continue
      if(mode==='negative'? !['blocked','refuted'].includes(t.status) : mode!=='all'&&mode!==type)continue
      if(test(x.hay))filtered.push(x)
      continue
    }
    if(!['all','curated','negative'].includes(mode)&&!(mode==='problems'&&t))continue
    const common=fold([p.id,p.title,p.discipline,p.context,p.note,x.hay].join(' '))
    const claims=p.claims.filter(c=>(!scope||scope===c.scope)&&(mode!=='negative'||negative(c))&&test(common+' '+fold(searchable(c))))
    const notes=scope?[]:(p.notes??[]).filter(n=>test(common+' '+fold([n.title,n.kind,n.text].join(' '))))
    if(claims.length||notes.length)filtered.push({...x,claims,notes})
  }
  if(/^\d+$/.test(q))filtered.sort((a,b)=>Number(b.id===problemId(q))-Number(a.id===problemId(q)))
}
function filters(){
  const o={}
  for(const k of controls)if($(k).value&&$(k).value!=='all')o[k==='query'?'q':k]=$(k).value
  return o
}
const suggestBridges=bridgeHints($('bridgeHint'))
function display(id,claim){
  suggestBridges($('collection').value==='all'&&!$('scope').value?$('query').value:'')
  selected=filtered.find(x=>x.id===id)??filtered[0]
  claimID=claim
  page=Math.max(0,Math.floor(filtered.indexOf(selected)/size))
  $('count').textContent=filtered.length.toLocaleString('en-US')+' records'
  $('results').replaceChildren()
  $('pages').replaceChildren()
  if(filtered.length>size)for(const [step,label] of [[-1,'Previous'],[1,'Next']]){
    const btn=el('button',step<0?'←':'→')
    btn.setAttribute('aria-label',label+' page')
    const next=filtered[(page+step)*size]
    btn.disabled=!next
    btn.onclick=()=>navigate({...filters(),problem:next.id})
    $('pages').append(btn)
  }
  for(const x of filtered.slice(page*size,page*size+size)){
    const a=local(x.title,{...filters(),problem:x.id},'result')
    a.prepend(el('span',x.p?x.p.discipline+' · '+x.claims.length+' claims'+(x.notes.length?' · '+x.notes.length+' notes':''):
      (x.entry.id??(x.type==='research'?'Research':'Erdős'))+' · '+x.entry.status))
    if(x===selected)a.setAttribute('aria-current','true')
    $('results').append(a)
  }
  $('results').scrollTop=0
  const active=$('results').querySelector('[aria-current]')
  if(active)$('results').scrollTop=active.getBoundingClientRect().top-$('results').getBoundingClientRect().top
  renderDetail()
}
function navigate(params){
  history.pushState(null,'','?'+new URLSearchParams(params))
  restore()
}
function restore(){
  const args=new URLSearchParams(location.search)
  for(const k of controls)$(k).value=args.get(k==='query'?'q':k)??(k==='collection'?'all':'')
  if(!$('collection').value)$('collection').value='all'
  filter()
  display(args.get('problem'),args.get('claim'))
  if((args.has('problem')&&selected?.id!==args.get('problem'))||
    (args.has('claim')&&!selected?.claims?.some(c=>c.id===args.get('claim')))){
    $('detail').replaceChildren(para('This record is unavailable under the current filters.'),link('Reset filters','./'))
  }
}
function refresh(){
  filter();display()
  history.replaceState(null,'','?'+new URLSearchParams(filters()))
}
async function start(){
  const data=await loadGraph()
  problems=data.problems
  try{
    corpus=validateCorpus(await read('erdos.json'),data.revision)
    $('credit').textContent=corpus.attribution+' Snapshot '+corpus.revision.slice(0,10)+'.'
  }catch{$('warning').textContent='Erdős index unavailable or mismatched. Only the curated records are shown.'}
  index();restore()
  if(new URLSearchParams(location.search).has('claim'))$('statement')?.scrollIntoView({block:'start'})
  $('search').onsubmit=e=>{e.preventDefault();refresh()}
  $('search').onreset=()=>setTimeout(refresh)
  for(const k of controls)$(k).oninput=refresh
  window.onpopstate=restore
  document.addEventListener('click',e=>{
    const a=e.target.closest('a[href^="?"]')
    if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button)return
    e.preventDefault()
    const target=a.closest('.choices')?'statement':'detail'
    navigate(new URL(a.href).searchParams)
    const panel=$(target)??$('detail')
    panel.tabIndex=-1
    panel.focus({preventScroll:true})
    panel.scrollIntoView({block:'start'})
  })
}
start().catch(e=>{
  $('count').textContent='Evidence unavailable'
  $('warning').textContent='Could not validate the source and registration snapshots. Reload to retry.'
  console.error(e)
})
