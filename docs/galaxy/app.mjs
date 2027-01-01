// SPDX-License-Identifier: 0BSD
import {galaxy,mergeLabel,filterRows} from './model.mjs';
import {createGalaxyMap} from './stars.mjs';
const $=id=>document.getElementById(id);
const fmt=n=>n.toLocaleString('en-US');
const el=(tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;e.className=cls;return e};
const box=(...children)=>{const e=el('div');e.append(...children);return e};
const link=(label,href)=>{const a=el('a',label);a.href=href;return a};
const date=s=>s?String(s).slice(0,10):'Not available';
const load=async path=>{const r=await fetch(path);if(!r.ok)throw Error('Source unavailable');return r.json()};
const p=new URLSearchParams(location.search),id=Number(p.get('id')),host=$('result');
const modes=[['all','All libraries'],['merged','Primary landings'],['targets','No primary landing observed'],
  ['forks','Fork tracks'],['owned','Owned Lean inventory'],['reuse','Independent reuse sample']];
function field(label,content,cls=''){
  const e=box(el('span',label,'label'),typeof content==='string'?el('strong',content):content);e.className='cell '+cls;return e;
}
function render(d,a){
  document.title=a.login+' Galaxy · LibLib';
  const title=el('h2',a.login+' Galaxy'), intro=el('p','Accepted merge receipts · '+date(d.at)+
    ' · '+fmt(d.counts.complete)+' of '+fmt(d.counts.tracked)+' tracked histories complete.');
  const summary=box(...[[d.counts.primary,'Primary merges'],[d.counts.primaryRepos,'Primary libraries'],[d.counts.outsidePrimary,'Outside namespace primary'],
    [d.counts.fork,'Fork merges'],[d.counts.owned,'Observed owned Lean projects']].map(([n,l])=>field(l,fmt(n))));
  summary.className='summary';
  const actions=box(link('Full contributor profile →','../profiles/?id='+id),link('Repository inventory →','../profiles/?id='+id+'&tab=repositories'),
    link('External submissions (where enrolled) →','../profiles/?id='+id+'&tab=submissions'),
    link('Reuse evidence →','../reuse/'));
  actions.className='actions';
  const note=el('p','Counts are separate evidence lanes, not a new reputation score. Primary includes owned nonfork and external tracked destinations; outside namespace is not an ownership test. Zero means no accepted merge observed in a complete tracked history; Unknown means incomplete coverage. A dash means the lane does not apply or has no observation. Ranks use all positive primary authors and ties share a place. GigaLean and owned file totals are repository metadata, not individual proof credit.');
  note.className='note';
  const coverage=el('p','GigaLean metadata: '+date(d.gigaAt)+' · Owned Lean inventory: '+date(d.inventoryAt)+
    (d.inventoryAt?(d.inventoryComplete?' (complete scan scope)':' (partial scan)'):' (not enrolled)'));
  coverage.className='muted';
  const filter=el('input');filter.type='search';filter.id='library-filter';filter.placeholder='Search libraries (e.g. MathFinLib)';
  filter.setAttribute('aria-label','Filter libraries');filter.value=p.get('q')||'';
  const select=el('select');select.id='mode';select.setAttribute('aria-label','Evidence lane');
  for(const [value,label] of modes){const option=el('option',label);option.value=value;select.append(option);}
  if(modes.some(([v])=>v===p.get('mode')))select.value=p.get('mode');
  const controls=box(filter,select);controls.className='controls';
  const map=createGalaxyMap(d,a,select.value==='forks'?'fork':'primary');
  const result=el('div'),pager=el('div');pager.className='pager';
  let page=0;
  function draw(){
    const rows=filterRows(d.all,filter.value,select.value),width=24,first=page*width;
    const params=new URLSearchParams({id:String(id)});
    if(filter.value)params.set('q',filter.value);
    if(select.value!=='all')params.set('mode',select.value);
    history.replaceState({},'', '?'+params);
    map.update(rows,{filtered:!!filter.value.trim(),mode:select.value});
    result.replaceChildren();
    for(const r of rows.slice(first,first+width)){
      const card=el('article','','card');card.dataset.repo=r.repo.toLowerCase();
      const identity=box(link(r.name||r.repo,'https://github.com/'+r.repo),el('small',r.repo),el('small',r.role?r.role+' · '+r.status:'Not in merge tracking'));
      identity.className='identity';
      const primary=field('Primary merges',mergeLabel(r,'primary'),'primary '+(r.primary?'positive':''));
      const fork=field('Fork merges',mergeLabel(r,'fork'),'fork '+(r.fork?'positive':''));
      const rank=field('Library primary rank',r.rank?.place?'#'+fmt(r.rank.place)+' of '+fmt(r.rank.size):r.complete&&r.role==='primary'?'Unranked ('+fmt(r.history.authors)+' authors)':'—');
      const owned=field('Owned Lean files',r.owned?link(fmt(r.owned.files),'https://github.com/'+r.repo+'/tree/'+r.owned.sha):'—');
      const giga=field('GigaLean declarations',r.giga?fmt(r.giga.decls):'—');
      const reuse=field('Independent reuse sample',r.reuse.length?fmt(r.reuse.filter(c=>c.merged).length)+' landed / '+fmt(r.reuse.length)+' observed':'—');
      if(r.reuse.length)reuse.append(el('small','Sample '+date(r.reuse.map(c=>c.at).sort().at(-1))),...r.reuse.slice(0,3).map(c=>link('#'+c.number,c.url)));
      if(r.events.length)identity.append(link('Accepted PR receipts →','../profiles/?id='+id+'&tab=activity&repo='+encodeURIComponent(r.repo)+'#receipts'));
      if(r.history?.receipts!==null&&r.history?.receipts!==undefined)identity.append(el('small',fmt(r.history.receipts)+' history receipts'));
      card.append(identity,primary,fork,rank,owned,giga,reuse);result.append(card);
    }
    if(!rows.length)result.append(el('p','No libraries match this selection. Try another filter.'));
    const previous=el('button','Previous'),next=el('button','Next');
    previous.disabled=page===0;next.disabled=first+width>=rows.length;
    previous.onclick=()=>{page--;draw()};next.onclick=()=>{page++;draw()};
    pager.replaceChildren(previous,el('span',rows.length?fmt(first+1)+'–'+fmt(Math.min(first+width,rows.length))+' of '+fmt(rows.length):'0 libraries'),next);
  }
  filter.oninput=select.onchange=()=>{page=0;draw()};
  const tableTitle=el('h3','Library evidence ledger','ledger-title');
  host.replaceChildren(title,intro,summary,controls,map.section,actions,note,coverage,tableTitle,pager,result);draw();
}
if(Number.isSafeInteger(id)&&id>0){
  $('id').value=String(id);host.replaceChildren(el('p','Loading accepted contribution records…'));
  Promise.all([load('../profiles/index.json'),load('../profiles/data/'+id%64+'.json'),load('../registry.json')])
    .then(([directory,shard,registry])=>{
      const a=shard[id];if(!a)throw Error('Account not found in the observed profile directory');
      render(galaxy(directory,a,registry),a);
    }).catch(e=>host.replaceChildren(el('p',e.message+'. No counts inferred.','error')));
}
