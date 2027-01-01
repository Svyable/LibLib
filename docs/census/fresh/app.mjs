// SPDX-License-Identifier: 0BSD
import {boards,readFreshSnapshot} from './model.mjs';
import {readPinnedRemoval} from '../../reuse/removal.mjs';
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const link=(text,url)=>{const a=el('a',text);a.href=url;return a};
const number=n=>n.toLocaleString('en-US');
const read=async path=>{const r=await fetch(new URL(path,import.meta.url),{cache:'no-cache'});if(!r.ok)throw Error('Evidence unavailable');return r.arrayBuffer()};
function stat(label,n){const d=el('div',undefined,'stat');d.append(el('strong',number(n)),el('span',label));return d}
export function fill(id,rows,kind){
  const target=$(id);target.replaceChildren();
  if(!rows.length){target.append(el('div','No eligible verified ranks in this pilot. Coverage is incomplete; this is not a zero-contribution finding.','empty'));return}
  for(const r of rows){
    const b=el('article',undefined,'rank'),h=el('h3');
    h.append(el('span','#'+r.rank,'ranknum'),el('span',r.label));b.append(h);
    const st=el('div',undefined,'stats');
    if(kind==='fresh')st.append(stat('Verified fresh additions',r.verifiedFresh));
    else for(const [label,k] of [['Independent accounts','independentAccounts'],['Original verified edges','verifiedEdges'],['Independent client works','independentClientWorks'],['Verified proof sites','proofSites'],['Consumer libraries','consumerLibraries'],['Cross-library consumers','crossLibraryConsumers'],['Verified chain depth','depth'],['Merged consumers','mergedConsumers']])st.append(stat(label,r[k]));
    b.append(st,el('p','Reviewed beauty: not recorded','small'));
    if(r.rows){const details=el('details');details.append(el('summary','Inspect exact evidence receipts'));for(const x of r.rows){
      const row=el('p',undefined,'small');row.append(link('Donor proof ↗',x.provider),document.createTextNode(' · '),link('Caller source ↗',x.caller),document.createTextNode(' · public exact CI '+x.publicEvidenceAt.slice(0,10)));
      if(x.attribution)row.append(document.createTextNode(' · '),link('Source author commit ↗',x.attribution.commit));
      details.append(row);
    }b.append(details)}
    target.append(b);
  }
}
async function start(){
 const [raw,surgeRaw,pilotRaw,removalRaw]=await Promise.all([read('snapshot.json'),read('../surge/cohort.json'),read('../../reuse/pilot.json'),read('../../reuse/removal.json')]);
 const {snapshot,surge}=await readFreshSnapshot(raw,surgeRaw);
 const pilot=JSON.parse(new TextDecoder().decode(pilotRaw));
 const removal=await readPinnedRemoval(pilotRaw,removalRaw);
 const b=boards(surge,snapshot,pilot,removal);
 fill('freshRepo',b.fresh.repositories,'fresh');fill('freshPeople',b.fresh.contributors,'fresh');
 fill('impactRepo',b.impact.repositories,'impact');fill('impactPeople',b.impact.contributors,'impact');
 $('status').textContent='Audited pilot only · '+b.coverage.length+' high-volume repositories checked for coverage · '+b.impact.adapted+' adapted receipts separate · '+b.impact.unallocated+' original impact edges withheld from individual credit. 2026 public events, verified retrospectively in 2027.';
 const cover=el('div',undefined,'grid');
 for(const c of b.coverage){const x=el('div',undefined,'coverage');x.append(el('strong',c.repo),el('div',number(c.reportedPaths)+' indexed paths (reported)'),el('div',c.history+' · verified fresh count unrecorded','small'));cover.append(x)}
 $('coverage').append(cover);
 const br=el('div',undefined,'grid');for(const r of b.branches){const x=el('div',undefined,'coverage');x.append(link(r.branch,r.receipt),el('strong',r.ahead+' ahead / '+r.behind+' behind'),el('span',r.declCoverage==='no-fork-only-history'?'No fork-only default history':'Compare capped at 300 returned files; no verified delta','small'));br.append(x)}$('branches').append(br);
}
start().catch(e=>{$('status').textContent='Evidence unavailable or pin mismatch. No rank displayed.';console.error(e)});
