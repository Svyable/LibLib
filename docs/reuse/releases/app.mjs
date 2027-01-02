// SPDX-License-Identifier: 0BSD
import {validateEvidence,sourceLink,jobLink} from './model.mjs'
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e}
const link=(label,url)=>{const a=node('a',label);a.href=url;return a}
const wrap=document.getElementById('records')
try{
 const response=await fetch('evidence.json',{cache:'no-cache'})
 if(!response.ok)throw Error('Snapshot unavailable')
 const d=validateEvidence(await response.json())
 wrap.replaceChildren()
 for(const r of d.records){
  const a=node('article');a.id=r.id
  a.append(node('div',r.repo+' · '+r.head.slice(0,12),'repo'),node('h2',r.title),node('p',r.claim),node('p',r.limits,'scope limit'),link('Open instrument',r.site))
  const metrics=node('div',undefined,'metrics')
  for(const c of r.checks){const div=node('div');div.append(node('strong',c.count.toLocaleString()),node('span',c.label));metrics.append(div)}
  a.append(metrics,node('p',r.oracle.mode==='core-executable-reference'?'Lean-core executable reference · No kernel audit/replay claimed for this oracle.':r.oracle.namedAudits+' named standard-only audits · Fresh core replay observed.'))
  a.append(node('p','Caught mutation: '+r.mutation),node('p',r.ordering,'limit'))
  for(const g of r.receipts){const row=node('div',undefined,'gate');row.append(node('b',g.stage.replaceAll('-',' ')+' ✓'),link('Exact job '+g.job,jobLink(r.repo,g.run,g.job)),node('span',g.at));a.append(row)}
  const details=node('details');details.append(node('summary','Exact source, theorem and runtime pins'));const list=node('ul')
  for(const f of r.files){const li=node('li');li.append(link(f.path,sourceLink(r.repo,r.head,f.path)),node('div',f.role+' · blob '+f.blob,'meta'));list.append(li)}
  for(const p of r.proofs){const li=node('li');li.append(link('Historical native proof job',jobLink(r.repo,p.run,p.job)),node('div',p.head+' · '+p.scope,'meta'));for(const n of p.names)li.append(node('div',n,'meta'));list.append(li)}
  if(r.oracle.names)for(const n of r.oracle.names)list.append(node('li',n,'meta'))
  details.append(list);a.append(details,node('p','Browser and production bytes: not independently observed here. Adoption: not claimed.','meta'));wrap.append(a)
 }
 const m=document.getElementById('method');m.append(node('h2','Method and provenance'),node('p',d.scope),node('p',d.observedAt,'meta'),link('Snowball proof-backed release standard',sourceLink(d.method.repo,d.method.head,d.method.path)),node('p',d.method.scope),link('Observed method validator job',jobLink(d.method.repo,d.method.run,d.method.job)))
}catch(e){wrap.setAttribute('role','alert');wrap.textContent='Evidence could not be validated. Read the source JSON; no success state is shown.'}
