// SPDX-License-Identifier: 0BSD
// Source-pinned editorial family graph. No transitive closure or score.
const need=(ok,m)=>{if(!ok)throw Error(m)};
const sha=x=>typeof x==='string'&&/^[0-9a-f]{40}$/.test(x);
const id=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9-]{0,79}$/.test(x);
const positive=x=>Number.isSafeInteger(x)&&x>0;
const string=x=>typeof x==='string'&&x.length>0&&x.length<=6000;
const repo=x=>typeof x==='string'&&/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(x)&&!x.split('/').some(s=>['.','..'].includes(s));
const path=x=>typeof x==='string'&&x.endsWith('.lean')&&x.length<=400&&!x.split('/').some(s=>!s||['.','..'].includes(s))&&!/[\\\u0000-\u001f?#]/.test(x);
const pin=r=>r&&repo(r.repo)&&sha(r.revision)&&sha(r.blob)&&path(r.path)&&positive(r.line);
const sameFile=(a,b)=>a.repo.toLowerCase()===b.repo.toLowerCase()&&a.revision===b.revision&&a.path===b.path&&a.blob===b.blob;
export const sourceURL=r=>{need(pin(r),'Invalid source pin');return 'https://github.com/'+r.repo+'/blob/'+r.revision+'/'+r.path.split('/').map(encodeURIComponent).join('/')+'#L'+r.line+(r.end&&r.end>r.line?'-L'+r.end:'')};
export const relationLabels={'identical-source':'Identical declaration source','proposed-transfer':'Proposed transfer','source-use':'Source-visible invocation','candidate-correspondence':'Candidate correspondence — not proved','same-name-different-statement':'Same name, different statement'};
export function actorRelation(a,b){
 if(!a.pr||!b.pr)return 'PR author relation unknown';
 return a.pr.actor.id===b.pr.actor.id?'Same observed PR author account':'Distinct observed PR author accounts';
}
export function validateLineage(data){
 need(data?.schema===2&&Number.isFinite(Date.parse(data.observedAt))&&string(data.scope)&&Array.isArray(data.nodes)&&data.nodes.length<=100&&Array.isArray(data.edges)&&data.edges.length<=200&&Array.isArray(data.families)&&data.families.length<=50,'Invalid selected lineage snapshot');
 const nodes=new Map(),pins=new Set(),edgeKeys=new Set(),fams=new Set(),assigned=new Set();
 for(const n of data.nodes){
  need(id(n.id)&&!nodes.has(n.id)&&pin(n)&&positive(n.end)&&n.end>=n.line&&n.end-n.line<=40&&string(n.name)&&string(n.topic)&&string(n.header)&&['public','private'].includes(n.visibility)&&['theorem','lemma'].includes(n.kind)&&['0BSD','Apache-2.0'].includes(n.license),'Invalid declaration receipt');
  need(n.header.startsWith(n.visibility==='private'?'private theorem ':n.kind+' ')&&n.header.includes(n.name.split('.').at(-1)),'Header does not match selected declaration');
  const key=[n.repo.toLowerCase(),n.revision,n.path,n.line,n.name].join('\u0000');
  need(!pins.has(key),'Duplicate source identity');pins.add(key);nodes.set(n.id,n);
  if(n.pr!==null)need(positive(n.pr?.number)&&n.pr.head===n.revision&&['draft','open','merged'].includes(n.pr.state)&&positive(n.pr.actor?.id)&&/^[A-Za-z0-9-]+$/.test(n.pr.actor?.login),'Wrong PR/source pin or actor');
 }
 for(const f of data.families){
  need(id(f.id)&&!fams.has(f.id)&&string(f.title)&&string(f.mechanism)&&string(f.context)&&Array.isArray(f.nodes)&&f.nodes.length>1,'Invalid family');
  fams.add(f.id);for(const uid of f.nodes){need(nodes.has(uid)&&!assigned.has(uid),'Duplicate or missing family member');assigned.add(uid);}
 }
 need(assigned.size===nodes.size,'Source not assigned to any selected family');
 for(const e of data.edges){
  const a=nodes.get(e.from),b=nodes.get(e.to);
  need(a&&b&&a!==b&&Object.hasOwn(relationLabels,e.kind)&&string(e.description),'Unsupported relationship (formal equivalence requires a separate verified witness schema)');
  // Only a separately audited proof call can link two curated families.
  need(data.families.some(f=>f.nodes.includes(a.id)&&f.nodes.includes(b.id))||
   (e.kind==='source-use'&&data.audit?.uses?.some(([u,v])=>u===a.id&&v===b.id)),
   'Unaudited cross-family edge');
  const pair=e.kind==='source-use'?[a.id,b.id]:[a.id,b.id].sort();
  const ek=[e.kind,...pair].join(':');need(!edgeKeys.has(ek),'Duplicate relationship');edgeKeys.add(ek);
  if(e.kind==='source-use'){
   need(pin(e.witness)&&sameFile(e.witness,b)&&e.witness.line>=b.line&&string(e.witness.text)&&e.witness.text.includes(a.name.split('.').at(-1)),'Invocation witness does not match client source or provider name');
   if(e.resolved!==null)need(pin(e.resolved)&&e.resolved.repo.toLowerCase()===b.repo.toLowerCase()&&e.resolved.revision===b.revision&&e.resolved.path===a.path&&e.resolved.blob===a.blob&&e.resolved.line===a.line,'Wrong resolved provider pin or nonidentical file bytes');
  } else {
   need(!e.witness&&!e.resolved,'Candidate/collision must not masquerade as invocation');
   if(e.kind==='identical-source')need(a.name===b.name && string(a.sourceBlock) && a.sourceBlock===b.sourceBlock && a.sourceBlock.startsWith(a.header+'\n') && a.header===b.header && a.sourceBlock.split('\n').length===6,'Source blocks do not match');
   if(e.kind==='same-name-different-statement')need(a.name===b.name&&a.header!==b.header,'Same-name different-statement evidence required');
  }
 }
 const audit=data.audit, iff=nodes.get(audit?.iff);
 need(audit?.repo==='Svyable/lightcone'&&sha(audit.head)&&positive(audit.run)&&sha(audit.auditBlob)&&sha(audit.mathlib)&&
      iff?.repo===audit.repo&&iff.revision===audit.head&&iff.name==='ReportRecovery.decoder_iff_downside'&&
      iff.header.includes('↔')&&string(audit.left)&&string(audit.right),'Missing or stale equivalence witness');
 const sensor=nodes.get(audit.sensor?.iff);
 need(sensor?.repo===audit.repo&&sensor.revision===audit.head&&sensor.name==='ReportRecovery.Sensor.feasible_iff'&&
      sensor.header.includes('↔')&&string(audit.sensor.left)&&string(audit.sensor.right)&&string(audit.sensor.scope)&&string(audit.scope),'Missing sensor equivalence witness');
 need(Array.isArray(audit.uses)&&audit.uses.length===17&&new Set(audit.uses.map(x=>JSON.stringify(x))).size===17,'Wrong compiled check count');
 for(const [a,b] of audit.uses) {
   const c=nodes.get(b);
   need(c?.revision===audit.head&&c.repo===audit.repo&&data.edges.some(e=>e.from===a&&e.to===b&&e.kind==='source-use'),
        'Compiled use must match pinned invocation');
 }
 // Two distinct PR accounts cannot certify adoption.
 need(!('adoptions' in data)&&data.edges.every(e=>!('adoption' in e)&&!('credit' in e)),'Unsupported adoption or credit');
 return data;
}

// Bind the reviewed source, audit, donor and run records together.
// A changed snapshot needs another review before repinning.
export async function reviewedSnapshot(raw){
 const sum=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));
 const hex=Array.from(new Uint8Array(sum),x=>x.toString(16).padStart(2,'0')).join('');
 need(hex==='faf89ad3613a865a075fa2a25d43a7ac632c3d6a09d1cf0d54a3c636047b9f52','Snapshot differs from reviewed evidence');
 return validateLineage(JSON.parse(raw));
}
export const filters={
 'source-use':'Source invocation',compiled:'Compiled proof use',iff:'Replayed equivalence',
 'identical-source':'Identical source','same-name-different-statement':'Name collision',
 'proposed-transfer':'Proposed transfer','candidate-correspondence':'Candidate correspondence',
 independent:'Independent adoption'
};
export function selectFamilies(data,{family='',q='',evidence=''}={}){
 validateLineage(data);
 const query=q.trim().toLowerCase().slice(0,200);
 const byId=new Map(data.nodes.map(n=>[n.id,n]));
 const checked=new Set(data.audit.uses.map(([a,b])=>a+':'+b));
 const out=[];
 for(const f of data.families){
   if(family&&f.id!==family)continue;
   const proof=f.nodes.includes(data.audit.iff)?data.audit:
     f.nodes.includes(data.audit.sensor.iff)?{...data.audit,...data.audit.sensor}:null;
   let edges=data.edges.filter(e=>f.nodes.includes(e.to)).map(e=>({
     ...e,compiled:checked.has(e.from+':'+e.to)
   }));
   if(evidence){
     edges=edges.filter(e=>evidence==='compiled'?e.compiled:evidence==='iff'?proof&&e.to===proof.iff:e.kind===evidence);
     if(!edges.length)continue;
   }
   const visible=new Set(edges.flatMap(e=>[e.from,e.to]));
   const nodes=f.nodes.filter(i=>!evidence||visible.has(i)).map(i=>byId.get(i));
   // A shared provider has one source card. Other families link back to it.
   const imports=[...new Set(edges.map(e=>e.from).filter(id=>!f.nodes.includes(id)))].map(id=>byId.get(id));
   const haystack=[f.title,f.mechanism,f.context,proof?.left,proof?.right,
     ...[...nodes,...imports].flatMap(n=>[n.name,n.topic,n.header,n.path,n.repo,n.revision,n.blob,n.fileCredit,
       n.pr?'#'+n.pr.number:'',n.pr?.actor.login]),
     ...edges.flatMap(e=>[e.description,e.witness?.text])].join(' ').toLowerCase().replace(/\s+/g,' ');
   if(query&&!haystack.includes(query.replace(/\s+/g,' ')))continue;
   out.push({...f,nodes,imports,edges,proof:proof&&nodes.some(n=>n.id===proof.iff)?proof:null});
 }
 return out;
}
