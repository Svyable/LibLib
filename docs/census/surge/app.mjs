// SPDX-License-Identifier: 0BSD
import {summarize,selectRows} from './model.mjs';
const $=id=>document.getElementById(id),fmt=n=>n.toLocaleString('en-US');
const el=(tag,t='',cls='')=>{const e=document.createElement(tag);e.textContent=t;e.className=cls;return e};
const link=(t,url)=>{const a=el('a',t);a.href=url;return a};
const repoURL=r=>'https://github.com/'+r.repo;
const pathURL=(repo,head,path)=>'https://github.com/'+repo+'/blob/'+head+'/'+path.split('/').map(encodeURIComponent).join('/');
async function main(){
 const response=await fetch('cohort.json');if(!response.ok)throw Error('Pinned observation unavailable.');
 const d=await response.json(),s=summarize(d);const percent=(100*s.total/s.denominator).toFixed(2);
 $('share').textContent=percent+'%';$('totals').textContent=fmt(s.total)+' of '+fmt(s.denominator)+' indexed .lean path observations; '+fmt(s.other)+' outside these selected ten.';
 $('bar').style.width=percent+'%';$('stamp').textContent='Provider snapshot: '+d.provider.snapshot+' · Current GitHub metadata observed: '+d.records[0].metadata.observedAt;
 $('tracked').textContent=s.tracked+' / 10';$('surveyed').textContent=s.surveyed+' / 10';$('paths').textContent=fmt(s.total);
 $('blobs').textContent=fmt(s.observedBlobs)+' distinct';$('samples').textContent='Only '+s.observedPaths+' directly sampled paths; '+s.repeatedPaths+' repeated path occurrences.';
 $('duplicates').textContent=s.duplicateGroups.length+' byte-identical cross-path groups in '+s.observedPaths+' sampled paths.';
 for(const g of s.duplicateGroups){const a=el('article');a.append(el('b','Blob '+g.blob));const l=el('div','','links');for(const row of g.rows)l.append(link(row.repo+' / '+row.path,pathURL(row.repo,row.head,row.path)));a.append(l);$('groups').append(a)}
 const params=new URLSearchParams(location.search);
 $('query').value=params.get('q')||'';if([...$('filter').options].some(o=>o.value===params.get('filter')))$('filter').value=params.get('filter');
 function render(){
  const rows=selectRows(d,$('query').value,$('filter').value),root=$('rows');root.replaceChildren();$('shown').textContent=rows.length+' of 10 repositories';
  for(const r of rows){
   const a=el('article'),h=el('div','','row-head'),title=el('h3');title.append(link(r.repo,repoURL(r)));h.append(title,el('strong',fmt(r.reportedPaths)));a.append(h);
   const bar=el('div','','row-bar'),fill=el('div');fill.style.width=(100*r.reportedPaths/d.records[0].reportedPaths)+'%';bar.setAttribute('aria-hidden','true');bar.append(fill);a.append(bar);
   a.append(el('p',(r.tracked?'Tracked registry':'Not tracked')+' · '+(r.surveyed?'Dated census present':'Not in dated census')+' · dynamic discovery unknown · '+(r.metadata.fork?'GitHub fork':'Not marked fork')+' · '+(r.providerExactGitHistory?'Provider exact-history flag true':'Provider exact-history flag false'),'badge-line'));
   const l=el('div','','links');l.append(link('Observed source '+r.metadata.head.slice(0,9),repoURL(r)+'/tree/'+r.metadata.head),link('LibLib finder →','../../finder/?repo='+encodeURIComponent(r.repo)));a.append(l);
   const count=r.samples.reduce((n,v)=>n+v.paths.length,0),detail=el('details');detail.append(el('summary',count+' sampled direct .lean path'+(count===1?'':'s')+' · full unique count unknown'));
   detail.append(el('p','Canonical GitHub ID '+r.githubId+' · default branch '+r.metadata.defaultBranch+' · license metadata '+(r.metadata.license??'unknown')+' · observed '+r.metadata.observedAt));
   for(const dir of r.samples){detail.append(el('p','Directory '+(dir.directory||'/')+': '+dir.listingCount+' listed entries; '+dir.paths.length+' sampled direct .lean file(s).'));for(const p of dir.paths){const line=el('p');line.append(link(p.path,pathURL(r.repo,r.metadata.head,p.path)),el('span',' · '+p.blob));detail.append(line)}}
   detail.append(el('p','Next: bounded exact manifest comparison; verified declaration and independent adoption totals unknown.'));a.append(detail);root.append(a);
  }
  const url=new URL(location.href);for(const [k,v] of [['q',$('query').value],['filter',$('filter').value]]){if(v&&v!=='all')url.searchParams.set(k,v);else url.searchParams.delete(k)}history.replaceState(null,'',url);
 }
 $('query').addEventListener('input',render);$('filter').addEventListener('change',render);render();$('dashboard').hidden=false;$('loading').hidden=true;
}
main().catch(e=>{$('dashboard').hidden=true;$('loading').hidden=true;$('error').hidden=false;$('error').textContent='No evidence counts shown: '+e.message});
