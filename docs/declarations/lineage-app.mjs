// SPDX-License-Identifier: 0BSD
import {reviewedSnapshot,filters,selectFamilies,sourceURL,relationLabels,actorRelation} from './lineage-model.mjs';
const $=s=>document.querySelector(s);
const el=(tag,text='',cls='')=>{const x=document.createElement(tag);if(text)x.textContent=text;if(cls)x.className=cls;return x};
const link=(label,href)=>{const x=el('a',label);x.href=href;return x};
const svgNS='http://www.w3.org/2000/svg';
const sv=(tag,attrs={},text='')=>{const x=document.createElementNS(svgNS,tag);for(const [k,v] of Object.entries(attrs))x.setAttribute(k,String(v));if(text)x.textContent=text;return x};
const short=(s,n=30)=>s.length>n?s.slice(0,n-1)+'…':s;
function receiptTitle(n){return n.pr?n.repo.split('/').at(-1)+' #'+n.pr.number:n.repo}
function diagram(family){
 const f={...family,nodes:[...family.imports,...family.nodes]};
 const width=340,top=89,step=65,height=top+step*f.nodes.length+16,svg=sv('svg',{viewBox:'0 0 '+width+' '+height,class:'lineage-diagram',role:'group','aria-label':f.title+' lineage, links to pinned declarations; full evidence below'});
 const defs=sv('defs'),marker=sv('marker',{id:'arrow-'+f.id,markerWidth:6,markerHeight:6,refX:5,refY:3,orient:'auto'});marker.append(sv('path',{d:'M0 0L6 3L0 6Z',fill:'#80ead7'}));defs.append(marker);svg.append(defs);
 const hub=sv('g');hub.append(sv('rect',{x:22,y:13,width:295,height:49,rx:11,class:'family-hub'}),sv('text',{x:34,y:31},short(f.title,44)),sv('text',{x:34,y:47,class:'sub'},'Editorial mechanism family · not a theorem'));svg.append(hub);
 const pos=new Map(f.nodes.map((n,i)=>[n.id,top+step*i]));
 const yOf=n=>pos.get(n)+24;
 // Dashed left trunk denotes only family membership; no implicit dependency.
 svg.append(sv('path',{d:'M34 62 V'+yOf(f.nodes.at(-1).id),class:'member-line'}));
 for(const n of f.nodes)svg.append(sv('path',{d:'M34 '+yOf(n.id)+' H48',class:'member-line'}));
 for(const [i,e] of f.edges.entries()){
  const y1=yOf(e.from),y2=yOf(e.to),x=257+(i%6)*13;
  const cls=e.compiled?'edge-use edge-proof':e.kind==='source-use'?'edge-use':e.kind==='identical-source'?'edge-identical':e.kind==='same-name-different-statement'?'edge-collision':'edge-candidate';
  const p=sv('path',{d:'M242 '+(y1-6)+' H'+x+' V'+(y2+6)+' H242',class:cls});
  if(e.kind==='source-use')p.setAttribute('marker-end','url(#arrow-'+f.id+')');
  p.append(sv('title',{},relationLabels[e.kind]+': '+e.from+' → '+e.to+(e.resolved?' · matched provider file bytes':'')));
  svg.append(p);
  if(e.resolved){const c=sv('circle',{cx:x,cy:(y1+y2)/2,r:3.4,fill:'#d0f2ff'});c.append(sv('title',{},'Byte-identical provider file observed in client snapshot'));svg.append(c);}
 }
 for(const n of f.nodes){
  const shared=family.imports.includes(n);
  const target=shared?'?family='+snapshot.families.find(other=>other.nodes.includes(n.id)).id:'';
  const y=pos.get(n.id);const a=sv('a',{href:target+'#node-'+n.id,'aria-label':'Inspect '+n.name+' in '+receiptTitle(n)});
  a.append(sv('title',{},n.name+' · '+receiptTitle(n)),sv('rect',{x:48,y,width:194,height:48,rx:7,class:'graph-node'}),sv('text',{x:57,y:y+18},short((shared?'Shared · ':'')+n.topic,34)),sv('text',{x:57,y:y+33,class:'sub'},short(receiptTitle(n)+(n.visibility==='private'?' · private':''),36)));svg.append(a);
 }
 return svg;
}
function nodeCard(n){
 const a=el('article','','lineage-node');a.id='node-'+n.id;a.tabIndex=-1;
 a.append(el('p',n.topic,'label'),el('h4',n.name),el('span',n.visibility==='private'?'Private source helper — not public API':'Public source header','lineage-badge'),el('span',n.pr?(n.pr.state+' at observation'):'Source snapshot (no PR asserted)','lineage-badge'));
 if(n.fileCredit)a.append(el('p','File credit · '+n.fileCredit));
 if(n.sourceBlock)a.append(link('Compare declaration and proof ↗',sourceURL({...n,end:n.line+5})));
 if(n.pr){a.append(el('p','Observed PR author account: '+n.pr.actor.login),link(receiptTitle(n)+' ↗','https://github.com/'+n.repo+'/pull/'+n.pr.number),el('span',' · '),link('PR author profile ↗','../profiles/?id='+n.pr.actor.id));}
 a.append(el('pre',n.header),el('p',n.repo+' · '+n.path+':'+n.line+'–'+n.end+'\ncommit '+n.revision+'\nblob '+n.blob,'source-pin'),link('Pinned source header ↗',sourceURL(n)),el('span',' · '),link(n.license+' source licence ↗',n.repo==='Svyable/lightcone'?sourceURL({...n,line:1,end:1}):'https://github.com/'+n.repo+'/blob/'+n.revision+'/LICENSE'));
 a.append(el('p'),link('Share declaration ↗','?family='+snapshot.families.find(f=>f.nodes.includes(n.id)).id+'#node-'+n.id));
 return a;
}
function edgeCard(e,by){
 const a=by.get(e.from),b=by.get(e.to),r=el('article');
 r.append(el('p',e.compiled?'Direct compiled proof reference':relationLabels[e.kind],'lineage-relation-label '+e.kind),el('h4',a.topic+(e.kind==='source-use'?' → ':' · ')+b.topic),el('p',e.description),el('p',actorRelation(a,b)+'. Account records alone cannot establish independent adoption.','scope'));
 if(e.compiled)r.append(link('Compiled proof body ↗',auditURL(snapshot.audit)) ,el('span',' · '),link('Kernel replay ↗',runURL(snapshot.audit)));
 if(e.kind==='identical-source')r.append(el('pre',a.sourceBlock),link('Original span ↗',sourceURL({...a,end:a.line+5})),el('span',' · '),link('Fork span ↗',sourceURL({...b,end:b.line+5})),el('p','No additional proof credit.'));
 if(e.kind==='source-use'){
  r.append(el('pre',e.witness.text),link('Exact invocation line ↗',sourceURL(e.witness)));
  if(e.resolved){r.append(el('p','Matched file bytes: provider and resolved source have the same immutable blob (not a separate mathematical contribution).','scope'),link('Provider definition in client snapshot ↗',sourceURL(e.resolved)));}
 }
 r.append(link('Inspect first source ↓','#node-'+a.id),el('span',' · '),link('Inspect second source ↓','#node-'+b.id));
 return r;
}
const auditURL=p=>'https://github.com/'+p.repo+'/blob/'+p.head+'/experiments/report-recovery/Audit.lean';
const runURL=p=>'https://github.com/'+p.repo+'/actions/runs/'+p.run;
function equivalence(p){
 const item=el('aside','','iff-panel');
 item.append(el('p','Replayed equivalence · Lean '+p.toolchain,'label'),el('strong',p.left),el('div','↕  if and only if','iff-arrow'),el('strong',p.right),
   el('p',p.scope),
   link('Exact statement ↗','#node-'+p.iff),el('span',' · '),link('Inspect proof checks ↗',auditURL(p)),el('span',' · '),link('Exact run ↗',runURL(p)));
 return item;
}
function panel(f){
 const a=el('section','','lineage-panel');a.setAttribute('aria-labelledby','title-'+f.id);
 const title=el('h2',f.title);title.id='title-'+f.id;a.append(title,el('p',f.mechanism),el('p',f.context,'scope'),link('Share this family ↗','?family='+encodeURIComponent(f.id)));
 if(f.proof)a.append(equivalence(f.proof));
 const layout=el('div','','lineage-layout'),g=el('div'),e=el('div','','lineage-evidence');
 g.append(diagram(f),el('p','Gray lines group related ideas. Arrows mark source calls. Blue arrows have a direct compiled reference check. Select a node to see its exact source.','lineage-graph-note'));
 e.append(el('h3','Explicit relationship evidence'));
 const by=new Map([...f.imports,...f.nodes].map(n=>[n.id,n]));for(const row of f.edges)e.append(edgeCard(row,by));
 layout.append(g,e);a.append(layout,el('h3','Source receipts · exact headers and licences'));
 const grid=el('div','','lineage-nodes');for(const n of f.nodes)grid.append(nodeCard(n));a.append(grid);
 return a;
}
const form=$('#lineage-form'),results=$('#lineage-results'),status=$('#lineage-status');
let snapshot;
function render(){
 const family=$('#family').value,q=$('#q').value.trim();const evidence=$('#evidence').value,filtered=selectFamilies(snapshot,{family,q,evidence});
 const params=new URLSearchParams();if(family)params.set('family',family);if(q)params.set('q',q);if(evidence)params.set('evidence',evidence);
 const url=location.pathname+(params.size?'?'+params.toString():'');history.replaceState(null,'',url);$('#share').href=url;
 results.replaceChildren(...filtered.map(panel));
 status.textContent=evidence==='independent'?'No independent adoption has been verified in this sample. Different account IDs, repository names or source calls alone do not establish it.':filtered.length?filtered.length+(filtered.length===1?' selected family · ':' selected families · ')+filtered.reduce((n,f)=>n+f.nodes.length,0)+' exact source headers · '+filtered.reduce((n,f)=>n+f.edges.length,0)+' explicit relationship observations. Snapshot '+snapshot.observedAt.slice(0,10)+'. '+snapshot.scope:'No matching selected family. Broader lineage coverage is unknown.';
}
try{
 const response=await fetch('lineage.json');if(!response.ok)throw Error('snapshot unavailable');
 snapshot=await reviewedSnapshot(await response.text());
 for(const [value,title] of Object.entries(filters))$('#evidence').append(new Option(title,value));
for(const f of snapshot.families){const option=el('option',f.title);option.value=f.id;$('#family').append(option);}
 const params=new URLSearchParams(location.search);const family=params.get('family')??'';
 const evidence=params.get('evidence')??'',anchor=location.hash;
 if(evidence&&!Object.hasOwn(filters,evidence))throw Error('Unknown evidence filter');
 $('#evidence').value=evidence;
 if(family&&!snapshot.families.some(f=>f.id===family)){status.textContent='Unknown selected family. Choose a recorded family; broader coverage is unknown.';$('#q').value=(params.get('q')??'').slice(0,200);}
 else{$('#family').value=family;$('#q').value=(params.get('q')??'').slice(0,200);render();}
 if(/^#node-[a-z0-9-]+$/.test(anchor)&&document.getElementById(anchor.slice(1))){
   location.hash=anchor;document.getElementById(anchor.slice(1)).focus();
 }
 $('#evidence').addEventListener('change',render);
 form.addEventListener('submit',e=>{e.preventDefault();render()});$('#family').addEventListener('change',render);
}catch{status.textContent='Selected lineage snapshot unavailable or invalid. No relationships inferred.';results.replaceChildren();}
