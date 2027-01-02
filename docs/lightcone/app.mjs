// SPDX-License-Identifier: 0BSD
import {reviewedSnapshot} from '../declarations/lineage-model.mjs';
import {loadReuse} from '../reuse/removal.mjs';
import {buildLightcone,select,focusCandidates,focusView,evidenceLabels,relationLabels} from './model.mjs';
const $=id=>document.getElementById(id);
const el=(tag,text='',cls='')=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n};
const a=(label,url)=>{const n=el('a',label);n.href=url;if(url.startsWith('https://')){n.target='_blank';n.rel='noopener noreferrer'}return n};
const leaf=n=>n.symbol.split('.').at(-1);
const badge=(s)=>el('span',evidenceLabels[s]||s,'tag '+s);
const short=(s,len=60)=>s.length>len?s.slice(0,len-1)+'…':s;
const fields=['q','evidence','relation','disposition','repo'];
const values=()=>Object.fromEntries(fields.map(k=>[k,$(k).value.trim()]));
const datestr=s=>s?new Date(s).toISOString().slice(0,10):'not available';
let graph,filtered=[],focus='',limit=18,zoom=1;
const json=async path=>{const r=await fetch(path,{cache:'no-cache'});if(!r.ok)throw Error(path);return r.json()};
const text=async path=>{const r=await fetch(path,{cache:'no-cache'});if(!r.ok)throw Error(path);return r.text()};
function url(){
 const params=new URLSearchParams(Object.entries(values()).filter(([,v])=>v));
 if(focus)params.set('node',focus);
 history.replaceState(null,'','?'+params.toString());
}
function setFocus(key,move=false){
 if(!graph.nodes.has(key))return;
 focus=key;render();if(move&&matchMedia('(max-width:700px)').matches)$('focusTitle').scrollIntoView({block:'start'});
}
const name=n=>n.kind==='source-site'?n.label||n.symbol:leaf(n);
function neighbor(e,key,direction){
 const node=graph.nodes.get(key),b=el('button','','neighbor '+e.level+(e.kind==='bridge'?' bridge':''));
 b.type='button';b.setAttribute('aria-label','Explore '+node.symbol+' in '+node.repo);
 b.append(el('div',direction==='in'?'DONOR →':'→ CONSUMER','direction'),badge(e.level),el('strong',short(name(node),64)),el('small',node.repo+' · '+node.revision.slice(0,8)));
 b.onclick=()=>setFocus(key);return b;
}
function graphRender(v){
 const make=(title,arr,kind,total)=>{const d=el('div','','column');d.append(el('p',title,'col-label'));if(!arr.length)d.append(el('p','No observed '+(kind==='in'?'donors':'consumers')+' in this selection.','quiet-branch'));for(const e of arr)d.append(neighbor(e,kind==='in'?e.from:e.to,kind));if(total>arr.length)d.append(el('p',(total-arr.length)+' more in evidence list below','muted'));return d};
 const center=el('div','','column');center.append(el('p','FOCUSED ARTIFACT','col-label'));const n=v.node,c=el('article','','focus-card');c.append(el('span',n.kind==='bridge-artifact'?'Published bridge artifact':n.kind==='source-site'?'Pinned source site':n.kind==='reported-result'?'Reported upstream result family':'Pinned declaration','tag'),el('strong',short(name(n),80)),el('small',n.repo+' · '+n.revision.slice(0,12)),a('Exact source ↗',n.source));center.append(c);
 $('graph').replaceChildren(make('UPSTREAM · DONORS',v.incoming,'in',v.incomingTotal),center,make('DOWNSTREAM · CONSUMERS',v.outgoing,'out',v.outgoingTotal));
 $('graph').style.setProperty('--zoom',zoom);$('zoomValue').textContent=Math.round(zoom*100)+'%';$('zoomOut').disabled=zoom<=1;$('zoomIn').disabled=zoom>=1.6;$('graphCaption').textContent=v.incomingTotal+' observed incoming · '+v.outgoingTotal+' observed outgoing relationships in this filter. The full evidence list below retains all matching adjacent observations.';
}
function renderDetails(){
 const n=graph.nodes.get(focus),d=$('details');d.replaceChildren(el('p','SELECTED ARTIFACT','eyebrow'),el('h3',n.symbol),el('p',n.repo+' · '+n.path+(n.line?' #L'+n.line:''),'muted'),el('p',(n.kind==='bridge-artifact'?'GLₙ base revision: ':'Exact source revision: ')+n.revision,'pin'));
 if(n.blob)d.append(el('p','Source blob: '+n.blob,'pin'));
 if(n.artifactDigest)d.append(el('p','Published artifact SHA-256: '+n.artifactDigest,'pin'));
 if(n.header)d.append(el('p',n.header,'pin'));
 const observedAccounts=n.accounts.map(x=>x.login).join(', ');
 d.append(el('p',observedAccounts?'Observed source/PR accounts: '+observedAccounts+' (not proof of original authorship).':'Original authorship/priority is not inferred.','muted'));
 const sourceLinks=el('div','','links');for(const l of n.sources)sourceLinks.append(a(l.label,l.url));d.append(sourceLinks);
 const adjacent=filtered.filter(e=>e.from===focus||e.to===focus);
 const observations=adjacent.flatMap(e=>e.observations.flatMap(o=>[o.observedAt,o.sourceObservedAt].filter(Boolean))).sort();
 d.append(el('p','First recorded observation in this selected corpus: '+datestr(observations[0])+'. Not a date of invention or historical priority.','timestamp muted'));
 d.append(el('h3','Relationship evidence · '+adjacent.length));
 for(const e of adjacent){
  const other=graph.nodes.get(e.from===focus?e.to:e.from),card=el('details','','evidence-card'),summary=el('summary');
  summary.append(el('span',(e.from===focus?'Consumer → ':'← Donor · ')+other.symbol+' '),badge(e.level));
  card.append(summary);const tags=el('div','','meta');for(const k of e.evidence)tags.append(badge(k));tags.append(el('span',relationLabels[e.relation]||e.relation,'tag'),el('span','Consumer '+e.disposition,'tag'));card.append(tags);
  const jump=el('button','Center '+short(name(other),44),'quiet');jump.type='button';jump.onclick=()=>setFocus(other.key,true);card.append(jump);
  for(const o of [...e.observations].sort((a,b)=>a.observedAt.localeCompare(b.observedAt))){
   card.append(el('h4',o.corpus),el('p','Observed '+datestr(o.observedAt)+(o.sourceObservedAt?' · source observed '+datestr(o.sourceObservedAt):''),'timestamp'),el('p',o.description),el('p',o.scope,'muted'),el('p',relationLabels[o.relation]+' · consumer '+o.disposition+(o.fork?' · recipient fork of donor':''),'muted'));
   if(o.axioms)card.append(el('p','Caller / challenge axiom report: '+(o.axioms.join(', ')||'none'),'pin'));
   if(o.donorAxioms)card.append(el('p','Donor axiom report: '+(o.donorAxioms.join(', ')||'none'),'pin'));
   const links=el('div','','links');for(const l of o.links)links.append(a(l.label,l.url));card.append(links);
  }
  d.append(card);
 }
}
function render(){
 filtered=select(graph,values());const candidates=focusCandidates(graph,filtered);
 if(!candidates.some(n=>n.key===focus))focus=candidates.find(n=>n.outgoing>0&&n.original>0)?.key||candidates[0]?.key||'';
 $('status').textContent=filtered.length+' matching relationships · '+candidates.length+' pinned artifacts'+(values().evidence==='adoption'?' · L5 ledger records '+graph.stats.l5:'');
 $('workspace').hidden=!focus;$('empty').hidden=!!focus;$('candidateCount').textContent=candidates.length;
 const list=$('candidates'),offset=list.scrollTop;list.replaceChildren();
 for(const row of candidates.slice(0,limit)){
  const n=graph.nodes.get(row.key),b=el('button','','candidate');b.type='button';b.setAttribute('aria-current',row.key===focus?'true':'false');b.append(el('strong',name(n)),el('small',n.repo+' · '+row.outgoing+' out / '+row.incoming+' in'),el('small',row.original?row.original+' original-removal relationships':'Selected source evidence'));
  b.onclick=()=>setFocus(row.key,true);const item=el('div');item.setAttribute('role','listitem');item.append(b);list.append(item);
 }
 list.scrollTop=offset;$('more').hidden=candidates.length<=limit;
 if(focus){graphRender(focusView(graph,filtered,focus));renderDetails()}
 url();
}
async function start(){
 const [lineage,{reuse,removal},adoption,gln,locators]=await Promise.all([text('../declarations/lineage.json').then(reviewedSnapshot),loadReuse(),json('../adoption/receipts.json'),json('../bridges/gln.json'),json('./l4-locators.json')]);
 graph=buildLightcone({lineage,pilot:reuse,removal,adoption,gln,locators});
 for(const [k,v] of Object.entries(evidenceLabels))$('evidence').add(new Option(v,k));
 for(const r of [...new Set([...graph.nodes.values()].map(n=>n.repo))].sort((a,b)=>a.localeCompare(b)))$('repo').add(new Option(r,r));
 $('edgeCount').textContent=graph.stats.proofRelationships;$('bridgeCount').textContent=graph.stats.bridgeAssociations;$('originalCount').textContent=removal?graph.stats.original:'—';$('l4Count').textContent=graph.stats.l4;$('l5Count').textContent=graph.stats.l5;
 $('dates').textContent=Object.entries(graph.dates).map(([k,v])=>k+': '+datestr(v)).join(' · ')+'. '+graph.stats.unlinkedEditorial+' non-invocation lineage relationships excluded from this projection; '+graph.stats.bridgeStatements+' MIT published bridge statements. '+(removal?'Original removal receipt checksum verified.':'Original removal report unavailable or stale; source-only pilot evidence retained.');
 const p=new URLSearchParams(location.search);for(const k of fields){const value=p.get(k)||'';if($(k).tagName!=='SELECT'||[...$(k).options].some(o=>o.value===value))$(k).value=value}
 focus=p.get('node')||'';
 $('filters').oninput=()=>{limit=18;render()};$('filters').onsubmit=e=>{e.preventDefault();render()};$('filters').onreset=()=>setTimeout(()=>{focus='';limit=18;render()},0);
 $('more').onclick=()=>{limit+=18;render()};
 $('zoomIn').onclick=()=>{zoom=Math.min(1.6,zoom+.2);$('graph').style.setProperty('--zoom',zoom);$('zoomValue').textContent=Math.round(zoom*100)+'%';$('zoomOut').disabled=zoom<=1;$('zoomIn').disabled=zoom>=1.6};
 $('zoomOut').onclick=()=>{zoom=Math.max(1,zoom-.2);$('graph').style.setProperty('--zoom',zoom);$('zoomValue').textContent=Math.round(zoom*100)+'%';$('zoomOut').disabled=zoom<=1;$('zoomIn').disabled=zoom>=1.6};
 render();
}
start().catch(e=>{console.error(e);$('status').textContent='The local evidence snapshot is missing or failed validation. No unverified graph was rendered.';$('empty').hidden=false;$('empty').textContent='Open the canonical source and receipt pages in the footer.'});
