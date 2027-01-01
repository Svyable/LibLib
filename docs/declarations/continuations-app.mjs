// SPDX-License-Identifier: 0BSD
import {validateContinuations,selectContinuations,continuationLabels,continuationPRURL,continuationCIURL,continuationFileURL,summarizeEstate,classifyEstateCI,estateReceiptFor} from './continuations-model.mjs';
const $=id=>document.getElementById(id),el=(tag,text)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;return x};
const link=(name,url)=>{const x=el('a',name);x.href=url;return x};
const card=(title)=>{const x=el('article');x.className='gateway-card';x.append(el('h3',title));return x};
const links=(...items)=>{const x=el('div');x.className='gateway-links';x.append(...items);return x};
const labelCI=c=>({'no-check-returned':'No check returned','unknown':'Unknown','action-required':'Action required','other':'Other recorded state','success':'Success observed','failure':'Failure observed','pending':'Pending observed'})[c];
const pr=r=>link(r.repo+'#'+r.number,continuationPRURL(r));
const source=(r,f)=>'https://github.com/'+r.sourceRepo+'/blob/'+r.head+'/'+f.path.split('/').map(encodeURIComponent).join('/');
function showPair(p){
 const x=card(p.title);x.append(el('p',continuationLabels[p.relation]),el('p','Observed '+p.observedAt+' · '+p.scopeNote));
 for(const side of ['from','to']){
  const r=p[side],line=el('p');line.append(el('strong',side==='from'?'Earlier PR: ':'Continuation: '),pr(r),document.createTextNode(' · '+(r.draft?'Draft':'Open non-draft')+' · '+(r.mergeable?'Reported mergeable':'Reported not mergeable')+' · historical CI '+r.ci.conclusion+' · '),link('CI receipt',continuationCIURL(r)));x.append(line,el('p','Head '+r.head+' · base '+r.baseBranch+' @ '+r.baseHead));
  for(const z of r.reviews)x.append(el('p','Review '+z.actor+' · '+z.state+' · '+z.submittedAt+' · '+z.scope));
 }
 const ds=el('details'),sum=el('summary','Selected source file pins ('+p.files.length+')');ds.append(sum);
 for(const f of p.files){const row=el('p',f.path);ds.append(row);for(const side of ['from','to']){const u=continuationFileURL(p,f,side);ds.append(u?links(link(side+' blob '+f[side+'Blob'],u)):el('p',side+': No source blob recorded'));}}x.append(ds);return x;
}
function showCohort(g){
 const x=card(g.repo);x.append(el('p',g.sampledOpen+' selected open PRs · '+g.population+' population'),el('p',g.draft+' drafts / '+g.nonDraft+' open non-drafts'),el('p',g.reportedNotMergeable+' reported not mergeable · '+g.mergeabilityUnknown+' unknown mergeability'),el('p',g.leanPathObserved+' with Lean paths observed · '+g.fileCoverageUnknown+' incomplete or unknown file listings'),el('p',g.exactSampledParent+' exact sampled parent matches'));
 const ul=el('ul');for(const [k,n] of Object.entries(g.checks))ul.append(el('li',labelCI(k)+': '+n));x.append(ul,el('p',g.receiptMatched+' sampled PRs match '+g.distinctProofSourceReceipts+' distinct selected proof-source receipts'));return x;
}
function showEstate(s,r){const x=card(r.repo+'#'+r.number+' · '+r.title),p=estateReceiptFor(s,r);
 x.append(links(pr(r)),el('p','Historical '+r.cohort+' cohort · '+(r.draft?'Draft':'Open non-draft')+' · '+labelCI(classifyEstateCI(r.checks))),el('p',r.mergeableReported===null?'Mergeability unknown':r.mergeableReported?'Reported mergeable':'Reported not mergeable; conflict not established'),el('p','Head '+r.head+' · base '+r.baseBranch+' @ '+r.baseHead),el('p','Files observed '+(r.observedFileCount??'unknown')+' / '+r.changedFiles));
 if(p)x.append(links(link('Matched receipt '+p.id,'#receipt-'+p.id)));else x.append(el('p','No selected proof receipt; verification unknown in this sample.'));
 for(const w of [...(r.checks.pullRequest??[]),...(r.checks.push??[])])x.append(links(link(w.name+' · '+(w.conclusion??w.status),'https://github.com/'+w.repo+'/actions/runs/'+w.id)));
 return x;
}
try{
 const res=await fetch('continuations.json');if(!res.ok)throw Error('Unavailable');const d=validateContinuations(await res.json());
 const s=d.estate,m=summarizeEstate(s);$('status').textContent=d.records.length+' dated source continuation pairs · '+m.selectedSample.sampledOpen+' sampled PRs · '+m.selectedSample.distinctProofSourceReceipts+' distinct matched source receipts · no credit added. Snapshot '+d.observedAt+' to '+d.lastObservedAt+'.';
 const q=$('query');q.value=new URL(location.href).searchParams.get('q')??'';
 function update(){const rows=selectContinuations(d,q.value);$('pair-count').textContent=rows.length+' of '+d.records.length+' dated pairs';$('pair-list').replaceChildren(...rows.map(showPair));if(!rows.length)$('pair-list').append(el('p','No matching pair in this bounded snapshot.'));const u=new URL(location.href);if(q.value)u.searchParams.set('q',q.value);else u.searchParams.delete('q');history.replaceState(null,'',u);}
 q.addEventListener('input',update);update();
 $('window').textContent='Observed '+s.observationWindow.from+' – '+s.observationWindow.to+'. '+m.selectedSample.sampledOpen+' selected records, not a population estimate.';
 $('cohorts').append(...m.groups.map(showCohort));
 const sel=$('cohort');for(const g of m.groups){const o=el('option',g.repo);o.value=g.repo;sel.append(o);}
 const render=()=>{$('estate-list').replaceChildren(...s.records.filter(r=>!sel.value||sel.value===r.repo).map(r=>showEstate(s,r)))};sel.addEventListener('change',render);render();
 for(const p of s.proofReceipts){const x=card(p.id);x.id='receipt-'+p.id;x.append(el('p',p.scope),el('p',p.toolchain+' · '+p.namedAuditCount+' named standard-only audits · warning-fatal · '+(p.fresh?'Fresh transitive replay':'Target-module replay (not fresh transitive)')),links(link('Exact proof job','https://github.com/'+p.runRepo+'/actions/runs/'+p.runId+'/job/'+p.jobId)));for(const f of p.files)x.append(links(link(f.path+' @ '+f.blob,source(p,f))));for(const r of s.records.filter(r=>estateReceiptFor(s,r)?.id===p.id))x.append(links(pr(r)));$('receipt-list').append(x);}
 const i=s.reuseReference;$('reuse').append(el('h3','Existing independent-account invocation evidence'),el('p',i.scope),links(link('Existing evidence registry','https://github.com/'+i.registryRepo+'/blob/'+i.registryRevision+'/'+i.registryPath),link('Client PR #'+i.clientPR,'https://github.com/'+i.clientRepo+'/pull/'+i.clientPR)));
}catch{
 $('status').textContent='PR continuation evidence unavailable. No counts or verification status inferred.';
 for(const id of ['pair-list','pair-count','cohorts','estate-list','receipt-list','reuse','window'])$(id).replaceChildren();
 $('query').disabled=true;$('cohort').disabled=true;
}
