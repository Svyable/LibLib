// SPDX-License-Identifier: 0BSD
// Presentation of existing validated source observations, not a new receipt schema.
import {removalKey,removalAnchor} from './removal.mjs';
import {summarizePilot} from './model.mjs';
const esc=x=>String(x).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const safe=u=>typeof u==='string'&&/^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/(?:pull\/[1-9][0-9]*|actions\/runs\/[1-9][0-9]*(?:\/job\/[1-9][0-9]*)?|blob\/[a-f0-9]{40}\/[A-Za-z0-9_.\/-]+#L[1-9][0-9]*)$/.test(u);
const link=(u,t)=>safe(u)?'<a href="'+esc(u)+'">'+esc(t)+'</a>':esc(t);
const prKey=p=>p.repository.toLowerCase()+'#'+p.number;
export function lifecycleObservations(data){
 const counts=summarizePilot(data),edges=new Map(),clients=new Map();
 for(const g of data.groups){
  const ck=prKey(g.client);
  // A client may occur twice. The existing validator certifies source identities.
  // For display, conflicting CI metadata is never silently combined.
  const prior=clients.get(ck);
  if(prior&&JSON.stringify(prior.verification)!==JSON.stringify(g.verification))throw Error('Conflicting client verification observations');
  clients.set(ck,g);
  for(const e of g.edges){
   const key=JSON.stringify([prKey(e.provider),e.declaration,ck]);
   edges.set(key,{key,g,e});
  }
 }
 return {counts,rows:[...edges.values()],ciClients:[...clients.values()].filter(g=>g.verification.conclusion==='success').length,
   separateReplays:[...clients.values()].filter(g=>safe(g.verification.independentReplay)).length};
}
function pin(s,label){return link(s.url,label+' '+s.revision.slice(0,8)+':L'+s.line)}
function stage(n,title,state,body){return '<li class="life-step '+(state==='Observed'?'life-observed':'life-unrecorded')+'"><div class="life-step-top"><span>'+n+'</span><small>'+state+'</small></div><h3>'+title+'</h3>'+body+'</li>'}
export function renderLifecycleSelection(data,key,report=null){
 const {rows}=lifecycleObservations(data),r=rows.find(x=>x.key===key);
 if(!r)throw Error('Unbound source observation');
 const {g,e}=r,donor=e.provider,client=g.client;
 const trial=report?.rows.get(removalKey(client,e));
 const scope=trial?.adapted?'Adapted example with a private name and narrower imports.':'Original module.';
 const relation=donor.head===e.definition.revision?'Provider head equals source pin at observation.':'Source pin differs from the provider PR head recorded in the same snapshot; the explicit invocation is tied to the source pin, not automatically to the newer head.';
 const designation=client.merged?'Merged at observation':client.state==='open'&&client.draft?'Open draft at observation':client.state+' at observation';
 return '<p class="life-selection"><strong>'+esc(e.declaration)+'</strong><br>'+link(donor.url,'Provider #'+donor.number)+' → '+link(client.url,'Consumer #'+client.number)+' · '+esc(designation)+'</p>'+
 '<ol class="life-flow">'+
 stage(1,'Pinned donor','Observed','<p>'+pin(e.definition,'Exact declaration')+' · '+(donor.merged?'Provider merged at observation':'Provider not merged at observation')+'.</p><p>'+esc(relation)+'</p>')+
 stage(2,'Pinned consumer','Observed','<p>'+pin(e.resolvedDefinition,'Resolved declaration')+' · '+pin(e.use,'Explicit proof invocation')+'.</p><p>The call occurs in '+esc(e.clientSite)+'. PR accounts can include coauthored work.</p>')+
 (trial?.verified?
   stage(3,'With donor','Observed','<p>'+esc(scope)+' '+link(g.verification.upstreamCI,'Pinned client CI')+'.</p><p>Lean accepted the unchanged proof with the donor in scope.</p>')+
   stage(4,'Remove exact donor','Observed','<p>The statement still checked. Lean rejected the proof with <code>unknownConstant</code> naming the selected donor.</p>')+
   stage(5,'Restore and replay','Observed','<p>Restoring the donor passed. Removing an unrelated declaration also passed.</p><p><a href="#'+esc(removalAnchor(client,e))+'">See proof and axiom checks</a></p>')+
   '</ol><p class="life-caution">Both modules passed separate kernel replay with imports loaded. This evidence applies to this proof and revision. Another proof may avoid the donor.</p>'
 :
   stage(3,'With donor','Observed','<p>'+link(g.verification.upstreamCI,'Successful pinned client CI')+'. '+(safe(g.verification.independentReplay)?link(g.verification.independentReplay,'Separately reported replay')+'.':'Separate replay not recorded here.')+'</p><p>Unchanged-consumer controlled baseline was not separately recorded in the source snapshot.</p>')+
   stage(4,'Remove exact donor','Not recorded','<p>Verification requires a donor-specific failure with the statement intact.</p>')+
   stage(5,'Restore and replay','Not recorded','<p>The unchanged proof must pass after restoring the donor.</p>')+
   '</ol><p class="life-caution">No verified removal record is available here. A timeout, missing import or unrelated error is inconclusive.</p>');
}
const benchmarkRows=[['Unaided',11,75],['Raw-text retrieval',35,75],['Self-generated verified blocks',45,75],['Cross-model verified blocks',97,150]];
export function renderBenchmark(){
 const bars=benchmarkRows.map(([label,n,d])=>{const percent=(100*n/d).toFixed(1);return '<div class="benchmark-row"><div><span>'+label+'</span><strong>'+percent+'%</strong></div><div class="benchmark-track" aria-hidden="true"><span style="width:'+percent+'%"></span></div><small>'+n+' / '+d+' capstone evaluations</small></div>'}).join('');
 return '<section class="benchmark-panel" aria-labelledby="benchmark-title"><span class="eyebrow">Published benchmark · not LibLib activity</span><h2 id="benchmark-title">Why verified dependencies matter</h2><p>GigaLean’s eight-wave capstone experiment, reported by Ric Fulop and Neil Gershenfeld (MIT CBA). Three model families; cross-model transfer uses six off-diagonal donor/recipient pairs. The reported cell sizes are one evaluation per task/model-condition pair; repeated seeds are not shown.</p><div class="benchmark-bars">'+bars+'</div><div class="benchmark-context"><div><strong>+18.0 pp</strong><p>Cross-model vs. raw text; clustered p = .0127, 95% CI [8.3, 25.8].</p></div><div><strong>+4.7 pp</strong><p>Cross-model vs. self; 95% CI [−6.1, 14.7], clustered p = .664. Advantage not established.</p></div><div><strong>97 / 97</strong><p>Successful off-diagonal transfers relied on the stored donor set (subset of 142/142 across all nine cells); not a single-lemma attribution.</p></div><div><strong>38.3% → 60.0%</strong><p>Four-hop full-chain completion, raw text vs. verified persistence (23/60 → 36/60; Holm p = .0391).</p></div></div><p class="life-caution">Reported experimental outcomes, not independently rerun here. The methods compare verified prerequisites already in Lean scope plus structured hints with searchable text; they do not isolate every component of the system. Removal of donor blocks tests the submitted proof, not whether a fresh proof could exist. Different denominators are shown; results are not added or applied to LibLib ranks.</p><div class="benchmark-links"><a href="https://gigalean.org/paper/gigalean_paper.pdf">Preprint</a> · <a href="https://github.com/ricfulop/mit-cba-gigalean/blob/fda49af230f16bb532154c57e384f8056eb3fe07/paper/gigalean_paper.tex#L153">Pinned accumulation results</a> · <a href="https://github.com/ricfulop/mit-cba-gigalean/blob/fda49af230f16bb532154c57e384f8056eb3fe07/paper/gigalean_paper.tex#L164">Pinned transfer and chain results</a> · <a href="https://github.com/ricfulop/mit-cba-gigalean/blob/fda49af230f16bb532154c57e384f8056eb3fe07/paper/gigalean_paper.tex#L189">Limitations</a> · <a href="https://github.com/ricfulop/mit-cba-gigalean/blob/fda49af230f16bb532154c57e384f8056eb3fe07/LICENSE">Source license (MIT)</a></div></section>';
}
export function renderLifecycle(data,report=null){
 const {counts,rows,ciClients,separateReplays}=lifecycleObservations(data);
 const selected=rows.find(r=>r.g.client.number===2003)||rows[0];
 if(!selected)return '';
 return '<section class="lifecycle-panel" aria-labelledby="lifecycle-title"><span class="eyebrow">Observed evidence → controlled verification</span><h2 id="lifecycle-title">Dependency receipt lifecycle</h2><p>Choose a declaration to follow the evidence from its source to the proof that used it. Dashed steps lack verified results.</p><div class="life-counts"><div><strong>'+counts.declarationEdges+'</strong><small>Source-observed edges</small></div><div><strong>'+ciClients+'</strong><small>Clients with successful pinned CI</small></div>'+(report?
    '<div><strong>'+report.original+'</strong><small>Original dependencies verified</small></div><div><strong>'+report.adapted+'</strong><small>Adapted checks verified</small></div>':
    '<div><strong>'+separateReplays+'</strong><small>Separately reported replay</small></div><div><strong>—</strong><small>Controlled removal/restoration not recorded</small></div>')+'</div><label class="life-filter" for="lifecycle-select">Select an observed source edge</label><select id="lifecycle-select">'+rows.map(r=>'<option value="'+esc(r.key)+'"'+(r.key===selected.key?' selected':'')+'>#'+r.e.provider.number+' → #'+r.g.client.number+' · '+esc(r.e.declaration.split('.').at(-1))+'</option>').join('')+'</select><div id="lifecycle-observation" aria-live="polite">'+renderLifecycleSelection(data,selected.key,report)+'</div><p class="stamp">Source snapshot from '+esc(data.observedAt)+'. New revisions require a fresh check.</p></section>'+renderBenchmark();
}
export function mountLifecycle(root,data,report=null){
 const select=root.querySelector('#lifecycle-select'),panel=root.querySelector('#lifecycle-observation');
 if(!select||!panel)return;
 select.addEventListener('change',()=>{try{panel.innerHTML=renderLifecycleSelection(data,select.value,report)}catch{panel.textContent='The source observation is unavailable or inconsistent. No claim is made.'}});
}
