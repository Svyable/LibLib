// SPDX-License-Identifier: 0BSD
// Account-shard evidence plus optional static source receipts; no external API calls.
import {mountCreditExplorer} from './credit-observatory.mjs';
function element(tag,text='',cls=''){
  const node=document.createElement(tag)
  node.textContent=text
  node.className=cls
  return node
}
function link(text,href){
  const a=element('a',text.replace(/ ↗$/, ' →'))
  const url=new URL(href,location.href)
  if(url.origin===location.origin||['https://github.com','https://mathecon.dev'].includes(url.origin))a.href=url.href
  return a
}
function row(...items){
  const div=element('div','','row')
  div.append(...items)
  return div
}
const day=at=>new Date(at).toISOString().slice(0,10)
function stamp(at,withTime=false){
  const date=element('small')
  const time=element('time',day(at))
  time.dateTime=at
  time.style.whiteSpace='nowrap'
  date.append(time)
  if(withTime)date.append(' '+new Date(at).toISOString().slice(11,16)+'\u00a0UTC')
  return date
}

export function evidencePanel(a){
  if(!a?.id||!a.login)return null
  const {roles=[],reuse=[],discussions=[],audits=[]}=a.evidence||{}
  const panel=element('section','','stack')
  panel.id='profile-evidence'
  panel.append(element('h2','Evidence beyond merges'),
    element('p','These samples link to individual public records. They leave credit allocations and ranks unchanged.'),mountCreditExplorer(a))
  const heading=label=>panel.append(element('h3',label,'stack'))
  if(reuse.length){
    heading('Lean proof reuse')
    for(const r of reuse){
      const byProvider=String(a.id)===r.provider.id
      const other=byProvider?r.consumer:r.provider
      const context=element('p')
      context.append(byProvider?'Used in PRs by ':'Uses declarations from PRs by ',
        link(other.login,'?id='+other.id),' · '+r.distinctUses+' distinct declaration uses · '+day(r.observedAt))
      panel.append(context)
      for(const c of r.clients){
        const status=c.merged?'Merged':c.state==='closed'?'Closed unmerged':c.draft?'Open draft':'Open'
        panel.append(row(link(c.repository+' #'+c.number+' ↗',c.url),element('small',status+' at observation')))
      }
    }
    panel.append(element('p','Each source PR, declaration and client PR combination counts once. The evidence identifies PR accounts.'),
      link('Inspect definitions and proof invocations →','../reuse/'))
  }
  if(audits.length){
    heading('Lean declaration audits')
    panel.append(element('p','The audited source matches the merged files. Checks can include definitions and tests. Authorship of individual declarations remains unknown.'))
    for(const p of audits){
      const count=p.sourceTheorems===null?'Theorem count unknown':p.sourceTheorems+' source theorems'
      const left=element('span')
      left.append(link(p.proofPr+' ↗',p.prURL),' · '+p.role+' · '+day(p.observedAt))
      panel.append(row(left,link(p.namedAuditCount+' named checks · '+count+' ↗',p.receiptUrl)))
    }
  }
  if(discussions.length){
    heading('Reviews and comments')
    panel.append(element('p','Each linked event appears once. Multiple reviews can refer to the same PR.'))
    for(const d of discussions){
      const left=element('span')
      left.append(link(d.repository+' #'+d.number+' ↗',d.source),' · '+d.label)
      if(d.followup)left.append(' · ',link('Cited in #'+d.followup.split('/').at(-1)+' ↗',d.followup))
      panel.append(row(left,stamp(d.at,true)))
    }
  }
  if(roles.length){
    heading('Project roles')
    panel.append(element('p','GitHub associations describe the linked record. Project listings and proposals are separate. Current permissions are unknown.'))
    for(const r of roles){
      const label=link(r.repository+' · '+r.label+' ↗',r.source)
      if(r.value==='proposed')label.className='status'
      panel.append(row(label,stamp(r.at)))
    }
  }
  return panel
}
