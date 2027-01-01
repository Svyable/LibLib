// SPDX-License-Identifier: 0BSD
// PR-level lineage extension: does not import or feed any activity/credit rollup.
const need=(ok,m)=>{if(!ok)throw Error(m)};
const sha=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
const repo=x=>typeof x==='string'&&/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(x)&&!x.split('/').some(s=>s==='.'||s==='..');
const path=x=>typeof x==='string'&&x.endsWith('.lean')&&x.includes('/')&&x.length<=400&&!x.split('/').some(s=>!s||s==='.'||s==='..')&&!/[\\\u0000-\u001f?#]/.test(x);
const positive=x=>Number.isSafeInteger(x)&&x>0;
const str=x=>typeof x==='string'&&x.length>0&&x.length<=6000;
const date=x=>typeof x==='string'&&Number.isFinite(Date.parse(x));
const prKey=e=>e.repo.toLowerCase()+'#'+e.number;
const endpoint=(e,t)=>{
 need(e&&repo(e.repo)&&repo(e.headRepo)&&positive(e.number)&&sha(e.head)&&sha(e.baseHead)&&str(e.baseBranch),'Invalid PR pin');
 need(e.state==='open'&&typeof e.draft==='boolean'&&typeof e.mergeable==='boolean','Invalid open-PR pilot disposition');
 need(positive(e.actor?.id)&&str(e.actor?.login),'Missing observed PR author');
 need(positive(e.ci?.runId)&&e.ci.event==='pull_request'&&e.ci.status==='completed'&&['success','failure','action_required','cancelled','neutral','skipped','timed_out'].includes(e.ci.conclusion),'Unsupported exact-head historical CI observation');
 need(Array.isArray(e.reviews),'Missing review snapshot');
 for(const r of e.reviews)need(str(r.actor)&&['APPROVED','CHANGES_REQUESTED','COMMENTED','DISMISSED','PENDING'].includes(r.state)&&date(r.submittedAt)&&Date.parse(r.submittedAt)<=t&&str(r.scope),'Invalid review observation');
};
export const continuationLabels={'same-head':'Same head (potentially different base)','identical-selected-files':'Identical selected substantive files','identical-production-expanded-tests':'Identical production, added upstream regression','modified-successor':'Modified successor (not byte-identical)'};
export function validateContinuations(d){
 need(d?.schema===1&&date(d.observedAt)&&str(d.scope)&&d.countingPolicy==='non-scoring-provenance'&&Array.isArray(d.records)&&d.records.length<=100,'Invalid non-scoring continuation registry');
 const ids=new Set(),prs=new Set();
 for(const r of d.records){
  need(str(r.id)&&!ids.has(r.id)&&str(r.title)&&str(r.scopeNote)&&Object.hasOwn(continuationLabels,r.relation),'Invalid or duplicate continuation');
  ids.add(r.id);const at=r.observedAt??d.observedAt;
  need(date(at)&&Date.parse(at)>=Date.parse(d.observedAt)&&Date.parse(at)<=Date.parse(d.lastObservedAt??d.observedAt),'Invalid continuation observation time');
  endpoint(r.from,Date.parse(at));endpoint(r.to,Date.parse(at));
  const a=prKey(r.from),b=prKey(r.to);
  need(a!==b&&!prs.has(a)&&!prs.has(b)&&r.from.repo.toLowerCase()!==r.to.repo.toLowerCase(),'Duplicate or same-PR continuation');
  prs.add(a);prs.add(b);
  need(r.from.actor.id===r.to.actor.id&&r.from.headRepo.toLowerCase()===r.to.headRepo.toLowerCase(),'Pilot requires same observed author account and fork source repository');
  need(Array.isArray(r.files)&&r.files.length>0&&r.files.length<=50,'Missing selected file evidence');
  const paths=new Set();
  for(const f of r.files){
   need(path(f.path)&&!paths.has(f.path)&&(sha(f.fromBlob)||f.fromBlob===null)&&sha(f.toBlob),'Invalid or duplicate selected file pin');
   paths.add(f.path);
  }
  const sameHead=r.from.head===r.to.head,allExact=r.files.every(f=>f.fromBlob===f.toBlob),different=r.files.some(f=>f.fromBlob!==null&&f.fromBlob!==f.toBlob),added=r.files.some(f=>f.fromBlob===null);
  need(sameHead===(r.relation==='same-head'),'Incorrect same-head classification');
  if(r.relation==='same-head'||r.relation==='identical-selected-files')need(allExact,'Identical classification requires matching selected blobs');
  else if(r.relation==='identical-production-expanded-tests')need(added&&!different&&r.files.some(f=>f.path.startsWith('MathEconLibExamples/')&&f.fromBlob===f.toBlob)&&r.files.every(f=>f.fromBlob!==null||f.path.startsWith('MathEconLibTest/')),'Expanded-test classification needs exact production and added regression');
  else need(different,'Modified successor requires a changed shared file');
 }
 if(d.estate!==undefined)validateEstate(d.estate);
 return d;
}
export function selectContinuations(d,q=''){
 validateContinuations(d);const t=q.trim().toLowerCase().slice(0,200);
 return d.records.filter(r=>!t||[r.id,r.title,r.relation,r.scopeNote,...[r.from,r.to].flatMap(x=>[x.repo,'#'+x.number,String(x.number),x.head,x.actor.login]),...r.files.map(f=>f.path)].some(v=>v.toLowerCase().includes(t)));
}
export function continuationPRURL(e){need(repo(e?.repo)&&positive(e.number),'Invalid PR link');return 'https://github.com/'+e.repo+'/pull/'+e.number;}
export function continuationCIURL(e){need(repo(e?.repo)&&positive(e.ci?.runId),'Invalid workflow link');return 'https://github.com/'+e.repo+'/actions/runs/'+e.ci.runId;}
export function continuationFileURL(r,f,side){
 need(side==='from'||side==='to','Invalid file endpoint');
 const e=r[side],b=f[side+'Blob'];
 need(repo(e?.headRepo)&&sha(e.head)&&path(f.path)&&(sha(b)||b===null),'Invalid file link');
 return b===null?null:'https://github.com/'+e.headRepo+'/blob/'+e.head+'/'+f.path.split('/').map(encodeURIComponent).join('/');
}

const nonnegative=x=>Number.isSafeInteger(x)&&x>=0;
const observedCategory=['success','failure','pending','action-required','other','no-check-returned','unknown'];
const key=(r,n)=>r.toLowerCase()+'#'+n;
// These are observations of returned exact-head workflow/context results, not proof states.
export function classifyEstateCI(checks){
 if(!checks||[checks.pullRequest,checks.push,checks.statusContexts].some(x=>x===null||!Array.isArray(x)))return 'unknown';
 const runs=[...checks.pullRequest,...checks.push],c=checks.statusContexts;
 if(!runs.length&&!c.length)return 'no-check-returned';
 if(runs.some(x=>['failure','timed_out'].includes(x.conclusion))||c.some(x=>['failure','error'].includes(x.state)))return 'failure';
 if(runs.some(x=>x.status!=='completed')||c.some(x=>x.state==='pending'))return 'pending';
 if(runs.some(x=>x.conclusion==='action_required'))return 'action-required';
 if(runs.every(x=>x.conclusion==='success')&&c.every(x=>x.state==='success'))return 'success';
 return 'other';
}
export function validateEstate(s){
 need(s?.schema===1&&date(s.observationWindow?.from)&&date(s.observationWindow?.to)&&Date.parse(s.observationWindow.from)<=Date.parse(s.observationWindow.to)&&str(s.scope)&&Array.isArray(s.samples)&&Array.isArray(s.records)&&s.records.length<=200&&Array.isArray(s.proofReceipts),'Invalid bounded estate snapshot');
 const samples=new Map(),wanted=new Set(),seen=new Set(),receiptIds=new Set(),receiptSource=new Set();
 for(const c of s.samples){
  need(repo(c.repo)&&!samples.has(c.repo.toLowerCase())&&str(c.defaultBranch)&&str(c.query)&&c.total==='unknown'&&str(c.coverage)&&positive(c.searchLimit)&&nonnegative(c.oldestSearchReturned)&&(c.newestSearchReturned===null||nonnegative(c.newestSearchReturned))&&Array.isArray(c.oldestSelected)&&Array.isArray(c.newestSelected),'Invalid sample denominator');
  need(c.oldestSelected.length<=c.oldestSearchReturned&&(c.newestSelected.length===0||c.newestSearchReturned!==null&&c.newestSelected.length<=c.newestSearchReturned),'Sample exceeds observed result count');
  need(c.oldestSelected.every(positive)&&c.newestSelected.every(positive)&&new Set(c.oldestSelected).size===c.oldestSelected.length&&new Set(c.newestSelected).size===c.newestSelected.length,'Duplicate or invalid cohort ID');
  samples.set(c.repo.toLowerCase(),c);
  for(const n of [...c.oldestSelected,...c.newestSelected])wanted.add(key(c.repo,n));
 }
 for(const r of s.records){
  need(repo(r.repo)&&positive(r.number)&&repo(r.headRepo)&&sha(r.head)&&sha(r.baseHead)&&str(r.headBranch)&&str(r.baseBranch)&&positive(r.actor?.id)&&str(r.actor?.login)&&str(r.title)&&date(r.createdAt)&&date(r.updatedAt)&&r.state==='open'&&typeof r.draft==='boolean'&&(r.mergeableReported===null||typeof r.mergeableReported==='boolean')&&r.conflictDiagnosis==='not-established','Invalid exact PR observation');
  const k=key(r.repo,r.number),c=samples.get(r.repo.toLowerCase());need(c&&wanted.has(k)&&!seen.has(k),'Duplicate or unsampled PR observation');seen.add(k);
  const expected=c.oldestSelected.includes(r.number)&&c.newestSelected.includes(r.number)?'both':c.oldestSelected.includes(r.number)?'oldest':'newest';need(r.cohort===expected,'Wrong cohort');
  need(nonnegative(r.changedFiles)&&(r.observedFileCount===null||nonnegative(r.observedFileCount)&&r.observedFileCount<=r.changedFiles),'Invalid changed-file coverage');
  need((r.leanPaths===null&&r.observedFileCount===null)||(Array.isArray(r.leanPaths)&&r.observedFileCount!==null&&r.leanPaths.length<=r.observedFileCount&&new Set(r.leanPaths).size===r.leanPaths.length&&r.leanPaths.every(p=>path(p)||typeof p==='string'&&/^[A-Za-z0-9_.-]+\.lean$/.test(p))),'Invalid selected Lean file list');
  need(r.checks,'Missing CI observation');
  for(const [field,event] of [['pullRequest','pull_request'],['push','push']]){
   const w=r.checks[field];need(w===null||Array.isArray(w),'Malformed workflow observation');
   for(const z of w??[])need(repo(z.repo)&&positive(z.id)&&str(z.name)&&z.event===event&&str(z.status)&&(z.conclusion===null||str(z.conclusion)),'Invalid workflow observation');
  }
  need(r.checks.statusContexts===null||Array.isArray(r.checks.statusContexts)&&r.checks.statusContexts.every(z=>str(z.state)&&str(z.context)),'Malformed status-context observation');
 }
 need(seen.size===wanted.size,'Missing sampled PR');
 for(const p of s.proofReceipts){
  need(str(p.id)&&!receiptIds.has(p.id)&&repo(p.sourceRepo)&&sha(p.head)&&Array.isArray(p.files)&&p.files.length>0&&p.files.every(f=>path(f.path)&&sha(f.blob))&&sha(p.toolchainBlob)&&sha(p.manifestBlob)&&str(p.toolchain)&&repo(p.runRepo)&&positive(p.runId)&&positive(p.jobId)&&p.observedConclusion==='success'&&p.verification==='kernel-verified'&&p.warningFatal===true&&p.standardOnly===true&&positive(p.namedAuditCount)&&['target-module','fresh-transitive'].includes(p.replayScope)&&p.fresh===(p.replayScope==='fresh-transitive')&&str(p.scope),'Invalid proof receipt or replay-scope claim');
  receiptIds.add(p.id);const identity=p.sourceRepo.toLowerCase()+'@'+p.head;need(!receiptSource.has(identity),'Duplicate receipt source head');receiptSource.add(identity);
  need(s.records.some(r=>r.headRepo.toLowerCase()===p.sourceRepo.toLowerCase()&&r.head===p.head&&Array.isArray(r.leanPaths)&&p.files.some(f=>r.leanPaths.includes(f.path))),'Receipt does not match sampled source head and file');
 }
 const i=s.reuseReference;
 need(i&&repo(i.registryRepo)&&sha(i.registryRevision)&&i.registryPath==='docs/reuse/pilot.json'&&sha(i.registryBlob)&&repo(i.clientRepo)&&positive(i.clientPR)&&sha(i.clientHead)&&positive(i.clientActor)&&positive(i.providerActor)&&i.clientActor!==i.providerActor&&Array.isArray(i.providerPRs)&&i.providerPRs.every(positive)&&positive(i.invocations)&&i.relation==='source invocation'&&repo(i.freshReplay?.repo)&&positive(i.freshReplay?.runId)&&positive(i.freshReplay?.jobId)&&i.freshReplay?.conclusion==='success'&&str(i.scope),'Invalid reference to existing distinct-actor invocation evidence');
 return s;
}
export function estateReceiptFor(s,r){
 return s.proofReceipts.find(p=>p.sourceRepo.toLowerCase()===r.headRepo.toLowerCase()&&p.head===r.head&&Array.isArray(r.leanPaths)&&p.files.some(f=>r.leanPaths.includes(f.path)))??null;
}
export function summarizeEstate(s){
 validateEstate(s);const rows=s.records;
 function group(r,c){
  const checks=Object.fromEntries(observedCategory.map(x=>[x,0]));
  const receipts=new Set();let receiptMatched=0,leanObserved=0,fileCoverageUnknown=0,stackedObserved=0;
  for(const x of r){checks[classifyEstateCI(x.checks)]++;if(x.leanPaths&&x.leanPaths.length)leanObserved++;if(x.observedFileCount===null||x.observedFileCount<x.changedFiles)fileCoverageUnknown++;
   const proof=estateReceiptFor(s,x);if(proof){receiptMatched++;receipts.add(proof.id);}
   if(rows.some(y=>y.repo===x.repo&&y.headBranch===x.baseBranch&&y.head===x.baseHead&&y.number!==x.number))stackedObserved++;
  }
  return {sampledOpen:r.length,draft:r.filter(x=>x.draft).length,nonDraft:r.filter(x=>!x.draft).length,nonDefaultBase:c?r.filter(x=>x.baseBranch!==c.defaultBranch).length:null,exactSampledParent:stackedObserved,reportedMergeable:r.filter(x=>x.mergeableReported===true).length,reportedNotMergeable:r.filter(x=>x.mergeableReported===false).length,mergeabilityUnknown:r.filter(x=>x.mergeableReported===null).length,conflictDiagnosis:"not-established",leanPathObserved:leanObserved,fileCoverageUnknown,checks,receiptMatched,distinctProofSourceReceipts:receipts.size};
 }
 return {groups:s.samples.map(c=>({repo:c.repo,population:c.total,...group(rows.filter(r=>r.repo===c.repo),c)})),selectedSample:group(rows,null)};
}
