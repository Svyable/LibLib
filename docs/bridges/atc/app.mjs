// SPDX-License-Identifier: 0BSD
import {validate,summary,select,artifactURL,repo,revision,report} from './model.mjs'
const $=id=>document.getElementById(id)
const node=(tag,text='',cls='')=>Object.assign(document.createElement(tag),{textContent:text,className:cls})
const a=(text,href,cls='')=>Object.assign(node('a',text,cls),{href})
const url=(q,id='')=>{const p=new URLSearchParams;if(q)p.set('q',q);if(id)p.set('id',id);return p.size?'?'+p.toString():'./'}
const source=path=>'https://github.com/'+repo+'/blob/'+revision+'/'+path
let data
function render(){
 const q=$('q').value.trim(), id=new URLSearchParams(location.search).get('id')??''
 const rows=select(data,q,id),s=summary(data,rows)
 $('count').textContent=s.challengeFiles+' of '+data.entries.length+' challenge files · '+s.passes+' of '+s.checks+' reported selected checks passed'
 $('entries').replaceChildren()
 for(const e of rows){
  const card=node('article','','atc-card'),top=node('div','','atc-card-head')
  top.append(node('h2',e.title),node('strong','8/8 reported pass','atc-pass'))
  const links=node('nav','','atc-links');links.append(a('Challenge statement ↗',artifactURL(e,'challenge')),a('Configuration ↗',artifactURL(e,'configuration')),a('Solution source ↗',artifactURL(e,'solution')),a('Permalink',url('',e.id)))
  const checks=node('ul','','atc-checks')
  for(const c of data.checks){let item=node('li'),badge=node('span','✓','atc-check');badge.setAttribute('aria-hidden','true');item.append(badge,node('span',c.label),node('small',c.kind+' · '+c.version));item.setAttribute('aria-label',c.label+': MIT-reported pass, '+c.kind+', '+c.version);checks.append(item)}
  card.append(top,node('code',e.theorem,'atc-theorem'),node('p',e.challenge.lines+' challenge lines · Semantic equivalence: not assessed','atc-muted'),links,checks,a('Original MIT report, including per-challenge logs ↗',report))
  $('entries').append(card)
 }
 if(!rows.length)$('entries').append(node('p','No matching pinned challenge.'))
}
function restore(){const p=new URLSearchParams(location.search);$('q').value=p.get('q')??'';render()}
async function start(){
 const res=await fetch('./snapshot.json');if(!res.ok)throw Error('unavailable')
 data=validate(await res.json());const totals=summary(data)
 $('totalChecks').textContent=totals.passes+'/'+totals.checks
 $('totalCaption').textContent=totals.challengeFiles+' exact challenge files · '+totals.lines.toLocaleString('en-US')+' source lines · report edition 1 Jan 2027, 16:55 UTC'
 const ctx=data.reportContext
 $('methodText').textContent='MIT reports '+ctx.repoModules.toLocaleString('en-US')+' repository modules and '+ctx.uncompressedExportsGB+' GB of uncompressed proof exports. Nine selected checks succeeded after earlier memory-stopped runs; stopped runs are not verdicts. Older con-leche/con-ron versions declined a type kind; the selected accepted checks use 4.37.0-rc2. The challenge files use Lean '+data.source.lean+'. Permitted axioms: '+data.source.permittedAxioms.join(', ')+'. LibLib fetched the small source files and configurations, not proof exports, and did not rerun the kernels.'
 $('sourceLinks').append(a('OpenAI family 389 ↗',source('CONTENTS.md')+'#family-389'),' · ',a('Reading guide ↗',source('preprints/The-arithmetic-tensor-curve-December-30-2026/guide/README.md')),' · ',a('Pinned source tree ↗','https://github.com/'+repo+'/tree/'+revision),' · ',a('Method & attribution', 'README.md'))
 $('explore').hidden=false
 $('filters').onsubmit=e=>{e.preventDefault();history.replaceState(null,'',url($('q').value.trim()));render()}
 $('q').oninput=()=>{history.replaceState(null,'',url($('q').value.trim()));render()}
 $('reset').onclick=()=>{history.replaceState(null,'','./');$('q').value='';render()}
 window.addEventListener('popstate',restore);restore()
}
start().catch(()=>{$('error').hidden=false;$('explore').hidden=true;$('totalCaption').textContent='Pinned evidence unavailable.'})
