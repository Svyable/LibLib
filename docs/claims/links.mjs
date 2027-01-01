// SPDX-License-Identifier: 0BSD
import {loadGraph,forDeclaration,forProfile,href,matches,searchable,scopes} from './model.mjs'
const node=(tag,t,cls='')=>Object.assign(document.createElement(tag),{textContent:t,className:cls})
const a=(t,url)=>Object.assign(node('a',t),{href:url})
const text=t=>node('p',t)

export function profileClaims(id){
  const host=node('div','')
  host.append(node('h2','Claims and evidence'),text('Reading source records…'))
  loadGraph().then(({problems})=>{
    const rows=forProfile(problems,id)
    host.lastChild.replaceWith(text(rows.length
      ? 'These snapshots record this GitHub account as the source commit author. This connection does not establish theorem authorship, priority or review. Each problem appears once.'
      : 'No source commit for this account in the current sample. Other work may exist.'))
    host.append(a('Browse all claims →','../claims/'))
    for(const {p,claims} of rows){
      const panel=node('div','','panel')
      const h=node('h3','')
      h.append(a(p.title,href(p)))
      panel.append(h,node('span',p.discipline+' · '+claims.length+' linked claims','eyebrow'))
      for(const c of claims){
        const line=text('')
        line.append(a(c.title,href(p,c)),' · '+scopes[c.scope])
        panel.append(line)
      }
      host.append(panel)
    }
  }).catch(()=>host.lastChild.replaceWith(text('Claim evidence unavailable.')))
  return host
}

export function declarationEvidence(host,h){
  const slot=node('div','')
  host.replaceChildren(slot)
  loadGraph().then(({problems})=>{
    const rows=forDeclaration(problems,h)
    if(!rows.length)return
    slot.append(node('h3','Related claims'))
    for(const {p,c,exact} of rows){
      const info=text(exact?'Same source commit and declaration line. ':'Different revision or source line. Historical context only. ')
      info.append(a(p.title+' · '+c.title,href(p,c)))
      slot.append(info)
    }
  }).catch(()=>slot.append(text('Claim evidence unavailable.')))
}

// Local and offline. No question, contributor or claim is forwarded to GigaLean.
export function localClaims(host,q,repo,revision){
  const slot=node('div','')
  host.replaceChildren(slot)
  loadGraph().then(({problems})=>{
    const query=q.trim(), project=repo.toLowerCase().trim()
    const results=problems.flatMap(p=>{
      const claims=p.claims.filter(c=>
        (!project||c.proofs.some(t=>t.origin?.repo.toLowerCase()===project&&(!revision||t.origin.rev===revision))) &&
        (!revision||c.proofs.some(t=>t.origin?.rev===revision)) &&
        matches([p.title,p.context,p.discipline,searchable(c)].join(' '),query))
      return claims.length?[{p,claims}]:[]
    })
    for(const {p,claims} of results.slice(0,4)){
      const item=node('article','')
      item.append(a(p.title+' · '+claims.length+' matching claims',href(p,claims[0])),
        text(scopes[claims[0].scope]+' · '+claims[0].statement))
      slot.append(item)
    }
    if(!results.length)slot.append(text('No linked claims for these filters in the curated sample.'))
    slot.append(a('Search all problems and approaches →','../claims/?q='+encodeURIComponent(query||project)))
  }).catch(()=>slot.append(text('Claim evidence unavailable. GigaLean search is still available.')))
}
