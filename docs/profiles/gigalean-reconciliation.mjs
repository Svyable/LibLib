// SPDX-License-Identifier: 0BSD
import {validateReconciliation,totals,relation,sourceURL,commitURL,providerURL} from './gigalean-reconciliation-model.mjs';
const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;n.className=cls;return n};
const $=id=>document.getElementById(id),fmt=n=>n.toLocaleString('en-US');
const link=(label,href)=>{const a=el('a',label);a.href=href;return a};
const labels={same:'Same pinned revision',different:'Different pinned revision',absent:'Absent from dated snapshot'};
async function load(){
 try{
  const res=await fetch('./gigalean-reconciliation.json',{cache:'no-cache'});if(!res.ok)throw Error('Unavailable');
  const d=validateReconciliation(await res.json()),m=totals(d);
  $('giga-limits').textContent=d.scope+' The provider account association is not provider-authenticated. Snapshot metadata generated '+d.provider.profile.generatedAt+', GitHub observations '+d.observedAt+'. No live submission state is checked.';
  const cards=[['Catalog-listed',m.listed,'Provider owner-associated repository rows','blue'],['Same revision',m.same,'Exact GitHub default commit equality','mint'],['Different revision',m.different,'No ancestry or update inference','sun'],['Selected gaps',m.absent,'Not in the dated snapshot','violet']];
  for(const [name,n,detail,c] of cards){const card=el('div','','ce-card '+c);card.append(el('strong',fmt(n)),el('span',name),el('small',detail));$('giga-counts').append(card);}
  const fork=el('p','Provider totals: '+fmt(m.providerFiles)+' files, '+fmt(m.providerDecls)+' parsed declarations. '+fmt(m.forks)+' confirmed GitHub fork ownership row contains '+fmt(m.forkFiles)+' files and '+fmt(m.forkDecls)+' parsed declarations. These are repository totals, not original work or credited results.');
  $('giga-provider-links').before(fork);
  $('giga-provider-links').append(link('Pinned provider profile records',providerURL(d,d.provider.profile.path)),link('Pinned provider catalog',providerURL(d,d.provider.catalog.path)),link('MIT metadata license',providerURL(d,'LICENSE')),link('GigaLean profile','https://gigalean.org/@'+d.subject.gigaHandle));
  function render(){
   const q=$('giga-filter').value,shown=d.rows.filter(r=>!q||(q==='fork'?r.fork:relation(r)===q));$('giga-status').textContent=shown.length+' of '+d.rows.length+' source observations (dated; not a live sync).';
   $('giga-rows').replaceChildren(...shown.map(r=>{
    const art=el('article','','ce-record');art.dataset.relation=relation(r);art.dataset.repo=r.repo;const head=el('div','','ce-record-meta');head.append(el('span',labels[relation(r)],'ce-chip'),el('small',r.fork?'GitHub fork':'Public non-fork'));art.append(head,el('h4',r.repo));
    if(r.fork)art.append(el('p','Fork origin: '+r.parent+' · inherited repository contents are not personal credit.'));
    if(r.provider)art.append(el('p',fmt(r.provider.files)+' provider-reported files · '+fmt(r.provider.decls)+' parsed declarations · owner association'));
    else art.append(el('p','Exact Lean package source, toolchain and license receipt inspected. No provider result or eligibility decision inferred.'));
    const links=el('div','','ce-links');links.append(link('GitHub repository','https://github.com/'+r.repo),link('Observed default commit '+r.head.slice(0,8),commitURL(r)));
    if(r.provider)links.append(link('Provider pinned commit '+r.provider.head.slice(0,8),commitURL(r,r.provider.head)));
    if(r.sourceEvidence){const e=r.sourceEvidence;links.append(link('Lean package source',sourceURL(r,e.path)),link('Toolchain '+e.toolchain,sourceURL(r,'lean-toolchain')),link('License receipt',sourceURL(r,e.licensePath)));art.append(el('small',e.licenseLabel));}
    art.append(links);return art;
   }));
  }$('giga-filter').addEventListener('change',render);render();
 }catch{$('giga-status').textContent='Source receipts unavailable or inconsistent. No coverage or ranking is inferred.';}
}if(typeof document!=='undefined')load();
