// SPDX-License-Identifier: 0BSD
import {parseLookup, queryURL, routes, validateSnapshot, matchLookup, receiptLinks} from './core.mjs'
const $=id=>document.getElementById(id)
const el=(tag,txt='',cls='')=>Object.assign(document.createElement(tag),{textContent:txt,className:cls})
const link=(txt,href,cls='')=>Object.assign(el('a',txt,cls),{href})
function card(title,subtitle,href){
  const a=link('',href,'route');a.append(el('strong',title),el('small',subtitle),el('span','↗','arrow'));return a
}
function renderRoutes(q){
  const r=routes(q)
  $('routes').replaceChildren(
    card(r.exactProfile?'Open contributor profile':'Search contributor profiles',r.exactProfile?'Verified numeric GitHub account ID '+r.exactProfile:'Public contributor directory',r.profile),
    card('Find repositories','LibLib library finder',r.repos),
    card('Search declarations','GigaLean-powered explorer',r.declarations))
}
function receipt(r){
  const urls=receiptLinks(r),article=el('article','','receipt')
  const title=el('h3',r.name)
  const badges=el('div','','badges')
  badges.append(el('span',r.state+' at capture','chip'),el('span',r.historical?'Historical head':'Pinned head','chip'),el('span',r.visibility==='private'?'Private helper · not exported':'Public header','chip'),el('span','Source only','chip'))
  const desc=el('p',r.repo+' #'+r.pr+' · PR author '+r.author.login+' (GitHub '+r.author.id+') · observed '+r.observedAt.slice(0,10),'sub')
  const head=el('pre',r.header,'signature')
  const ids=el('p',r.path+' · L'+r.start+'–'+r.end+' · '+r.head.slice(0,12),'mono')
  const check=el('p',r.mainCheck.result==='same-file-not-present-on-upstream-main'?'The file was absent on the pinned upstream main.':'No matching declaration header in the same file on pinned upstream main.','note')
  check.append(document.createTextNode(' This is not a corpus-wide absence check.'))
  const nav=el('div','','receipt-links')
  nav.append(link('Pinned source ↗',urls.source),link('Public PR ↗',urls.pr),link('PR author profile ↗',urls.author))
  const details=el('details');details.append(el('summary','Exact receipt identifiers'))
  const meta=el('dl')
  for(const [k,v] of [['Repository ID',r.repositoryId],['PR',r.repo+' #'+r.pr],['Head',r.head],['Source blob',r.blob],['Comparison base',r.mainCheck.repo+' '+r.mainCheck.commit],['Comparison blob',r.mainCheck.blob??'File not present'],['Source file copyright',r.sourceCopyright],['Source file listed authors',r.sourceAuthors],['Source license',r.sourceLicense]]){
    meta.append(el('dt',k),el('dd',String(v),'mono'))
  }
  details.append(meta,link('Source blob API ↗',urls.blob),document.createTextNode(' · '),link('Apache-2.0 source license','LICENSE-APACHE.txt'))
  article.append(badges,title,desc,head,ids,check)
  if(r.supersededHead)article.append(el('p','Historical header; a later observed head renamed it as a private helper. This receipt does not describe the latest public API.','resolution'))
  if(r.replacesName)article.append(el('p','Private source replacement for '+r.replacesName+'. Rename observed; proof replay not asserted.','resolution'))
  article.append(nav,details)
  return article
}
function renderQuery(q){
  $('q').value=q
  renderRoutes(q)
  $('share').hidden=!q
  $('permalink').href=queryURL(q)
  $('copyStatus').textContent=''
  $('copy').onclick=async()=>{
    const href=new URL(queryURL(q),location.href).href
    try{await navigator.clipboard.writeText(href);$('copyStatus').textContent='Copied.'}
    catch{$('copyStatus').textContent='Copy the shareable link using your browser.'}
  }
}
let q
try{q=parseLookup(location.search);renderQuery(q)}
catch(e){$('status').textContent=e.message+'; enter a new query.'}
if(q!==undefined){
  fetch('pending.json').then(r=>{if(!r.ok)throw Error('Snapshot unavailable');return r.json()}).then(validateSnapshot).then(data=>{
    const found=matchLookup(data,q)
    const date=new Date(data.observedAt).toISOString().slice(0,10)
    const prefix=data.rows.length+' selected headers · '+date+' UTC capture. '
    const note=found.kind==='empty'?'Enter a name to inspect the pilot.':
      found.kind==='ambiguous'?'Multiple exact-name source receipts across snapshots: no automatic winner. Historical and private records do not establish a current collision. Compare repository, PR and exact head.':
      found.kind==='exact'?'One matching exact name in this snapshot. Other sources may exist.':
      found.rows.length?'Related source headers (text match only).':'No matching source header in this bounded snapshot.'
    $('status').textContent=prefix+note
    $('matches').replaceChildren(...found.rows.map(receipt))
  }).catch(()=>{$('status').textContent='Pending snapshot unavailable or invalid. Existing directory links still work; no absence or uniqueness claim can be made.'})
}
