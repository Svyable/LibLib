// SPDX-License-Identifier: 0BSD
import {activityLane,roleLanes,reuseLane} from '../docs/evidence-lanes.mjs'
import {graphMap} from '../docs/contribution-graph/model.mjs'

// These small, independently sampled sources enrich existing profiles only.
// Reuse the validators behind the public evidence views at build time.
export function attachEvidence(people,{badges,badgeSeed,reuse,graph,projection,activity}={}){
  const profiles=new Map(),events=new Map()
  function entry(id){
    if(!Number.isSafeInteger(id)||id<1||!people.has(id))return
    if(!profiles.has(id))profiles.set(id,{roles:[],discussions:[],reuse:[],audits:[]})
    return profiles.get(id)
  }

  // The same GitHub event may appear in the event feed, badges and audited
  // graph. A later, more descriptive record replaces the label, never the actor.
  function record(id,{repository,number,kind,label,at,source,followup}){
    const match=/^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/(?:pull|issues)\/([1-9]\d*)#(pullrequestreview-|issuecomment-|discussion_r)([1-9]\d*)$/.exec(source)
    if(!match||match[1]!==repository||Number(match[2])!==number||
      (match[3]==='pullrequestreview-')!==(kind==='review')||!Number.isFinite(Date.parse(at)))throw Error('Unbound discussion source')
    const key=match[3]+match[4],prior=events.get(key)
    if(prior&&(prior.id!==id||prior.source!==source||Date.parse(prior.at)!==Date.parse(at)))throw Error('Conflicting discussion evidence')
    events.set(key,{id,repository,number,kind,label,at,source,followup})
  }
  for(const e of projection?.events||[]){
    if(!e.graphReady||e.status!=='observed'||e.eventActor?.type!=='User')continue
    const review=e.kind==='pr-review'
    if(!review&&!['issue-comment','pr-comment','pr-inline-comment'].includes(e.kind))continue
    if(review&&e.reviewState==='PENDING')continue
    record(e.eventActor.id,{repository:projection.repository.slug,number:e.workNumber,
      kind:review?'review':'comment',label:review?'Review · '+e.reviewState:e.kind==='pr-inline-comment'?'Inline comment':'Comment',
      at:e.at,source:e.source})
  }
  if(badges&&badgeSeed){
    for(const actor of new Set(badges.records.map(r=>r.actorId))){
      const id=Number(actor),p=entry(id)
      if(!p)continue
      for(const g of roleLanes(badges,badgeSeed,{key:'id:'+actor})){
        for(const b of [...g.association,...g.recognition]){
          if(b.positive===false)continue
          const source=b.source||b.sources.find(url=>!url.includes('#'))||b.sources[0]
          const at=badges.records.find(r=>r.url===source&&r.actorId===actor)?.observedAt||b.observedAt
          p.roles.push({repository:g.repository,label:b.label,value:b.value,at,source})
        }
        for(const a of g.activity.filter(b=>b.value==='comment-review')){
          for(const source of a.sources){
            const r=badges.records.find(r=>r.url===source)
            record(id,{repository:g.repository,number:r.number,kind:'review',label:'Nonblocking review',at:r.submittedAt,source})
          }
        }
      }
    }
  }
  if(graph){
    const nodes=graphMap(graph)
    for(const e of graph.edges){
      if(!['review','substantive-comment'].includes(e.kind)||e.status!=='documented')continue
      const work=nodes.get(e.work),source=e.sources[0].url
      // Match an exact citation of this event, not merely a shared PR.
      const citation=graph.edges.find(c=>c.kind===(e.kind==='review'?'review-adoption':'cited-discussion')&&
        c.status==='documented'&&c.provider===e.work&&c.nodes.includes(e.eventActor)&&
        c.sources.some(s=>s.url===source)&&c.sources.some(s=>s.url===nodes.get(c.client).url))
      record(nodes.get(e.eventActor).githubId,{repository:nodes.get(work.repo).slug,number:work.number,
        kind:e.kind==='review'?'review':'comment',label:e.label,at:e.at,source,followup:citation&&nodes.get(citation.client).url})
    }
  }
  for(const {id,...event} of events.values()){
    if(!people.get(id)?.reviews?.includes(event.source))entry(id)?.discussions.push(event)
  }
  if(reuse){
    const actors=new Set(reuse.groups.flatMap(g=>[g.client.actor.id,...g.edges.map(e=>e.provider.actor.id)]))
    for(const actor of actors){
      const p=entry(Number(actor))
      if(p)p.reuse=reuseLane(reuse,{key:'id:'+actor})
    }
  }
  if(activity){
    for(const id of new Set(activity.rows.map(r=>r.prAuthorId))){
      const p=entry(id)
      if(!p)continue
      for(const role of ['primary','fork']){
        const {proofs,observedAt}=activityLane(activity,{key:'id:'+id,role})
        for(const {proofPr,prURL,namedAuditCount,sourceTheorems,receiptUrl} of proofs){
          p.audits.push({proofPr,prURL,namedAuditCount,sourceTheorems,receiptUrl,observedAt,role})
        }
      }
    }
  }
  for(const [id,p] of profiles){
    p.discussions.sort((a,b)=>Date.parse(b.at)-Date.parse(a.at))
    if(Object.values(p).some(rows=>rows.length))people.get(id).evidence=p
  }
}
