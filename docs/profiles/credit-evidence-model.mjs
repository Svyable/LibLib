// SPDX-License-Identifier: 0BSD
import {validate as validateCredit} from '../credit/ledger.mjs';
import {summarizePilot} from '../reuse/model.mjs';
import {removalAnchor,removalKey,profileRemovals} from '../reuse/removal.mjs';
import {validate as validateAdoptions,subject} from '../impact/model.mjs';
export const lanes={
 allocated:'Curated work records',submitted:'Other review submissions',approval:'Approval events',comment:'Thread / inline comments',received:'Reviews received',adopted:'Suggestions adopted by others',implemented:'Suggestions implemented',reuseOut:'Declaration uses by others',reuseIn:'Declaration uses from others',audits:'Proof audit receipts',integrations:'Maintainer integration receipts',roles:'Project role records'
};
const gh=/^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/(?:pull|issues)\/(\d+)(?:#(?:pullrequestreview-|issuecomment-|discussion_r)\d+)?$/;
const review=/^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/pull\/(\d+)#pullrequestreview-(\d+)$/;
const date=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))?x:null;
const account=x=>x&&/^[1-9]\d*$/.test(String(x.id))&&typeof x.login==='string'&&x.login.trim();
const same=(a,b)=>String(a)===String(b);
const prKey=(repo,n)=>repo.toLowerCase()+'#'+n;
const status=c=>c.merged||c.state==='merged'?'Merged':c.state==='closed'||c.state==='closed-unmerged'?'Closed unmerged':c.draft?'Open draft':'Open';
const L=(label,url)=>({label,url});
const other=x=>account(x)?{id:String(x.id),login:x.login}:null;
function safeRead(f){try{return f()}catch{return null}}
export function buildEvidence(a,raw={}){
 if(!account(a))throw Error('Missing account');
 const rows=new Map(),scope=Object.fromEntries(Object.keys(lanes).map(k=>[k,null])),e=a.evidence;
 const add=(x)=>{
  // Source identity is lane-specific, never a transferable score. Same review in two snapshots enriches one row.
  if(!x.key||!Object.hasOwn(lanes,x.lane)||!x.title||!x.links.length)return;
  const prev=rows.get(x.key);
  if(prev){
   if(prev.direction!==x.direction||prev.repo!==x.repo||prev.at&&x.at&&prev.at!==x.at||prev.other&&x.other&&!same(prev.other.id,x.other.id))throw Error('Conflicting source observation');
   rows.set(x.key,{...prev,...x,at:x.at||prev.at,other:x.other||prev.other});
  }else rows.set(x.key,x);
 };
 const own='Own work',given='Given / provided',received='Received / used',observed='Observed role';
 const base=(lane,key,title,direction,detail,at,other,links,repo='')=>({lane,key,title,direction,detail,at:date(at),other,links,repo});
 // Credit allocation is the documented share, not a theorem or impact count. Raw ledger only augments matched shard rows.
 const credit=safeRead(()=>{validateCredit(raw.credit);return raw.credit});
 if(Array.isArray(a.contributions)){
  scope.allocated='Curated ledger only · '+(credit?.release||'profile snapshot')+'; not all work';
  for(const [id,role,title,share] of a.contributions){
   if(typeof id!=='string'||typeof title!=='string'||!Number.isSafeInteger(share)||share<=0)continue;
   const x=credit?.events.find(x=>x.id===id&&x.role===role&&x.title===title&&x.shares['gh-'+a.id]===share&&['documented','reviewed'].includes(x.status));
   const xs=[L('Credit record','../credit/#work/'+id),...(x?[L('Public source',x.source),L('Citation',x.citation)]:[])];
   const c=base('allocated','credit:'+id,title,own,role+' · '+(share/1000)+' allocated credit'+(x?' · '+x.status:' · profile receipt; source not reconciled'),null,null,xs,x?.field||'');c.share=share;add(c);
  }
 }
 // Source of a submitted discussion binds the actor through the account shard.
 for(const d of e?.discussions||[]){
  if(!gh.test(d.source)||!['review','comment'].includes(d.kind))continue;
  const event=d.kind==='review',approved=event&&/\bAPPROVED\b/.test(d.label);
  const lane=approved?'approval':event?'submitted':'comment';
  const links=[L('Exact event',d.source),...(d.followup?[L('Cited follow-up',d.followup)]:[])];
  add(base(lane,'sent:'+d.source,d.repository+' #'+d.number,given,d.label+' · source-observed discussion',d.at,null,links,d.repository));
  scope[lane]='Bounded account-shard discussion sample';
 }
 for(const url of a.reviews||[]){
  const m=url.match(review);if(!m)continue;
  const key='sent:'+url;
  // An exact observed approval has priority over a generic review label.
  if(rows.has(key)){const p=rows.get(key);rows.set(key,{...p,lane:'approval'});}
  else add(base('approval',key,m[1]+' #'+m[2],given,'Sampled approval on merged revision; current approval state not inferred',null,null,[L('Exact review',url)],m[1]));
  scope.approval='Sampled approvals; not a current approval rollup';
 }
 for(const p of a.reviewedBy||[]){
  for(const url of p.sources||[]){
   const m=url.match(review);if(!m||m[1]!==p.repo||Number(m[2])!==p.number||!p.by)continue;
   add(base('received','received:'+url,p.repo+' #'+p.number,received,'Review received · outcome and date not captured in shard',null,p.by===subject?{id:String(subject),login:'Svyable'}:null,[L('Exact review',url)],p.repo));
   scope.received='Sampled incoming review references, not all reviews received';
  }
 }
 const rs=raw.reviews;
 if(rs?.version===1&&rs.reviewer?.id===subject&&date(rs.observedAt)&&Number.isSafeInteger(rs.inspected)&&Number.isSafeInteger(rs.discovered)&&rs.inspected>=0&&rs.discovered>=rs.inspected&&Array.isArray(rs.pulls)){
  let matched=false;
  for(const p of rs.pulls){
   if(!account(p.author)||same(p.author.id,subject))continue;
   const sending=same(a.id,subject),receiving=same(a.id,p.author.id);
   if(!sending&&!receiving)continue;
   matched=true;
   for(const r of p.events||[]){
    const m=r.source?.match(review);if(!m||m[1]!==p.repo||Number(m[2])!==p.number||Number(m[3])!==r.id||!date(r.at))continue;
    const lane=receiving?'received':r.state==='APPROVED'?'approval':'submitted';
    const key=(receiving?'received:':'sent:')+r.source;
    const prev=rows.get(key);
    // Preserve specific source label and a cited follow-up if previous shard evidence supplies it.
    const links=prev?.links||[L('Exact review',r.source)];
    add(base(lane,key,p.repo+' #'+p.number,receiving?received:given,'Review · '+r.state+(prev?.detail&&!prev.detail.startsWith('Review · '+r.state)?' · '+prev.detail:''),r.at,sending?other(p.author):other(rs.reviewer),links,p.repo));
   }
  }
  if(matched){
   const s=rs.inspected+' of '+rs.discovered+' discovered PRs inspected · observed '+rs.observedAt.slice(0,10)+' UTC';
   if(same(a.id,subject)){scope.submitted=s;scope.approval=s}else scope.received=s;
  }
 }
 const ad=safeRead(()=>validateAdoptions(raw.adoptions));
 if(ad)for(const c of ad.cases){
  const suggested=same(a.id,c.review.actor.id),used=same(a.id,c.actor.id);
  if(!suggested&&!used)continue;
  const lane=suggested?'adopted':'implemented';
  const counterpart=suggested?other(c.actor):other(c.review.actor);
  const links=[L('Review',c.review.url),L('Acknowledgment',c.ack.url),L('Pinned changed source',c.adoption.source),L('Consumer PR',c.adoption.url),L('Exact-head CI',c.ci.url),...(c.merge?[L('Merge commit',c.merge.url)]:[])];
  add({...base(lane,'adoption:'+c.id,c.adoption.symbol.replaceAll('_',' '),suggested?given:received,status(c)+' consumer · hosted CI '+c.ci.status.replaceAll('_',' ')+' · '+c.description,c.adoption.at,counterpart,links,c.repo),merged:c.state==='merged'});
  scope[lane]='Manually enrolled source-confirmed cases · '+ad.observedAt.slice(0,10)+' UTC; not exhaustive';
  // Add exact pilot review if source snapshot has not recorded it; no duplicate source event.
  const key=(suggested?'sent:':'received:')+c.review.url;
  if(!rows.has(key)){
   const rl=suggested?'submitted':'received';add(base(rl,key,c.repo+' #'+c.from,suggested?given:received,'Review in independent-adoption pilot',c.review.at,counterpart,[L('Exact review',c.review.url)],c.repo));
   scope[rl]=scope[rl]||'Only explicitly enrolled adoption review receipts';
  }
 }
 const re=safeRead(()=>{summarizePilot(raw.reuse);return raw.reuse});
 if(re)for(const g of re.groups)for(const x of g.edges){
  const supplied=same(a.id,x.provider.actor.id),consumed=same(a.id,g.client.actor.id);
  if(!supplied&&!consumed)continue;
  const lane=supplied?'reuseOut':'reuseIn',id=JSON.stringify([prKey(x.provider.repository,x.provider.number),x.declaration,prKey(g.client.repository,g.client.number)]);
  const result=raw.removal?.rows.get(removalKey(g.client,x));
  const links=[L('Definition',x.definition.url),L('Resolved definition',x.resolvedDefinition.url),
   L('Proof invocation',x.use.url),L('Consumer PR',g.client.url),L('Native CI',g.verification.upstreamCI)];
  let detail=status(g.client)+' client #'+g.client.number+' · '+x.clientSite;
  if(result){
   const tested=result.adapted?'Kernel-verified in an adapted example':'Kernel-verified dependency';
   detail+=' · '+(result.verified?tested:'Dependency unconfirmed');
   links.push(L('Donor-removal test','../reuse/#'+removalAnchor(g.client,x)));
  }
  add({...base(lane,'reuse:'+id,x.declaration,supplied?given:received,detail,re.observedAt,
   supplied?other(g.client.actor):other(x.provider.actor),links,g.client.repository),
   client:prKey(g.client.repository,g.client.number),merged:g.client.merged});
  const checked=profileRemovals(raw.removal,a.id,lane);
  scope[lane]=checked?checked.original+' of '+checked.total+' kernel-verified in original modules · '+checked.adapted+' in an adapted example · '+checked.day+' UTC'
   :'Source-inspected declaration uses · '+re.observedAt.slice(0,10)+' UTC';
 }
 for(const p of e?.audits||[]){
  if(!p.prURL||!p.receiptUrl||!Number.isSafeInteger(p.namedAuditCount))continue;
  const audited=raw.activity?.proofSamples?.records?.find(x=>x.proofPr===p.proofPr&&x.receiptUrl===p.receiptUrl&&x.namedAuditCount===p.namedAuditCount&&Array.isArray(x.names)&&Array.isArray(x.sourceMatches)&&x.sourceMatches.every(s=>s.matches===true&&typeof s.repo==='string'&&s.repo.toLowerCase()===p.proofPr.split('#')[0]&&/^[\w./-]+\.lean$/.test(s.path)&&!s.path.split('/').includes('..')&&/^[a-f0-9]{40}$/.test(x.proofCommit)&&s.blobs?.some(b=>b.ref===x.proofCommit&&/^[a-f0-9]{40}$/.test(b.blob))));
  const modules=audited?.sourceMatches.map(s=>L(s.path,'https://github.com/'+s.repo+'/blob/'+audited.proofCommit+'/'+s.path))||[];
  add({...base('audits','audit:'+p.proofPr,p.proofPr,own,p.namedAuditCount+' named checks · '+(p.sourceTheorems===null?'Source theorem count unknown':p.sourceTheorems+' source theorem headers')+' · not attribution of individual declarations',p.observedAt,null,[L('PR',p.prURL),L('Audit receipt',p.receiptUrl),...(audited?[L('Audit run',audited.auditRun),...modules]:[])],p.proofPr.split('#')[0]),names:audited?.names||[],namesScope:audited?.namesScope||'Names unavailable in matched source sample'});scope.audits='Matched merged-file proof audit receipts; checks can include definitions/tests';
 }
 const i=raw.integrations;
 if(i?.schema===1&&i.owner===subject&&Array.isArray(i.records))for(const r of i.records){
  const manual=r.method==='manual-commit',landed=manual?r.landed:r.merge,at=manual?r.ack?.at:r.mergedAt;
  if(r.method!==undefined&&!manual||manual&&(!Number.isSafeInteger(r.ack?.id)||r.ack.id<=0||!r.ack.replay))continue;
  if(r.status!=='verified'||r.author?.id!==subject||!account(r.author)||!account(r.integrator)||same(r.author.id,r.integrator.id)||!/^\w[\w.-]*\/\w[\w.-]*$/.test(r.repo)||!Number.isSafeInteger(r.number)||!/^\d{4}-\d\d-\d\dT/.test(at)||!(/^[a-f0-9]{40}$/).test(landed)||!Array.isArray(r.modules))continue;
  const author=same(a.id,r.author.id),steward=same(a.id,r.integrator.id);if(!author&&!steward)continue;
  const valid=r.modules.every(m=>/^[a-f0-9]{40}$/.test(m.commit)&&/^[\w./-]+\.lean$/.test(m.path)&&!m.path.split('/').includes('..')&&Array.isArray(m.declarations));if(!valid)continue;
  const names=r.modules.flatMap(m=>m.declarations.map(x=>x[0]));
  const links=[L(manual?'Closed unmerged source PR':'Merged consumer PR','https://github.com/'+r.repo+'/pull/'+r.number),L(manual?'Exact landed commit':'Exact merge','https://github.com/'+r.repo+'/commit/'+landed),...(manual?[L('Maintainer-reported replay','https://github.com/'+r.repo+'/pull/'+r.number+'#issuecomment-'+r.ack.id)]:[]),...r.modules.map(m=>L(m.path,'https://github.com/'+r.repo+'/blob/'+landed+'/'+m.path))];
  add({...base('integrations','integration:'+prKey(r.repo,r.number),r.repo+' #'+r.number,author?given:received,'Verified source integration · '+names.length+' named headers · '+(manual?'Closed unmerged PR; source landed manually · maintainer-reported replay, not independent CI':'source author and integrating PR author remain distinct')+' · last verified '+r.lastVerified,at,author?other(r.integrator):other(r.author),links,r.repo),names,namesScope:'Matched declaration headers, not individual authorship claims'});scope.integrations='Explicitly enrolled verified integration receipt; no automatic discovery';
 }
 for(const r of e?.roles||[]){
  if(!r.source||!r.repository)continue;
  add(base('roles','role:'+r.repository+':'+r.value,r.repository,observed,r.label+' · observed listing, not current permissions',r.at,null,[L('Role evidence',r.source)],r.repository));scope.roles='Dated project role observations, not permissions';
 }
 const data=[...rows.values()].sort((x,y)=>(y.at||'').localeCompare(x.at||'')||x.key.localeCompare(y.key));
 const counts={},counterparts=new Map();
 for(const k of Object.keys(lanes))counts[k]=scope[k]===null?null:data.filter(x=>x.lane===k).length;
 for(const r of data)if(r.other&&!same(r.other.id,a.id)){
  const p=counterparts.get(r.other.id)||{...r.other,counts:{}};p.counts[r.lane]=(p.counts[r.lane]||0)+1;counterparts.set(r.other.id,p);
 }
 return {rows:data,counts,scope,counterparts:[...counterparts.values()],allocatedShare:data.filter(r=>r.lane==='allocated').reduce((n,r)=>n+r.share,0),adoptionLanded:data.filter(r=>r.lane==='adopted'&&r.merged).length};
}
export function filterEvidence(data,{lane='',direction='',counterpart='',query=''}={}){
 const q=query.trim().toLowerCase();
 return data.rows.filter(r=>(!lane||r.lane===lane)&&(!direction||r.direction===direction)&&(!counterpart||r.other?.id===counterpart)&&(!q||[r.title,r.detail,r.repo,r.other?.login,r.other?.id,...(r.names||[]),...r.links.map(l=>l.url)].some(v=>String(v||'').toLowerCase().includes(q))));
}
