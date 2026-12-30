// SPDX-License-Identifier: 0BSD
import {parseComparison,compareDeclarations,loadExactHeader,fixtureMatches,fixtureLinks} from './compare-model.mjs';
import {syntaxStatus} from './model.mjs';
const $=id=>document.getElementById(id);
const el=(tag,text='',cls='')=>Object.assign(document.createElement(tag),{textContent:text,className:cls});
const a=(label,href)=>Object.assign(el('a',label),{href});
const line=(...nodes)=>{const n=el('div','','line');n.append(...nodes);return n};
const button=(label,fn)=>{const n=el('button',label);n.type='button';n.onclick=fn;return n};
const form=$('compare-form'),query=$('name'),repos=$('repos'),commit=$('pin'),version=$('version');
let controller=null,requestGeneration=0,fixture=null,fixtureError=false;
const params=new URLSearchParams(location.search);
query.value=params.get('q')??'Real.eq_mul_of_superadditive';repos.value=params.get('repos')??'';commit.value=params.get('commit')??'';version.value=params.get('lean_version')??'';
function currentInput(){return {q:query.value,repos:repos.value,commit:commit.value,leanVersion:version.value};}
function updateShare(){const p=new URLSearchParams();for(const [k,v] of Object.entries({q:query.value,repos:repos.value,commit:commit.value,lean_version:version.value}))if(v.trim())p.set(k,v.trim());$('share-link').href='?'+p;return '?'+p;}
function renderFixture(){
 const host=$('fixture-results');host.replaceChildren();
 if(fixtureError){$('fixture-status').textContent='Selected source receipts unavailable or invalid; no match or absence inferred.';return;}
 if(!fixture)return;
 try{
  const rows=fixtureMatches(fixture,query.value.trim());
  $('fixture-status').textContent=rows.length+' selected source headers · '+fixture.observedAt+' · not a live index count.';
  if(!rows.length){host.append(el('p','No matching header in this small independently inspected fixture; other sources are unknown.','compare-empty'));return}
  for(const r of rows){
   const urls=fixtureLinks(r),card=el('article','','fixture-card');
   card.append(el('span','Exact GitHub source observed','compare-badge'),el('h3',r.name),el('p',r.repo+' · '+r.leanToolchain,'compare-note'),el('p',r.path+' : '+r.line+'–'+r.end,'compare-receipt'),el('pre',r.header),el('p',r.distinction),el('p',r.namespace,'compare-note'),line(a('Pinned source ↗',urls.source),a('Toolchain ↗',urls.toolchain),a('Source licence ↗',urls.license)));
   const details=el('details');details.append(el('summary','Source context and identifiers'),el('p','Commit '+r.commit,'compare-receipt'),el('p','Source blob '+r.blob,'compare-receipt'),el('p','Repository ID '+r.repositoryId+' · '+r.license,'compare-receipt'),el('p','Import text, not declaration-dependency evidence','compare-note'));
   for(const i of r.imports)details.append(el('pre',i.text),a('Import source line '+i.line+' ↗',urls.imports));
   card.append(details);host.append(card);
  }
 }catch(e){$('fixture-status').textContent=e.message+' No selected source comparison inferred.';}
}
async function fetchFixture(){try{const r=await fetch('compare-fixture.json');if(!r.ok)throw Error();fixture=await r.json();fixtureMatches(fixture,'Real.eq_mul_of_superadditive');}catch{fixtureError=true;}renderFixture();}
function liveCard(h,gen){
 const card=el('article','','live-card');card.append(el('span','Provider source preview','compare-badge'),el('h3',h.name),el('p',h.repo+' · '+h.kind+' · '+(h.lean_toolchain??'Toolchain not reported'),'compare-note'),el('p',h.path+' : '+h.line+' · '+h.head_sha,'compare-receipt'),el('pre',h.type_sig??'Signature preview unavailable'),el('p',syntaxStatus(h)+' · Kernel evidence unknown. '+(!h.versionConfirmed?'Requested version not independently confirmed by provider metadata.':''),'compare-note'));
 const detail=el('div','','compare-detail');
 const b=button('Inspect exact header',async()=>{
  b.disabled=true;detail.replaceChildren(el('p','Retrieving exact pinned header…'));
  try{const d=await loadExactHeader(h,{signal:controller?.signal});if(gen!==requestGeneration)return;detail.replaceChildren(el('p','Complete provider source header at the same commit and snapshot.'),el('pre',d.source_header),el('p',d.elaborated_type?'Provider elaborated type (not independently replayed).':'Elaborated type unavailable; section variables may supply context.','compare-note'));if(typeof d.elaborated_type==='string')detail.append(el('pre',d.elaborated_type));}
  catch(e){if(gen===requestGeneration)detail.replaceChildren(el('p',e.message+' Exact header not inferred from preview.','compare-note'));}
  finally{if(gen===requestGeneration)b.disabled=false;}
 });
 card.append(line(b,a('Pinned source ↗',h.url),a('Library finder','../finder/?repo='+encodeURIComponent(h.repo))),detail);return card;
}
form.onsubmit=async e=>{
 e.preventDefault();controller?.abort();controller=new AbortController();const gen=++requestGeneration;
 $('live-results').replaceChildren();$('live-coverage').replaceChildren();renderFixture();
 try{
  const filter=parseComparison(currentInput());history.replaceState(null,'',updateShare());
  $('live-status').textContent='Searching exact names on demand…';const d=await compareDeclarations(filter,{signal:controller.signal});if(gen!==requestGeneration)return;
  const n=d.groups.reduce((a,g)=>a+g.hits.length,0);
  $('live-status').textContent=n+' exact pinned source matches displayed for '+d.query+' · snapshot '+d.snapshot+' · bounded, not proof of absence or uniqueness.';
  for(const r of d.responses)$('live-coverage').append(el('p',r.repo+': '+r.returned+'/'+r.limit+' provider rows; '+r.related+' other names, '+r.omitted+' invalid/unpinned/out-of-scope exact hits omitted. '+(r.capped?'Cap reached or provider reports additional rows; results may be truncated.':'No cap reached in returned rows; index coverage remains unknown.')+' Indexed '+(r.indexedAt??'unknown')+'.','compare-coverage'));
  for(const g of d.groups){const group=el('div','','compare-group'),grid=el('div','','compare-grid');group.append(el('h3',g.name+' · '+g.repositories+' distinct repositories · '+g.hits.length+' exact source identities'));for(const h of g.hits)grid.append(liveCard(h,gen));group.append(grid);$('live-results').append(group);}
  if(!n)$('live-results').append(el('p','No exact source match in this bounded response. Other indexed or unindexed declarations may exist.','compare-empty'));
 }catch(e){if(gen!==requestGeneration)return;$('live-status').textContent=e.message+' Live coverage unknown. No cross-snapshot or partial results combined.';$('live-results').replaceChildren();$('live-coverage').replaceChildren();}
};
function inputsChanged(){controller?.abort();requestGeneration++;$('live-results').replaceChildren();$('live-coverage').replaceChildren();$('live-status').textContent='Inputs changed. Live query not requested.';updateShare();}
query.addEventListener('input',()=>{inputsChanged();renderFixture();});
for(const field of [repos,version,commit])field.addEventListener('input',inputsChanged);
updateShare();fetchFixture();
