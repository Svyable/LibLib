// SPDX-License-Identifier: 0BSD
import {parseLookup, queryURL, routes, validateSnapshot, matchLookup, receiptLinks, receiptKey} from './core.mjs'
import {buildIdentityIndex,resolveIdentity,identityLinks} from '../profiles/identity.mjs'
const $=id=>document.getElementById(id)
const el=(tag,txt='',cls='')=>Object.assign(document.createElement(tag),{textContent:txt,className:cls})
const link=(txt,href,cls='')=>Object.assign(el('a',txt,cls),{href})
function card(title,subtitle,href){
  const a=link('',href,'route');a.append(el('strong',title),el('small',subtitle),el('span','↗','arrow'));return a
}
function renderRoutes(q,result=null){
  const r=routes(q,result)
  $('routes').replaceChildren(
    card(r.exactProfile?'Open contributor profile':'Search contributor profiles',r.exactProfile?'Indexed numeric GitHub account ID '+r.exactProfile:'Public contributor directory',r.profile),
    card('Find repositories','LibLib library finder',r.repos),
    card('Search declarations','GigaLean-powered explorer',r.declarations),
    card('Compare declaration names','Exact source and revision comparison',r.comparison))
}
function renderIdentity(result){
  const status=$('identityStatus'),host=$('identityResults')
  host.replaceChildren()
  if(result.kind==='empty'){status.textContent='Enter a handle, numeric GitHub ID, or explicitly listed public name.';return}
  if(result.kind==='unavailable'){status.textContent='Profile directory or public-name alias data unavailable or inconsistent. No exact identity resolved; use the directory search.';return}
  if(result.kind==='malformed-id'){status.textContent='Invalid numeric GitHub ID. Use a positive decimal ID without leading zeros, or @ for a handle.';return}
  if(result.kind==='unknown'){status.textContent='No exact identity match in the observed directory and explicit public aliases. Other accounts may exist.';return}
  status.textContent=result.kind==='ambiguous'?'Multiple exact identity records match. Choose a profile; no automatic winner.':'One exact identity record matches the observed directory.'
  for(const record of result.matches){
    const urls=identityLinks(record),article=el('article','','identity-card receipt')
    const label=record.login??('@'+record.giga)
    article.append(el('h3',label),el('p',record.id===null?'GigaLean-only record · no linked numeric GitHub account':'GitHub account ID '+record.id,'sub'))
    if(record.giga)article.append(el('p','GigaLean @'+record.giga+(record.id===null?' (unlinked)':' · public linked directory mapping'),'note'))
    article.append(el('p','Matched: '+record.reasons.join(' · '),'note'))
    if(record.aliases.length){
      const aliases=el('ul','','alias-list')
      for(const a of record.aliases){const item=el('li');item.append(el('strong',a.name),document.createTextNode(' · '+a.basis+' · '),link(a.source.label+' ↗',a.source.url));aliases.append(item)}
      article.append(aliases)
    }
    const nav=el('div','','receipt-links')
    if(urls.profile)nav.append(link('LibLib account ↗',urls.profile))
    if(urls.github)nav.append(link('GitHub ↗',urls.github))
    if(urls.giga)nav.append(link('GigaLean ↗',urls.giga))
    article.append(nav);host.append(article)
  }
}
function receipt(r,reasons=[]){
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
  article.append(badges,title,desc)
  if(reasons.length){article.append(el('p',reasons.join(' · '),'match-reasons'));if(reasons.some(s=>s.startsWith('Source-file listed')))article.append(el('p','Source file lists: '+r.sourceAuthors+' (name text only; PR actor remains '+r.author.login+').','note'))}
  article.append(head,ids,check)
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
const getJSON=async url=>{const r=await fetch(url);if(!r.ok)throw Error('Snapshot unavailable');return r.json()}
async function loadIdentity(q){
  if(!q){const result={kind:'empty',matches:[]};renderIdentity(result);return result}
  try{
    const [directory,aliases]=await Promise.all([getJSON('../profiles/index.json'),getJSON('../profiles/name-aliases.json')])
    const result=resolveIdentity(buildIdentityIndex(directory,aliases),q)
    renderRoutes(q,result);renderIdentity(result);return result
  }catch{
    const result={kind:'unavailable',matches:[]};renderIdentity(result);return result
  }
}
let q
try{q=parseLookup(location.search);renderQuery(q)}
catch(e){$('status').textContent=e.message+'; enter a new query.';$('identityStatus').textContent='Invalid query; no identity lookup attempted.'}
if(q!==undefined){
  Promise.all([getJSON('pending.json').then(validateSnapshot),loadIdentity(q)]).then(([data,resolution])=>{
    const found=matchLookup(data,q,resolution)
    const date=new Date(data.observedAt).toISOString().slice(0,10)
    const prefix=data.rows.length+' selected headers · '+date+' UTC capture. '
    const note=found.kind==='empty'?'Enter a name to inspect the pilot.':
      found.kind==='ambiguous'?'Multiple exact-name source receipts across snapshots: no automatic winner. Historical and private records do not establish a current collision. Compare repository, PR and exact head.':
      found.kind==='exact'?'One matching exact name in this snapshot. Other sources may exist.':
      found.rows.length?'Related source receipts (identity or source text match; not exact declaration-name equality).':'No matching source header in this bounded snapshot.'
    $('status').textContent=prefix+note
    $('matches').replaceChildren(...found.rows.map(r=>receipt(r,found.reasons?.[receiptKey(r)]??[])))
  }).catch(()=>{$('status').textContent='Pending snapshot unavailable or invalid. Existing directory links still work; no absence or uniqueness claim can be made.'})
}
