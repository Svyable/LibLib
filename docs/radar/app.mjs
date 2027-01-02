import {isStale} from './model.mjs';
import {validateSnapshot} from './validate.mjs';
const $=id=>document.getElementById(id), slug=/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/, sha=/^[a-f0-9]{40}$/;
const valid=x=>{try{validateSnapshot(x);return true}catch{return false}};
const validSource=r=>slug.test(r?.name??'')&&(!r.head||sha.test(r.head))&&(!r.blob||sha.test(r.blob));
function element(tag,text,cls){const e=document.createElement(tag);if(text!==null)e.textContent=text;if(cls)e.className=cls;return e;}
function link(text,url){const a=element('a',text);a.href=url;return a;}
const root='https://github.com/';
function render(s,origin,live=false){
 const now=new Date().toISOString(), stale=isStale(s.observedAt,now);
 $('freshness').textContent=(stale?'Stale snapshot · ':'Last observation · ')+s.observedAt;
 const pollState=live&&s.poll?.kind==='github-rest'?(stale?'Last scheduled poll is stale':s.poll.blocked?'Public API poll recorded with errors':'Public API poll recorded'):'No live poll receipt observed';
 $('origin').textContent=origin+' · '+pollState+' · target interval 15 minutes; schedules can be delayed. Source revisions, not verified proofs.';
 $('inventory').textContent='Public Svyable inventory: '+s.inventory.repositories.length+' observed records · '+(s.inventory.complete?'page traversal complete (not an atomic census)':'incomplete')+(s.inventory.error?' · '+s.inventory.error:'');
 $('sources').replaceChildren();$('events').replaceChildren();
 for(const r of s.sources.filter(validSource)){
  const card=element('article',null),h=element('h3',null);h.append(link(r.name,root+r.name));card.append(h);
  const current=r.status==='observed'&&!isStale(r.lastChecked,now);
  card.append(element('span',current?'Observed':r.status==='partial'?'Partial':'Stale / unknown','pill'+(current?'':' warn')));
  const head=element('p','Head: ');if(r.head)head.append(link(r.head.slice(0,12),root+r.name+'/commit/'+r.head));else head.append('unknown');card.append(head);
  const file=element('p','Source: ');if(r.blob&&r.head&&['history.md','lake-manifest.json','README.md'].includes(r.path))file.append(link(r.path+' · '+r.blob.slice(0,12),root+r.name+'/blob/'+r.head+'/'+r.path));else file.append('unknown');card.append(file);
  if(sha.test(r.catalogBlob??'')&&r.head){const catalog=element('p','Catalog: ');catalog.append(link('CONTENTS.md · '+r.catalogBlob.slice(0,12),root+r.name+'/blob/'+r.head+'/CONTENTS.md'));card.append(catalog);}
  card.append(element('p','Last successful check: '+(r.lastChecked??'none')));
  if(r.error)card.append(element('p','Observation note: '+r.error));
  $('sources').append(card);
 }
 for(const e of s.events.slice(0,100)){
  if(!slug.test(e.name??'')||!['head-observed','publisher-manifest-change','manifest-revision','readme-revision','public-inventory-discovery'].includes(e.kind)) continue;
  const row=element('div',null,'event');
  row.append(link(e.name,root+e.name+(sha.test(e.head??'')?'/commit/'+e.head:'')),document.createTextNode(' · '+e.kind.replaceAll('-',' ')),element('span',e.observedAt));
  $('events').append(row);
 }
 if(!$('events').children.length)$('events').append(element('p','No new revisions recorded in this snapshot.'));
}
async function read(url){const response=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(6000)});if(!response.ok)throw Error('HTTP '+response.status);const data=await response.json();if(!valid(data))throw Error('Invalid snapshot');return data;}
try{
 const fallback=await read('./snapshot.json');
 // Only this public branch; no browser credential, no third-party code.
 let live=null;try{live=await read('https://raw.githubusercontent.com/Svyable/LibLib/radar-observations/docs/radar/live.json')}catch{}
 if(live&&Date.parse(live.observedAt)>=Date.parse(fallback.observedAt)&&Date.parse(live.observedAt)<=Date.now())render(live,'Public radar data branch',true);
 else render(fallback,'Frozen fallback (live observation unavailable or older)');
}catch{
 $('freshness').textContent='Observation data unavailable';
 $('origin').textContent='No successful fetch; absence of data is not absence of source changes.';
}
