// SPDX-License-Identifier: 0BSD
import {localClaims,declarationEvidence} from '../claims/links.mjs';
import {searchDeclarations,exactDeclaration,moduleHeaders,syntaxStatus,reuseMatches} from './model.mjs';
const $=id=>document.getElementById(id);
const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const a=(title,href)=>Object.assign(el('a',title),{href});
const button=(title,fn)=>{const b=el('button',title);b.type='button';b.onclick=fn;return b};
const line=(...nodes)=>{const n=el('div');n.className='line';n.append(...nodes);return n};
const code=s=>el('pre',s);
const status=(h)=>syntaxStatus(h)+' · Transitive / kernel evidence: unknown from this scan.';
let current=null,abort=null;
const q=new URLSearchParams(location.search);
for(const k of ['q','repo','commit'])$(k).value=q.get(k)??'';
for(const k of ['theorem','lemma','def','abbrev','structure','class','inductive','axiom','opaque','instance'])$('kind').add(new Option(k,k));
$('kind').value=q.get('kind')??'';if(q.get('sorry_free')==='false')$('sorryFree').checked=false;
$('poisson').onclick=()=>{$('q').value='"poisson_variance_eq"';$('repo').value='matheconlib/matheconlib';$('commit').value='';$('q').focus()};
$('sven').onclick=()=>{$('repo').value='Svyable/matheconlib';$('commit').value='';$('q').focus()};
function refreshClaims(){
 const q=$('q').value, repo=$('repo').value;
 if(!q.trim()&&!repo.trim()){$('claimMatches').replaceChildren();return}
 localClaims($('claimMatches'),q,repo,$('commit').value.trim());
}
for(const k of ['q','repo','commit'])$(k).addEventListener('input',refreshClaims);
for(const k of ['poisson','sven'])$(k).addEventListener('click',refreshClaims);
refreshClaims();
const pilot=fetch('../reuse/pilot.json').then(r=>{if(!r.ok)throw Error();return r.json()});
pilot.catch(()=>{});
function receipt(h){
 const box=el('div');box.append(el('p',h.repo+' · '+h.kind+' · '+h.path+' : '+h.line),el('p','Commit '+h.head_sha+' · Snapshot '+h.snapshot_id),el('p',(h.lean_toolchain??'Toolchain unknown')+' · '+(h.module??'Module unavailable')+(h.module_inferred?' (path-inferred)':'')),el('p',status(h)),line(a('Pinned source ↗',h.url),a('Library finder','../finder/?repo='+encodeURIComponent(h.repo))));
 return box;
}
async function renderReuse(h,container){
 try{const rows=reuseMatches(await pilot,h);if(current!==h)return;container.replaceChildren(el('h3','Documented declaration reuse'),el('p','Not a global reverse-dependency index. Matching names and modules at a different revision remain historical observations.'));
 if(!rows.length){container.append(el('p','No matching receipt in this bounded reuse pilot; other use is unknown.'));return}
 for(const {client,edge,verification,exactPin} of rows){let p=el('article');p.append(el('h4','#'+client.number+' · '+client.actor.login),el('p',exactPin?'Exact definition revision matches selected pin.':'Historical source observation; this search pin differs.'),el('p',edge.matchMethod+' · '+edge.clientSite),line(a('Provider definition ↗',edge.definition.url),a('Resolved client definition ↗',edge.resolvedDefinition.url),a('Invocation ↗',edge.use.url)),line(a('Provider contributor profile','../profiles/?id='+edge.provider.actor.id),a('Client contributor profile','../profiles/?id='+client.actor.id),a('Reuse ledger','../reuse/')));if(verification?.upstreamCI)p.append(line(a('Recorded CI ↗',verification.upstreamCI),el('small','CI receipt is not independent proof-term extraction.')));container.append(p)}
 }catch{container.replaceChildren(el('p','Reuse evidence unavailable. No downstream count inferred.'))}
}
async function select(h){
 current=h;$('detail').hidden=false;$('detailTitle').textContent=h.name;$('detailTitle').focus();$('receipt').replaceChildren(receipt(h));$('header').replaceChildren();$('module').replaceChildren();$('reuse').replaceChildren();$('detailStatus').textContent='Retrieving exact pinned header…';
 renderReuse(h,$('reuse'));declarationEvidence($('claimDetail'),h);
 const pane=$('module');
 async function page(cursor=null){
  if(current!==h)return;pane.replaceChildren(el('p','Reading module headers at selected pin…'));
  try{const d=await moduleHeaders(h,cursor);if(current!==h)return;pane.replaceChildren(el('h3','Module headers at the same pin'),el('p',status(d)+' · '+(d.axiom_count??'Unknown')+' source axiom declarations (file scan, not theorem dependency axioms).'));
   for(const row of d.declarations){const item=el('article');item.append(el('strong',row.qualified_name??row.name??'Unknown name'),el('p',row.kind+' · line '+row.line));if(row.header_status==='complete'&&typeof row.signature==='string')item.append(code(row.signature));else item.append(el('p','Name-only preview; complete header unavailable.'));pane.append(item)}
   if(d.truncated)pane.append(button('Next module headers',()=>page(d.next_cursor)));
   if(cursor)pane.append(button('Restart module headers',()=>page(null)));
  }catch(e){if(current===h)pane.replaceChildren(el('p',e.message),button('Retry module headers',()=>page(cursor)))}
 }
 pane.append(button('Browse same-pin module headers',()=>page()));
 try{const d=await exactDeclaration(h);if(current!==h)return;$('detailStatus').textContent='Complete provider-reported source header at the selected pin.';$('header').append(code(d.source_header),el('p',d.elaborated_type===null?'Elaborated type unavailable. Section variables may supply implicit context.':'Provider returned an elaborated type; independent replay not performed.'));if(typeof d.elaborated_type==='string')$('header').append(code(d.elaborated_type))}
 catch(e){if(current===h)$('detailStatus').textContent=e.message+' The search preview is not an exact-header substitute.'}
}
$('search').onsubmit=async e=>{
 e.preventDefault();refreshClaims();abort?.abort();const controller=new AbortController();abort=controller;current=null;$('detail').hidden=true;$('results').replaceChildren();$('status').textContent='Searching the public index…';
 const args={q:$('q').value,repo:$('repo').value,commit:$('commit').value,kind:$('kind').value,sorryFree:$('sorryFree').checked};
 const params=new URLSearchParams();for(const k of ['q','repo','commit','kind'])if(args[k])params.set(k,args[k]);if(!args.sorryFree)params.set('sorry_free','false');history.replaceState(null,'','?'+params);
 try{const d=await searchDeclarations(args,{signal:controller.signal});if(abort!==controller)return;$('status').textContent=d.hits.length+' pinned matches displayed · '+d.omitted+' unpinned/out-of-scope omitted · snapshot '+d.snapshot+' · indexed '+(d.indexedAt??'unknown')+'. Results capped; zero is not proof of absence.';
  for(const h of d.hits){let card=el('article');card.append(el('h3',h.name),el('p',h.repo+' · '+h.kind+' · '+h.path),el('p',status(h)),code(h.type_sig??'Signature preview unavailable'),line(button('Inspect exact header',()=>select(h)),a('Pinned source ↗',h.url)));$('results').append(card)}
 }catch(e){if(abort===controller)$('status').textContent=e.message+' No live results inferred.'}
};
const src='https://github.com/matheconlib/matheconlib/blob/';
const donor='cc63a08afeee1a651b3767ba38ff1691dbdc8803/MathEconLib/Optimization/FiniteLP.lean';
const client='f674bcdf21e71ef493ebe4bb6996ed9128f495b1/MathEconLibExamples/Process/MaterialBalance.lean';
for(const [name,def,use] of [['strong_mixed',266,137],['eq_iff_complementary_slackness_mixed',251,138]]){
 let card=el('article');card.append(el('strong',name),el('p','Source-visible invocation · provider file blob a66d1623c69177d421745c5bafa07616261a746d, independently checked at donor/base/client pins.'),line(a('Provider definition ↗',src+donor+'#L'+def),a('Bo’s client invocation ↗',src+client+'#L'+use),a('Provider PR #1361','https://github.com/matheconlib/matheconlib/pull/1361'),a('Client PR #1453','https://github.com/matheconlib/matheconlib/pull/1453')),line(a('Svyable profile','../profiles/?id=129682319'),a('Bo profile','../profiles/?id=1121490'),a('Contribution graph','../contribution-graph/?id=129682319')));$('case').append(card)
}
