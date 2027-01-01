// SPDX-License-Identifier: 0BSD
import {buildEvidence,filterEvidence,lanes} from './credit-evidence-model.mjs';
import {subject} from '../impact/model.mjs';
import {loadReuse} from '../reuse/removal.mjs';
const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;n.className=cls;return n};
const link=(label,href)=>{const a=el('a',label);try{const u=new URL(href,location.href);if(u.origin===location.origin||u.protocol==='https:'&&!u.username&&!u.password)a.href=u.href}catch{}return a};
const read=async p=>{try{const r=await fetch(new URL(p,import.meta.url),{cache:'no-cache'});return r.ok?await r.json():null}catch{return null}};
let load;
function snapshots(){
 return load??=Promise.all([
  read('../credit/v1.json'),read('./reviews.json'),read('../impact/adoptions.json'),
  loadReuse().catch(()=>({})),read('../recon/activity-metrics-pilot.json'),read('./integrations.json')
 ]).then(([credit,reviews,adoptions,pilot,activity,integrations])=>({credit,reviews,adoptions,...pilot,activity,integrations}));
}
function styles(){if(document.getElementById('credit-observatory-style'))return;const l=el('link');l.id='credit-observatory-style';l.rel='stylesheet';l.href=new URL('./credit-observatory.css',import.meta.url).href;document.head.append(l)}
const fmt=n=>n.toLocaleString('en-US');
const dirColor={allocated:'mint',submitted:'sun',approval:'sun',comment:'sun',received:'violet',adopted:'blue',implemented:'blue',reuseOut:'mint',reuseIn:'violet',audits:'mint',integrations:'blue',roles:'violet'};
export function mountCreditExplorer(a){
 styles();
 const root=el('div','','credit-observatory');root.id='credit-observatory';
 const heading=el('div','','ce-head');heading.append(el('div','EVIDENCE / NOT ALLOCATED SCORE','eyebrow'),el('h3','Contribution evidence explorer'),el('p','Explore separate observed roles and evidence. A review is not a theorem; acknowledging or adopting a suggestion does not confer its author credit. “—” means this evidence lane is not covered, not zero work.'));
 const shortcuts=el('div','','ce-links');shortcuts.append(link('Raw credit ledger','../credit/v1.json'),link('Reuse source evidence','../reuse/'),link('Adoption records','../impact/adoptions.json'));if(a.id===subject)shortcuts.append(link('Impact time series','../impact/?id='+a.id));heading.append(shortcuts);root.append(heading);
 const tiles=el('div','','ce-cards');tiles.id='ce-metrics';root.append(tiles);
 // Controls stay mounted while optional snapshots arrive. No public API call or mutation.
 const filters=el('div','','ce-controls'),make=(label,node)=>{const l=el('label',label);l.append(node);filters.append(l);return node};
 const lane=make('Evidence type',el('select'));lane.id='ce-lane';lane.append(new Option('All evidence',''));for(const [k,n] of Object.entries(lanes))lane.append(new Option(n,k));
 const direction=make('Direction',el('select'));direction.id='ce-direction';for(const d of ['','Given / provided','Received / used','Own work','Observed role'])direction.append(new Option(d||'All directions',d));
 const person=make('Counterpart account',el('select'));person.id='ce-person';person.append(new Option('All observed accounts',''));
 const search=make('Find a receipt',el('input'));search.type='search';search.id='ce-query';search.placeholder='Name, declaration, PR…';
 const clear=el('button','Clear filters');clear.type='button';clear.id='ce-clear';filters.append(clear);root.append(filters);
 const status=el('p','Loading public snapshots…','ce-status');status.setAttribute('role','status');status.id='ce-status';root.append(status);
 const host=el('div','','ce-list');host.id='ce-records';root.append(host);
 const more=el('button','Show more');more.type='button';more.id='ce-more';root.append(more);
 const details=el('details','','ce-method');details.append(el('summary','Evidence coverage and source methods'));const method=el('div');details.append(method);root.append(details);
 let model=buildEvidence(a),limit=8;
 function row(r){
  const card=el('article','','ce-record');card.dataset.lane=r.lane;
  const top=el('div','','ce-record-meta');top.append(el('span',lanes[r.lane]+' · '+r.direction,'ce-chip '+dirColor[r.lane]),el('small',r.at?r.at.slice(0,10)+' UTC (recorded date)':'Date not captured'));
  card.append(top,el('h4',r.title),el('p',r.detail));
  if(r.other){const p=el('p','Counterpart: ');p.append(link('@'+r.other.login+' · '+r.other.id,'?id='+encodeURIComponent(r.other.id)+'&tab=credits#content'));card.append(p)}
  const links=el('div','','ce-links');for(const l of r.links)links.append(link(l.label,l.url));card.append(links);
  if(r.names?.length){const d=el('details');d.append(el('summary',r.names.length+' named entries · inspect'));d.append(el('p',r.namesScope));const ul=el('ul');for(const n of r.names)ul.append(el('li',n));d.append(ul);card.append(d)}
  return card;
 }
 function update(reset=true){
  if(reset)limit=8;
  const matches=filterEvidence(model,{lane:lane.value,direction:direction.value,counterpart:person.value,query:search.value});
  status.textContent=matches.length+' matching source receipts in the covered samples. '+(matches.length?'Showing '+Math.min(limit,matches.length)+'.':'No matching observed records; this does not imply no work.');
  host.replaceChildren(...matches.slice(0,limit).map(row));
  more.hidden=matches.length<=limit;
  for(const c of tiles.children)c.setAttribute('aria-pressed',String(c.dataset.lane===lane.value));
 }
 function renderMetrics(){
  const focus=document.activeElement?.dataset?.lane;
  tiles.replaceChildren(...Object.entries(lanes).map(([k,title])=>{
   const b=el('button','','ce-card '+dirColor[k]);b.type='button';b.dataset.lane=k;b.setAttribute('aria-pressed',String(k===lane.value));
   const value=model.counts[k],detail=value===null?'Not covered':k==='allocated'?fmt(model.allocatedShare/1000)+' allocated credits':k==='adopted'?model.adoptionLanded+' actual consumer merges in sample':model.scope[k];
   b.append(el('strong',value===null?'—':fmt(value)),el('span',title),el('small',detail));
   b.addEventListener('click',()=>{lane.value=lane.value===k?'':k;update()});return b;
  }));
  if(focus)tiles.querySelector('[data-lane="'+focus+'"]')?.focus({preventScroll:true});
  const selected=person.value;person.replaceChildren(new Option('All observed accounts',''));
  for(const p of [...model.counterparts].sort((x,y)=>x.login.localeCompare(y.login)))person.append(new Option('@'+p.login+' · '+p.id,p.id));if([...person.options].some(o=>o.value===selected))person.value=selected;
  method.replaceChildren(...Object.entries(lanes).map(([k,name])=>{const p=el('p');p.append(el('b',name+': '),model.scope[k]||'No enrolled source coverage for this account');return p}));
  method.append(el('p','Curated credits are the existing ledger allocation only; audit names can be definitions, tests or donor checks. Declaration counts cover source invocations. Only matching donor-removal records establish a dependency of the checked proof. Adoption cases and other source snapshots are dated/manual or bounded; no conversion-rate denominator or global rank is inferred.'));
  update(false);
 }
 for(const c of [lane,direction,person])c.addEventListener('change',()=>update());
 search.addEventListener('input',()=>update());clear.addEventListener('click',()=>{lane.value=direction.value=person.value=search.value='';update();search.focus()});
 more.addEventListener('click',()=>{limit+=8;update(false)});
 renderMetrics();snapshots().then(data=>{if(!root.isConnected)return;try{model=buildEvidence(a,data);renderMetrics()}catch{status.textContent='Additional snapshots unavailable or inconsistent. Showing account-shard evidence only.'}}).catch(()=>{});
 return root;
}
