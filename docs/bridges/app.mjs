// SPDX-License-Identifier: 0BSD
import {base, challenges, labels, validate, select, summary, folder} from './model.mjs'

const $=id=>document.getElementById(id)
const node=(tag,text='',cls='')=>Object.assign(document.createElement(tag),{textContent:text,className:cls})
const link=(text,href,cls='')=>Object.assign(node('a',text,cls),{href})
const href=args=>'?'+new URLSearchParams(args)
const source=path=>base+path
const nav=(...items)=>{const n=node('nav');n.append(...items);return n}
const line=(...items)=>{const n=node('div','','line');n.append(...items);return n}
const step=title=>{const n=node('div','','step');n.append(node('h3',title));return n}
const verdict=c=>c.status==='pass'?'Pass':'No verdict · capacity'
const keys=['q','topic','challenge','review']
const git='https://github.com/constantterm/gln/'
let data, result=''

function report(){
  const all=summary(data)
  $('reviewNote').append(' MIT reports review for '+all.reviewed+' statements. ',
    link('See the unreviewed addition →','?review=unreviewed#explore'))
  for(const [key,set] of Object.entries(data.sets)){
    const stats=summary(data,select(data,{challenge:key}))
    const name=link(challenges[key],href({challenge:key})+'#explore')
    name.append(node('small',stats.statements+' statements'))
    const cells=node('div','','cells')
    for(const c of set.checks){
      const a=link(c.status==='pass'?'✓':'–',source(c.log),'cell'+(c.status==='pass'?'':' limited'))
      a.title=challenges[key]+' · '+labels[c.check]+' · '+verdict(c)+' · open log'
      a.setAttribute('aria-label',a.title)
      cells.append(a)
    }
    const row=node('div','','set')
    row.append(name,cells,node('b',stats.passes+'/8'))
    $('matrix').append(row)
  }
  $('verdict').textContent=all.passes+' passes · '+all.noVerdicts+' without a verdict · '+all.rejected+
    ' rejections. Both con-ron modes hit a size limit on the larger exports.'
  $('build').append('MIT used Lean '+data.lean+', ',
    link('Mathlib '+data.mathlib.slice(0,12),'https://github.com/leanprover-community/mathlib4/tree/'+data.mathlib),
    ' and ',link('GLₙ '+data.commit.slice(0,12),git+'tree/'+data.commit),' with a ',
    link('five-line patch',source(data.patch)),'. The catalog tracks a separate GLₙ revision. The published bridges import Challenge. MIT substituted Results.All to build the proofs. The challenge files deliberately omit proofs.')
}

function renderStatement(r){
  const set=data.sets[r.challenge], stats=summary(data,[r])
  const late=r.review==='unreviewed'
  const review=node('strong',late?'Unreviewed':'Review reported',late?'warn':'')
  const statement=step('Mathlib statement')
  statement.append(node('code',r.statement),review)
  if(late)statement.append(node('p','The separate Hodge and Galois statements allow different witnesses. This later addition requires the same data to satisfy both conditions. It was added after review.','warn'))
  const checked=folder(set)+r.statementFile, current='lean/'+r.statementFile
  const versions=nav(link('Checked copy ↗',source(checked)),link('Published source ↗',source(current)),
    link('MIT description ↗',data.source+'#'+r.id))
  if(data.sha256[checked]!==data.sha256[current]){
    const diff='record/comment-changes/challenge-'+set.machine+'-statements/'+r.statementFile.split('/')[1].replace('.lean','.diff')
    versions.append(link('Comment changes ↗',source(diff)))
  }
  statement.append(versions)

  const proof=step('Derivation from GLₙ')
  proof.append(node('code','GlnBridges.'+r.id),
    nav(link('Bridge source ↗',source('lean/'+r.bridgeFile)),link('Axiom report ↗',source(r.axiomLog))),
    node('p','MIT reports '+data.axioms.join(', ')+'. The results below identify the upstream family and can include indirect uses.'))
  for(const name of r.results){
    const family=node('div','','result')
    family.append(link(name+' ↗',git+'blob/'+data.commit+'/Challenge.lean#L'+data.results[name]),
      link('All '+select(data,{result:name}).length+' related statements',href({result:name})+'#explore'))
    proof.append(family)
  }
  const machine=step('Challenge checks · '+challenges[r.challenge])
  machine.append(node('strong',stats.passes+' of 8 passed'),
    node('span',' · '+(stats.noVerdicts?'2 without a verdict':'0 without a verdict'),stats.noVerdicts?'warn':''),
    node('p','These results cover the full set of '+select(data,{challenge:r.challenge}).length+' statements. They do not assess the description.'),
    nav(link('Challenge file ↗',source('lean/'+r.challenge+'.lean')),
      link('Theorem list ↗',source(folder(set)+r.challenge+'.json')),
      link('Input hashes ↗',source(folder(set)+'SHA256SUMS'))))
  const logs=node('details')
  logs.append(node('summary','Inspect the eight logs'))
  for(const c of set.checks){
    const a=link(labels[c.check]+' ↗',source(c.log),'log')
    a.append(node('span',verdict(c)+' · exit '+c.exit,c.status==='pass'?'':'warn'))
    logs.append(a)
  }
  machine.append(logs)
  $('detail').replaceChildren(line(node('span',data.topics[r.topic],'label'),link('Permalink',href({id:r.id})+'#detail')),
    node('h2',r.title),statement,proof,machine)
}

function params(){
  const entries=keys.map(k=>[k,$(k).value.trim()]).filter(([,v])=>v)
  return Object.fromEntries(result?[...entries,['result',result]]:entries)
}
function render(id){
  const filters=params(), rows=select(data,filters)
  const r=id?rows.find(x=>x.id===id):rows[0]
  $('family').replaceChildren()
  if(result)$('family').append('Upstream family · '+result+' ',link('Clear','./#explore'))
  $('total').textContent=rows.length+' of '+data.rows.length+' statements'
  const list=$('list')
  const offset=list.scrollTop
  list.replaceChildren()
  for(const row of rows){
    const a=link(row.title,href({...filters,id:row.id})+'#detail','entry')
    a.prepend(node('span',data.topics[row.topic]))
    if(row.review==='unreviewed')a.append(node('em','Unreviewed'))
    if(row===r)a.setAttribute('aria-current','true')
    a.onclick=e=>{
      if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return
      e.preventDefault()
      history.pushState(null,'',a.href)
      render(row.id)
      $('detail').focus({preventScroll:true})
      if(matchMedia('(max-width:700px)').matches||$('detail').getBoundingClientRect().top<0)
        $('detail').scrollIntoView({block:'start'})
    }
    list.append(a)
  }
  const active=list.querySelector('[aria-current]')
  list.hidden=!rows.length
  if(active){
    list.scrollTop=id?offset:0
    const box=list.getBoundingClientRect(), pos=active.getBoundingClientRect()
    if(pos.top<box.top||pos.bottom>box.bottom)list.scrollTop+=pos.top-box.top
  }
  if(r)renderStatement(r)
  else $('detail').replaceChildren(node('p',id?'This statement is unavailable under the current filters.':'No matching statements.'),link('Show all statements','./#explore'))
}
function restore(){
  const p=new URLSearchParams(location.search)
  for(const k of keys)$(k).value=p.get(k)??''
  result=p.get('result')??''
  render(p.get('id'))
  if(location.hash==='#detail'||location.hash==='#explore'||location.hash==='#method')
    $(location.hash.slice(1)).scrollIntoView()
}
function refresh(){
  history.replaceState(null,'',href(params()))
  render()
}
async function start(){
  const response=await fetch('./gln.json')
  if(!response.ok)throw Error('No index')
  data=validate(await response.json())
  for(const [k,v] of Object.entries(data.topics))$('topic').add(new Option(v,k))
  for(const [k,v] of Object.entries(challenges))$('challenge').add(new Option(v,k))
  report()
  $('explore').hidden=false
  $('filters').oninput=refresh
  $('filters').onsubmit=e=>{e.preventDefault();refresh()}
  $('filters').onreset=()=>{result='';setTimeout(refresh,0)}
  window.addEventListener('popstate',restore)
  restore()
}
start().catch(()=>{
  $('explore').hidden=true
  $('error').hidden=false
  $('error').textContent='The local evidence index is unavailable or inconsistent. Open the original MIT report above.'
})
