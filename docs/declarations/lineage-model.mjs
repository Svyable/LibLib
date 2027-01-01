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
export const relationLabels={'source-use':'Source-visible invocation','candidate-correspondence':'Candidate correspondence — not proved','same-name-different-statement':'Same name, different statement'};
export function actorRelation(a,b){
 if(!a.pr||!b.pr)return 'PR author relation unknown';
 return a.pr.actor.id===b.pr.actor.id?'Same observed PR author account':'Distinct observed PR author accounts';
}
export function validateLineage(data){
 need(data?.schema===1&&Number.isFinite(Date.parse(data.observedAt))&&string(data.scope)&&Array.isArray(data.nodes)&&data.nodes.length<=100&&Array.isArray(data.edges)&&data.edges.length<=200&&Array.isArray(data.families)&&data.families.length<=50,'Invalid selected lineage snapshot');
 const nodes=new Map(),pins=new Set(),edgeKeys=new Set(),fams=new Set(),assigned=new Set();
 for(const n of data.nodes){
  need(id(n.id)&&!nodes.has(n.id)&&pin(n)&&positive(n.end)&&n.end>=n.line&&n.end-n.line<=40&&string(n.name)&&string(n.topic)&&string(n.header)&&['public','private'].includes(n.visibility)&&n.kind==='theorem'&&['0BSD','Apache-2.0'].includes(n.license),'Invalid declaration receipt');
  need(n.header.startsWith(n.visibility==='private'?'private theorem ':'theorem ')&&n.header.includes(n.name.split('.').at(-1)),'Header does not match selected declaration');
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
  need(data.families.some(f=>f.nodes.includes(a.id)&&f.nodes.includes(b.id)),'Cross-family edge not supported');
  const pair=e.kind==='source-use'?[a.id,b.id]:[a.id,b.id].sort();
  const ek=[e.kind,...pair].join(':');need(!edgeKeys.has(ek),'Duplicate relationship');edgeKeys.add(ek);
  if(e.kind==='source-use'){
   need(pin(e.witness)&&sameFile(e.witness,b)&&e.witness.line>=b.line&&string(e.witness.text)&&e.witness.text.includes(a.name.split('.').at(-1)),'Invocation witness does not match client source or provider name');
   if(e.resolved!==null)need(pin(e.resolved)&&e.resolved.repo.toLowerCase()===b.repo.toLowerCase()&&e.resolved.revision===b.revision&&e.resolved.path===a.path&&e.resolved.blob===a.blob&&e.resolved.line===a.line,'Wrong resolved provider pin or nonidentical file bytes');
  } else {
   need(!e.witness&&!e.resolved,'Candidate/collision must not masquerade as invocation');
   if(e.kind==='same-name-different-statement')need(a.name===b.name&&a.header!==b.header,'Same-name different-statement evidence required');
  }
 }
 return data;
}
export function selectFamilies(data,{family='',q=''}={}){
 validateLineage(data);const query=q.trim().toLowerCase().slice(0,200);
 const byId=new Map(data.nodes.map(n=>[n.id,n]));
 return data.families.filter(f=>(!family||f.id===family)&&(!query||[f.title,f.mechanism,f.context,...f.nodes.flatMap(i=>{const n=byId.get(i);return [n.name,n.topic,n.repo,n.pr?'#'+n.pr.number:'',n.pr?.actor.login??'']})].some(t=>t.toLowerCase().includes(query)))).map(f=>({...f,nodes:f.nodes.map(i=>byId.get(i)),edges:data.edges.filter(e=>f.nodes.includes(e.from)&&f.nodes.includes(e.to))}));
}
