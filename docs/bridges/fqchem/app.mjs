// SPDX-License-Identifier: 0BSD
import {validate,RELATIONS,reviewLabel,nodeURL,atlasURL,classifyEdge} from './model.mjs';
const $=id=>document.getElementById(id),el=(tag,text='',cls='')=>Object.assign(document.createElement(tag),{textContent:text,className:cls});
const link=(text,href)=>Object.assign(el('a',text),{href});
const params=new URLSearchParams(location.search);
let d,selected=params.get('node')||'library-1311';
const short=n=>n.name.split('.').at(-1);
const num=n=>n.toLocaleString('en-US');
function paperLinks(ids){const p=el('p');for(const id of ids){if(p.childNodes.length)p.append(document.createTextNode(' · '));p.append(link(d.papers[id].authors,id));}return p;}
function selectNode(id){selected=id;const url=new URL(location.href);url.searchParams.set('node',id);history.replaceState(null,'',url);render();if(innerWidth<700)$('detail').scrollIntoView({block:'start'});}
function overview(){
 const c=d.corpus;
 for(const [label,count] of [['Core graph nodes',c.library.nodes],['Integration graph nodes',c.integration.nodes],['Unique literature mappings',c.uniqueMappedDeclarations],['Original references',c.distinctPublications],['Published results still incomplete',c.publishedIncomplete],['Literature hypotheses',c.literatureHypotheses]]){const row=el('div','','set');row.append(el('span',label),el('b',num(count)));$('matrix').append(row);}
 $('coverage').textContent='Core '+num(c.library.direct)+' direct / '+num(c.library.via)+' via; integration '+num(c.integration.direct)+' direct / '+num(c.integration.via)+' via. Envelope counts can overlap; '+c.sourceCitationOnly+' citation-only mappings at this exact snapshot.';
 $('scope').textContent=d.nodes.length+' selected source declarations · '+d.edges.length+' selected edges · '+d.targets.length+' unfinished targets. No new proof or rank credit.';
 const p=d.provider,git='https://github.com/'+p.repo;
 $('pins').append(link('Source '+p.sourceRevision.slice(0,12),git+'/tree/'+p.sourceRevision),document.createTextNode(' · '),link('Published atlas '+p.atlasRevision.slice(0,12),git+'/tree/'+p.atlasRevision+'/docs/theorems'),document.createTextNode(' · '),link('Donor workflow '+p.run,git+'/actions/runs/'+p.run),document.createTextNode(' · paper coverage job skipped; paper mappings are not independently verified. Toolchains: '+p.toolchains.join(' / ')+'.'));
 for(const [k,v] of Object.entries(RELATIONS)){$('relation').append(Object.assign(el('option',v),{value:k}));}
 for(const t of d.targets){const card=el('article','','red-target');card.append(el('div',t.kind==='literature-hypothesis'?'Literature hypothesis':'Published result · incomplete Lean formalization','label'),el('h3',t.title),el('p',t.summary),el('p',t.locator),paperLinks(t.papers),link('Original atlas target ↗','https://fqchem.matterlab.ca/#paper/'+t.id));
  if(t.source){const url='https://github.com/'+t.source.repo+'/blob/'+t.source.revision+'/'+t.source.path+'#L'+t.source.line;card.append(el('p','Formal proposition — not a proof'),link(t.statement,url));}
  else card.append(el('p','No exact Lean statement pointer in this target record.'));
  $('targets').append(card);
 }
}
function render(){
 const q=$('q').value.trim().toLowerCase(),rel=$('relation').value,bound=$('boundary').value;
 const rows=d.nodes.filter(n=>(!q||[n.name,n.summary,...n.papers.map(p=>d.papers[p].title)].join(' ').toLowerCase().includes(q))&&(!rel||n.relation===rel)&&(!bound||(bound==='external')===n.external));
 $('list').replaceChildren();$('detail').replaceChildren();$('context').textContent=rows.length+' of '+d.nodes.length+' selected declarations';
 if(!rows.length){$('detail').append(el('p','No matching sample declarations. Search the full original atlas for broader coverage.'));return;}
 if(!rows.some(n=>n.id===selected))selected=rows[0].id;
 for(const n of rows){const a=link(short(n),'?node='+encodeURIComponent(n.id));a.className='entry';a.prepend(el('span',RELATIONS[n.relation]));if(n.id===selected)a.setAttribute('aria-current','true');a.addEventListener('click',e=>{e.preventDefault();selectNode(n.id)});$('list').append(a);}
 const n=rows.find(n=>n.id===selected),detail=$('detail');
 detail.append(el('div',RELATIONS[n.relation],'label'),el('h2',short(n)),el('code',n.name),el('p',n.summary),el('p',reviewLabel(n.relation),'scope-note'));
 detail.append(el('span',n.external?'External theorem reference':'Local theorem','sample-chip'),el('span',n.private?'Private source lemma':'Public declaration','sample-chip'));
 detail.append(paperLinks(n.papers),link('Pinned Lean source ↗',nodeURL(n)),document.createTextNode(' · '),link('Original atlas inspector ↗',atlasURL(n)));
 const edges=d.edges.filter(e=>e.to===n.id);detail.append(el('h3','Displayed prerequisites'),el('p',edges.length+' of '+n.dependencyCount+' recorded prerequisites in this sample.'));
 const list=el('ul','','edge-list');
 for(const e of edges){const a=d.nodes.find(x=>x.id===e.from),kind=classifyEdge(e,d.nodes),li=el('li'),body=el('div'),anchor=link(short(a),'?node='+encodeURIComponent(a.id));anchor.addEventListener('click',ev=>{ev.preventDefault();$('q').value='';$('relation').value='';$('boundary').value='';selectNode(a.id)});body.append(anchor,el('small',kind.label+' · '+kind.boundary));li.append(el('span','','arrow '+(e.kind==='via'?'via':'')),body);list.append(li);}
 detail.append(list);
 if(n.dependencyCount>edges.length)detail.append(el('p','Other prerequisites are omitted here; open the original atlas to inspect the full graph.'));
 if(n.external)detail.append(el('p','This is an external constant reference reported by the donor, not an independently verified adoption receipt.'));
}
try{const r=await fetch('snapshot.json');if(!r.ok)throw Error('snapshot unavailable');d=validate(await r.json());overview();$('explore').hidden=false;$('open').hidden=false;render();$('filters').addEventListener('input',render);$('filters').addEventListener('submit',e=>e.preventDefault());}catch(e){$('error').hidden=false;$('error').textContent='Evidence unavailable or inconsistent: '+e.message;$('scope').textContent='No claims displayed.';}
