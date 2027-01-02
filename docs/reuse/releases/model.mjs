// SPDX-License-Identifier: 0BSD
// Observations are not release certification or reuse/score evidence.
const sha=s=>typeof s==='string'&&/^[0-9a-f]{40}$/.test(s)
const positive=n=>Number.isSafeInteger(n)&&n>0
const nonempty=s=>typeof s==='string'&&s.trim().length>0
const repo=s=>typeof s==='string'&&/^[\w.-]+\/[\w.-]+$/.test(s)
const path=s=>nonempty(s)&&!s.startsWith('/')&&!s.includes('\\')&&!s.split('/').some(x=>['','.','..'].includes(x))
const ok=(v,msg)=>{if(!v)throw Error(msg)}
const date=s=>nonempty(s)&&Number.isFinite(Date.parse(s))
const time=(s,at)=>date(s)&&Date.parse(s)<=Date.parse(at)
export const sourceLink=(repo,head,path)=>'https://github.com/'+repo+'/blob/'+head+'/'+path.split('/').map(encodeURIComponent).join('/')
export const jobLink=(repo,run,job)=>'https://github.com/'+repo+'/actions/runs/'+run+'/job/'+job
export function validateEvidence(d){
 ok(d?.schemaVersion===1&&d.kind==='observed-proof-runtime-gates'&&date(d.observedAt)&&nonempty(d.scope),'Invalid observation snapshot')
 const m=d.method
 ok(m&&repo(m.repo)&&sha(m.head)&&sha(m.blob)&&path(m.path)&&positive(m.run)&&positive(m.job)&&nonempty(m.scope),'Invalid method provenance')
 ok(Array.isArray(d.records)&&d.records.length,'Missing records')
 const ids=new Set()
 for(const r of d.records){
  ok(/^[a-z0-9-]+$/.test(r.id)&&!ids.has(r.id)&&repo(r.repo)&&sha(r.head)&&[r.title,r.claim,r.limits,r.mutation,r.ordering].every(nonempty),'Invalid record')
  ids.add(r.id)
  ok(r.completeRelease===false&&r.adoption==='not-claimed'&&r.browser==='not-observed'&&r.productionBytes==='not-observed','Observation cannot assert release completion or adoption')
  const parts=r.repo.split('/')
  ok(r.site.startsWith('https://'+parts[0].toLowerCase()+'.github.io/'+parts[1]+'/'),'Unexpected product URL')
  ok(r.oracle&&['core-executable-reference','core-audited-controls'].includes(r.oracle.mode),'Invalid oracle')
  if(r.oracle.mode==='core-executable-reference')ok(r.oracle.namedAudits===0&&r.oracle.fresh===false&&!r.oracle.names,'Executable reference cannot claim a proof audit')
  else ok(positive(r.oracle.namedAudits)&&r.oracle.fresh===true&&Array.isArray(r.oracle.names)&&r.oracle.names.length===r.oracle.namedAudits&&new Set(r.oracle.names).size===r.oracle.namedAudits&&r.oracle.names.every(nonempty),'Missing exact named core audits')
  ok(Array.isArray(r.checks)&&r.checks.length&&r.checks.every(c=>nonempty(c.label)&&positive(c.count)),'Missing finite comparisons')
  ok(Array.isArray(r.files)&&r.files.length&&new Set(r.files.map(f=>f.path)).size===r.files.length&&r.files.every(f=>path(f.path)&&sha(f.blob)&&nonempty(f.role)),'Missing or duplicate source pins')
  ok(Array.isArray(r.proofs)&&r.proofs.every(p=>sha(p.head)&&positive(p.run)&&positive(p.job)&&Array.isArray(p.names)&&p.names.length&&p.names.every(nonempty)&&nonempty(p.scope)),'Invalid historical proof receipt')
  ok(Array.isArray(r.receipts)&&new Set(r.receipts.map(g=>g.stage)).size===r.receipts.length&&r.receipts.every(g=>['oracle-and-runtime','pages-deployment','registry-metadata'].includes(g.stage)&&positive(g.run)&&positive(g.job)&&time(g.at,d.observedAt)),'Invalid observed receipt')
  const oracle=r.receipts.find(g=>g.stage==='oracle-and-runtime'), deploy=r.receipts.find(g=>g.stage==='pages-deployment')
  ok(oracle&&deploy,'Missing evidence of oracle or deployment')
  if(oracle.run===deploy.run)ok(Date.parse(oracle.at)<Date.parse(deploy.at),'Invalid release order')
 }
 return d
}
