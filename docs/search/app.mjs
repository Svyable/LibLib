// SPDX-License-Identifier: 0BSD
import {loadGraph,forRegistration,href} from '../claims/model.mjs';
let evidence=[];
import {major, nameOf, fold, compareText} from './order.mjs';
import {fmt, loadProjects, selectProjects, slugKey, sourceUrl} from './catalog.mjs';
import {summarize, exactRecordURL} from '../registrations/model.mjs';
import {validateCatalog, searchCatalog} from '../registrations/catalog.mjs';
import {validDeclarationProjects,flattenProjects} from './partitions.mjs';
import {combineDeclarationBundles} from './native.mjs';
import {isGln,bridgeNote,bridgeHints} from './bridge-links.mjs';

const $=id=>document.getElementById(id);
const suggestBridges=bridgeHints($('bridgeHint'));
const node=(tag,txt,cls)=>{
  const el=document.createElement(tag);
  if(txt!=null)el.textContent=txt;
  if(cls)el.className=cls;
  return el;
};
function link(label,href,cls) {
  const a=node('a',label,cls);
  a.href=href;
  return a;
}
const URLfor=options=>{
  const query=new URLSearchParams();
  for (const [key,value] of Object.entries(options)) if(value)query.set(key,value);
  return './?'+query;
};
const json=async file=>{
  const res=await fetch(file);
  if(!res.ok)throw Error('Missing data for '+file);
  return res.json();
};
const inputs=['q','only','topic','sort','kind','scope'];
const tabs=['projects','modules','declarations','palomar'];
const size=20, savedKey='liblib:projects:v1';
const labels={projects:'Project, owner or topic',modules:'Module or file path',declarations:'Declaration name or path',palomar:'Title, author, ID or repository'};
const [mathlib,physlib,mel,tau]=major.map(r=>r[0]);
const examples={
  projects:[['MEL','MEL'],['Topology','topology'],['Langlands-lib','Langlands-lib'],['Svyable','Svyable']],
  modules:[['Mathlib · HahnBanach','HahnBanach',mathlib],['Physlib · EulerLagrange','EulerLagrange',physlib],
    ['MEL · WinnersCurse','WinnersCurse',mel],['Tau Ceti · LatticeTopology','LatticeTopology',tau]],
  declarations:[['Mathlib · map_add','map_add',mathlib],['Physlib · Euler–Lagrange','euler_lagrange_varGradient',physlib],
    ['MEL · Affiliation','mul_sup_inf_eq',mel]],
  palomar:[['Erdős 460','Erdos 460'],['Erdős 514','Erdos 514'],['Formal Conjectures','formal-conjectures'],['Svyable','Svyable']]
};
let projects=[],lookup=new Map(),modules=[],decls=[],locks=new Set(),registrations=[],dataReady=false;
let tab='projects',page=0,selected='',serial=0,worker,delay,saved=new Set(),kinds=[];
let sourceRev='',dates={},failures=new Set(),palomarCatalog=null,palomarLoad=null,declCoverage=null,nativeProjects=[],nativeUnavailable=false;
function loadPalomar(){
  if(!palomarLoad)palomarLoad=json('../registrations/catalog.json').then(validateCatalog).catch(()=>null);
  return palomarLoad;
}
try{const values=JSON.parse(localStorage.getItem(savedKey)); if(Array.isArray(values))saved=new Set(values)}catch{}
function state() {
  return {tab,q:$('q').value,repo:tab==='projects'?selected:$('scope').value,
    only:$('only').value,topic:$('topic').value,sort:$('sort').value==='balanced'?'':$('sort').value,
    kind:$('kind').value,page:page?page+1:''};
}
function reflect() {history.replaceState(null,'',URLfor(state()));}
function status(text) {$('status').textContent=text;}
function message(text) {
  $('pager').hidden=true;
  $('rows').replaceChildren(node('p',text,'sub'));
}
function options(field,groups) {
  const el=$(field);
  const list=[];
  for(const [title,entries] of groups) {
    const group=node('optgroup');group.label=title;
    for(const [key,label] of entries)group.append(new Option(label,key));
    if(entries.length)list.push(group);
  }
  el.replaceChildren(new Option('All indexed projects',''),...list);
}
function updateKinds(types,selectedKind) {
  const value=selectedKind??$('kind').value;
  kinds=types;
  $('kind').replaceChildren(new Option('All kinds',''),...types.map(v=>new Option(v,v)));
  $('kind').value=types.includes(value)?value:'';
}
function route() {
  if(!dataReady)return;
  clearTimeout(delay);serial++;
  const args=new URL(location.href).searchParams;
  tab=tabs.includes(args.get('tab'))?args.get('tab'):'projects';
  selected=tab==='projects'?slugKey(args.get('repo')||''):'';
  const projectMode=tab==='projects', itemMode=tab==='modules'||tab==='declarations';
  const data=tab==='modules'?modules:decls;
  const valid=field=>Array.from($(field).options).some(o=>o.value===args.get(field));
  const repo=args.get('repo')||'';
  $('q').value=(args.get('q')||'').slice(0,180);
  $('q').placeholder=labels[tab];
  $('q').setAttribute('aria-label',labels[tab]);
  for(const id of ['topic','only','sort']) {
    $(id+'Field').hidden=!projectMode;
    $(id).value=projectMode&&valid(id)?args.get(id):id==='sort'?'balanced':'';
  }
  $('scopeField').hidden=!itemMode;
  $('kindField').hidden=tab!=='declarations';
  const ordered=data.map(p=>[p.repo,nameOf(p.repo)]);
  const quick=ordered.filter(([slug])=>major.some(([v])=>slug===v));
  options('scope',[['Featured',quick],['More projects',ordered.filter(p=>!quick.includes(p)).sort((a,b)=>compareText(a[0].toLowerCase(),b[0].toLowerCase()))]]);
  $('scope').value=itemMode?data.find(i=>slugKey(i.repo)===slugKey(repo))?.repo||'':'';
  const kind=tab==='declarations'?args.get('kind')||'':'';
  updateKinds(kind?[kind]:[],kind);
  const rowCap=itemMode?data.filter(p=>!$('scope').value||p.repo===$('scope').value)
    .reduce((n,p)=>n+p.count,0):0;
  const pageCap=itemMode?Math.max(0,Math.ceil(rowCap/size)-1):15000;
  page=Math.max(0,Math.min(pageCap,Math.floor(Number(args.get('page'))||1)-1));
  for(const a of $('tabs').children) {
    if(a.dataset.tab===tab)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
    a.href=URLfor({tab:a.dataset.tab});
  }
  $('examples').replaceChildren(node('span','Try'),...examples[tab].map(([label,q,repo])=>link(label,URLfor({tab,q,repo}))));
  document.title=(lookup.get(selected)?.name||$('tabs').querySelector('[aria-current]').textContent)+' · Lean Search · LibLib';
  if (itemMode && repo && !$('scope').value) {
    suggestBridges('');
    status('This project has no local '+tab+' index.');
    message('Choose another project or use the full index link below.');
    $('scopeNote').replaceChildren(link('Browse GigaLean ↗','https://gigalean.org/'));
    showDetail(lookup.get(slugKey(repo)));
    return;
  }
  render();
}
function saveButton(p) {
  const b=node('button',null,'star');
  const refresh=()=>{
    const has=saved.has(p.id);
    b.setAttribute('aria-pressed',String(has));
    b.setAttribute('aria-label',(has?'Unsave ':'Save ')+p.repo);
    b.title=has?'Remove from saved projects':'Save on this device';
    b.textContent=has?'★':'☆';
  };
  b.onclick=()=>{
    if(saved.has(p.id))saved.delete(p.id);else saved.add(p.id);
    refresh();
    let persisted=true;
    try{localStorage.setItem(savedKey,JSON.stringify([...saved]))}catch{persisted=false}
    if($('only').value==='saved')render();
    if(!persisted)status('Saved for this visit only. Device storage is unavailable.');
  };
  refresh();
  return b;
}
function metric(value,label) {
  const m=node('div');m.append(node('strong',fmt(value)),label);return m;
}
const clearSelected=()=>{selected='';page=0;reflect();render();};
function showDetail(p) {
  const box=$('detail');
  box.replaceChildren();
  box.parentElement.classList.toggle('selected',!!p && tab==='projects');
  if(!p){
    box.append(node('p','Quick access','kicker'),node('h2','Explore by library'));
    for(const [repo,label] of major.slice(0,6)){
      const info=lookup.get(slugKey(repo));
      const row=node('div',null,'result');
      row.append(link(label,URLfor({repo}),'main'),node('span',fmt(info?.files),'count'));
      box.append(row);
    }
    box.append(node('p','Indexed Lean files per project. These shortcuts are editorial picks.'),
      link('Palomar Registry ↗','https://palomar-registry.org/'));
    return;
  }
  const head=node('div',null,'headline');
  head.append(node('p',p.featured?'Featured project':p.tracked?'Tracked project':'Indexed project','kicker'));
  if(tab==='projects'){
    const close=node('button','Close','flat');close.onclick=clearSelected;head.append(close);
  }
  box.append(head,node('h2',p.name),node('p',p.repo,'code'));
  if(p.tracked?.description)box.append(node('p',p.tracked.description));
  if(p.tracked?.role==='fork')box.append(node('p','Registered fork of '+p.tracked.parentRepo));
  const numbers=node('div',null,'numbers');
  numbers.append(metric(p.files,'indexed Lean files'),metric(p.files==null?null:p.area.length,'topic labels'),metric(p.usage,'manifest users'));
  box.append(numbers);
  if(isGln(p.repo)){
    const note=node('p');
    note.append(...bridgeNote(link));
    box.append(note);
  }
  const actions=node('div',null,'actions');
  if(modules.some(i=>i.repo===p.repo))actions.append(link('Browse modules',URLfor({tab:'modules',repo:p.repo})));
  if(decls.some(i=>i.repo===p.repo))actions.append(link('Find declarations',URLfor({tab:'declarations',repo:p.repo})));
  if(p.head && !p.repo.startsWith('gitlab.com:'))
    actions.append(link('Files & contributors','../finder/?'+new URLSearchParams({repo:p.repo})));
  if(locks.has(p.id))actions.append(link('Compare pins','../locks/?'+new URLSearchParams({a:p.repo,b:p.repo===mathlib?tau:mathlib})+'#compare'));
  if(p.tracked)actions.append(link('PR history','../?'+new URLSearchParams({library:p.tracked.id,role:p.tracked.role==='fork'?'fork':'primary'})+'#leaderboards'));
  if(registrations.some(r=>slugKey(r.source.repository)===p.id))
    actions.append(link('Palomar results',URLfor({tab:'palomar',q:p.repo})));
  else if(p.discovery==='palomar_registry')actions.append(link('Find Palomar results',URLfor({tab:'palomar',q:p.repo})));
  box.append(actions);
  if(p.area.length){
    box.append(node('h3','Most common topics'));
    for (const k of p.area.slice(0,4)) {
      const wrap=node('div',null,'meter'),line=node('div',null,'headline');
      line.append(link(k.replaceAll('-',' '),URLfor({topic:k})),node('span',fmt(p.domains[k])));
      const meter=node('meter');meter.max=p.files;meter.value=p.domains[k];meter.setAttribute('aria-label',k);
      wrap.append(line,meter);box.append(wrap);
    }
  }
  if(p.toolchain)box.append(node('p','Inventory · '+p.toolchain,'code'));
  if(p.cached||p.truncated)box.append(node('p',p.truncated?'Truncated inventory. Counts may be incomplete.':'Cached by GigaLean after a source error.'));
  if(p.files==null)box.append(node('p','Tracked by LibLib. File coverage is unavailable in this GigaLean snapshot.'));
  box.append(node('h3','Sources'));
  const sources=node('div',null,'actions');
  sources.append(link('Repository ↗',sourceUrl(p.repo)));
  const tracked=p.tracked?.head;
  if(/^[0-9a-f]{40}$/.test(p.head)){
    const label=p.head===tracked?'GigaLean + LibLib':'GigaLean';
    sources.append(link(label+' tree '+p.head.slice(0,8)+' ↗',sourceUrl(p.repo,p.head)));
  }
  else if(p.head)box.append(node('p','A nonstandard revision was reported. No commit link is inferred.'));
  if(sourceRev && p.head && !p.repo.startsWith('gitlab.com:'))sources.append(link('GigaLean card ↗',
    'https://github.com/ricfulop/mit-cba-gigalean/blob/'+sourceRev+'/directory/by-repo/'+p.repo.replace('/','__')+'.md'));
  if(/^[0-9a-f]{40}$/.test(tracked)){
    if(tracked!==p.head)sources.append(link('LibLib tree '+tracked.slice(0,8)+' ↗',sourceUrl(p.tracked.repo,tracked)));
    const probe=p.sample;
    if(probe){
      box.append(node('p',probe.leanPath,'code'));
      sources.append(link('Sample Lean file ↗',sourceUrl(p.tracked.repo,tracked,probe.leanPath)));
      if(!p.tracked.repo.startsWith('gitlab.com:'))sources.append(link('Raw Lean ↗',
        'https://raw.githubusercontent.com/'+p.tracked.repo+'/'+tracked+'/'+probe.leanPath.split('/').map(encodeURIComponent).join('/')));
      if(probe.toolchain)box.append(node('p','Registry · '+probe.toolchain,'code'));
      if(Number.isSafeInteger(probe.leanFiles))box.append(node('p','LibLib counted '+fmt(probe.leanFiles)+' Lean files at '+tracked.slice(0,8)+
        ', excluding lakefile.lean and common build, cache and dependency folders. GigaLean supplies the indexed file and topic counts.'));
      else box.append(node('p','LibLib sampled this source at '+tracked.slice(0,8)+'. GigaLean supplies the inventory counts.'));
    }
  }
  box.append(sources,node('p','Manifest users count distinct sampled root projects that pin this source. Each view uses its own revision.'));
}
function projectRow(p) {
  const row=node('article',null,'result'+(p.id===selected?' active':''));
  const body=node('div',null,'main');
  const a=link(p.name,URLfor({...state(),repo:p.repo}),'title');
  a.onclick=e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    e.preventDefault();selected=p.id;
    history.pushState(null,'',a.href);route();$('detail').focus();
  };
  body.append(a);
  if(p.featured)body.append(node('span','Featured','tag'));
  if(p.tracked)body.append(node('span','Tracked','tag'));
  if(p.tracked?.role==='fork')body.append(node('span','Fork','tag'));
  body.append(node('p',p.repo,'sub'));
  if(p.area.length)body.append(node('p',p.area.slice(0,2).map(t=>t.replaceAll('-',' ')).join(' · '),'sub'));
  if(isGln(p.repo))body.append(link('MIT’s GLₙ bridges →','../bridges/'));
  const num=node('div',fmt(p.files),'count');
  num.append(node('small',p.truncated?'files · partial':'Lean files'));
  row.append(body,num,saveButton(p));
  return row;
}
function sourceRow(item) {
  const row=node('article',null,'result'), main=node('div',null,'main');
  const a=link(item.title,sourceUrl(item.repo,item.head,item.path,item.line),'title code');
  main.append(a,node('span',item.type,'tag'));
  if(tab==='declarations'&&nativeProjects.some(p=>p.repo===item.repo))main.append(node('span','Source header','tag'));
  const sub=node('p',null,'sub');
  sub.append(link(nameOf(item.repo),URLfor({repo:item.repo})),' · '+item.head.slice(0,8));
  if(item.line)sub.append(' · '+item.path+':'+item.line);
  main.append(sub);row.append(main);return row;
}
function resultRow(r){
  const row=node('article',null,'result'),main=node('div',null,'main');
  main.append(link(r.title,'https://palomar-registry.org/entry?id='+r.id+'&version='+r.version,'title'));
  main.append(node('p',(r.authors.join(', ')||'Author not listed')+' · registry-listed authors, identity not verified','sub'));
  if(r.trust)main.append(node('span','Palomar trust: '+r.trust,'tag'));
  const sub=node('p',r.id+' v'+r.version+' · ','sub');
  if(r.source)sub.append(link(r.source.repository,sourceUrl(r.source.repository,r.source.commit)),' · ');
  else sub.append('Original source unavailable in summary · ');
  sub.append(link('Record JSON',exactRecordURL(r)));
  const p=forRegistration(evidence,r);
  if(p)sub.append(' · ',link(p.title+' →',href(p)));
  if(r.abbreviated)main.append(node('p','Provider summary abbreviated; see exact record for full fields.','sub'));
  main.append(sub);row.append(main);return row;
}
function output(count,rows) {
  const pages=Math.max(1,Math.ceil(count/size));
  if(page>=pages){page=pages-1;reflect();render();return;}
  const item={projects:'project',modules:'module',palomar:'registered result',declarations:'declaration location'}[tab];
  status(fmt(count)+' '+item+(count===1?'':'s')+(tab==='palomar'?(palomarCatalog?' in catalog':' in historical sample'):''));
  if(!rows.length) {
    message($('only').value==='saved'?'No saved projects match. Use the star beside a project to save it here.':'No matches in this view. Try fewer terms or reset the filters.');
    return;
  }
  $('rows').replaceChildren(...rows);
  $('pager').hidden=pages<2;
  $('prev').disabled=page===0;$('next').disabled=page+1===pages;
  $('pages').textContent=fmt(page+1)+' / '+fmt(pages);
}
function render() {
  const id=++serial, q=$('q').value.trim();
  const unscoped=tab==='projects'?!selected&&!$('only').value&&!$('topic').value:
    tab!=='palomar'&&!$('scope').value&&!$('kind').value;
  suggestBridges(unscoped?q:'');
  worker?.postMessage({id,cancel:true});
  const note=$('scopeNote');
  const slice=rows=>rows.slice(page*size,(page+1)*size);
  showDetail(lookup.get(selected||slugKey($('scope').value)));
  $('pager').hidden=true;
  if(failures.has(tab)){
    status('This index is unavailable.');
    message('Try reloading, or choose another search tab.');note.replaceChildren();return;
  }
  if(tab==='projects'){
    const rows=selectProjects(projects,{...state(),q,saved});
    note.textContent='7,440 Lean 4 repositories in GigaLean · '+(projects.length-7440)+' additional LibLib projects. File counts are from '+dates.modules+'. ';
    if($('only').value==='sampled')note.textContent+='Search includes one Lean path per sampled registry project. A path alone cannot establish build success. ';
    note.append(link('How ordering works','#method'));
    if(fold(q)==='palomar')note.prepend(link('Search Palomar registrations →',URLfor({tab:'palomar'})),node('br'));
    if(selected&&!lookup.has(selected))note.prepend('Unknown project. ');
    output(rows.length,slice(rows).map(projectRow));return;
  }
  if(tab==='palomar'){
    status('Loading public Palomar catalog…');
    message('Checking complete snapshot coverage…');
    loadPalomar().then(catalog=>{
      if(id!==serial||tab!=='palomar')return;
      palomarCatalog=catalog;
      const source=catalog?.entries??registrations;
      if(!catalog&&!source.length){
        status('Palomar index unavailable.');
        message('No complete snapshot or historical sample could be loaded.');
      }else{
        // Claim titles are temporary search aliases for exact source joins only.
        // Keep complete catalog coverage, exact ID lookup and source records unchanged.
        const rows=searchCatalog(source.map(r=>{
          const p=forRegistration(evidence,r);
          return p?{...r,theoremNames:[...(r.theoremNames??[]),p.title]}:r;
        }),q,fold);
        if(catalog){
          const omitted=source.filter(r=>r.sourceOmitted).length;
          note.textContent=(catalog.status==='stale'?'Stale complete snapshot · latest refresh incomplete. ':'Complete current-ID traversal at recorded release. ')+
            fmt(source.length)+' / '+fmt(catalog.reportedTotals.results)+' registry results · '+fmt(catalog.reportedTotals.projects)+' provider-reported source projects · revision '+catalog.revision+
            ' · fetched '+catalog.fetchedAt+' · last checked '+catalog.lastAttempt+'. '+(omitted?fmt(omitted)+' source summaries unavailable. ':'')+
            'Search covers public listing summaries; full text and version history are at Palomar. ';
        }else note.textContent='Full catalog unavailable · showing historical sample of '+source.length+' IDs, not a registry-wide search. ';
        if(catalog)note.append(link('Catalog JSON · release '+catalog.release.slice(0,12),'../registrations/catalog.json'),' · ');
        note.append('Registry verification and trust are provider-reported; LibLib does not independently replay or credit these work records. ');
        output(rows.length,slice(rows).map(resultRow));
      }
      note.append(link('Full Palomar registry ↗','https://palomar-registry.org/'),link('All GigaLean projects discovered via Palomar',URLfor({only:'palomar'})));
    });
    return;
  }
  const scope=$('scope').value;
  const items=(tab==='modules'?modules:decls).filter(i=>!scope||i.repo===scope);
  const workerItems=tab==='declarations'?flattenProjects(items):items;
  note.textContent=fmt(items.reduce((n,v)=>n+v.count,0))+' indexed '+(tab==='modules'?'paths':'locations')+
    ' · '+(tab==='declarations'&&items.length&&items.every(p=>p.evidence==='source-header')?'exact native repository pins':dates[tab])+' · '+(tab==='modules'?'Path-derived names can include examples, tests and vendored files.':'Parsed names include axioms. Source pins can differ from module pins.')+' ';
  if(tab==='declarations'&&declCoverage)note.append(
    ' Local projection coverage: '+fmt(declCoverage.indexedProjects)+' / '+fmt(declCoverage.providerProjects)+
    ' exact repository pins; '+fmt(declCoverage.indexedInputRows)+' / '+fmt(declCoverage.providerRows)+
    ' parsed source rows in the pinned manifest. Not a proof count. ');
  if(tab==='declarations'&&items.some(i=>i.partitions))note.append(' Legal corpus: one project with ordered verified partitions; empty/kind counts come from metadata, selected result bytes are checked. ');
  if(tab==='declarations'){
    const native=items.filter(v=>v.evidence==='source-header');
    if(native.length)note.append(' Native supplement: '+fmt(native.reduce((n,p)=>n+p.count,0))+' lexical source-header locations in '+fmt(native.length)+' repository pin(s). Surface names, not elaborated names or proof certificates. ');
    const repeated=native.reduce((n,p)=>n+(p.duplicateSourceLocations||0),0);
    if(repeated)note.append(' Repeated byte-identical source paths: '+fmt(repeated)+' locations; these are not additional distinct blobs or proofs. ');
    if(nativeUnavailable)note.append(' Native supplement unavailable; historical data remain separate. ');
  }
  note.append(link('GigaLean ↗','https://gigalean.org/#'+(tab==='modules'?'modules':'typesearch')));
  status('Searching '+items.length+' project'+(items.length===1?'':'s')+'…');
  message('Preparing the local index…');
  if(!worker){
    worker=new Worker(new URL('./search.mjs',import.meta.url),{type:'module'});
    worker.onerror=()=>{worker.terminate();worker=null;status('Search worker unavailable.');message('Reload or use the linked source index.')};
    worker.onmessage=({data})=>{
      if(data.id!==serial)return;
      if(data.error){status('Index unavailable.');message(data.error);return;}
      if(data.progress){status('Scanned '+data.progress.done+' of '+data.progress.total+' index parts…');return;}
      if(tab==='declarations') {
        const old=$('kind').value;
        updateKinds(data.types);
        if(old&&!$('kind').value){page=0;reflect();render();return;}
      }
      output(data.count,data.rows.map(sourceRow));
    };
  }
  worker.postMessage({id,tab,items:workerItems,q,kind:$('kind').value,page,size});
}
function change(){
  clearTimeout(delay);selected='';page=0;reflect();render();
}
function paginate(amount) {
  page+=amount;reflect();render();$('status').scrollIntoView({block:'start'});
}
async function init(){
  const feeds=await Promise.allSettled([loadProjects(),json('catalog.json'),json('declarations.json'),
    json('../registrations/registrations.json'),json('../locks/plan.json'),loadGraph(),json('native-declarations.json')]);
  const [data,catalog,info,results,plan,graph,native]=feeds.map(r=>r.value);
  evidence=graph?.problems??[];
  projects=data||[];lookup=new Map(projects.map(p=>[p.id,p]));
  if(!data)failures.add('projects');
  if(!catalog)failures.add('modules');
  if(!info||!validDeclarationProjects(info.projects)||!Number.isSafeInteger(info.count)||
    info.projects.reduce((n,p)=>n+p.count,0)!==info.count)failures.add('declarations');
  sourceRev=catalog?.source.revision||info?.source.revision;
  modules=catalog?.modules||[];decls=failures.has('declarations')?[]:(info?.projects||[]);
  const cov=info?.coverage;
  if(cov&&[cov.providerProjects,cov.providerRows,cov.indexedProjects,cov.indexedInputRows]
      .every(n=>Number.isSafeInteger(n)&&n>=0)&&cov.indexedProjects===decls.length&&
      cov.indexedInputRows===decls.reduce((n,p)=>n+p.inputCount,0)&&
      cov.indexedProjects<=cov.providerProjects&&cov.indexedInputRows<=cov.providerRows)declCoverage=cov;
  if(!failures.has('declarations')){
    try{decls=combineDeclarationBundles(info,native);nativeProjects=native.projects;}
    catch{nativeUnavailable=true;}
  }
  dates={modules:catalog?.observedAt.slice(0,10)||'a pinned snapshot',declarations:info?.source.checkedAt.slice(0,10)};
  locks=new Set(plan?.vertices.map(slugKey)||[]);
  registrations=results?[...summarize(results.entries).ids.values()]:[];
  for(const t of [...new Set(projects.flatMap(p=>p.area))].sort())$('topic').add(new Option(t.replaceAll('-',' '),t));
  for(const [repo,name] of major.slice(0,4))$('jump').append(link(name,URLfor({repo})));
  $('jump').append(link('Palomar',URLfor({tab:'palomar'})),link('Claims','../claims/'),link('GLₙ bridges','../bridges/'));
  $('form').onsubmit=e=>{e.preventDefault();change()};
  for (const field of inputs.slice(1))$(field).onchange=change;
  $('q').oninput=()=>{clearTimeout(delay);serial++;worker?.postMessage({id:serial,cancel:true});delay=setTimeout(change,130)};
  $('q').onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();$('q').value='';change()}};
  document.addEventListener('keydown',e=>{
    if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.closest('input,textarea,select')){
      e.preventDefault();$('q').focus();$('q').select();
    }
  });
  $('prev').onclick=()=>paginate(-1);$('next').onclick=()=>paginate(1);
  $('reset').onclick=()=>{history.pushState(null,'',URLfor({tab}));route();$('q').focus()};
  $('copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(location.href);$('copy').textContent='Link copied';}
    catch{$('copy').textContent='Copy from address bar'}
    setTimeout(()=>{$('copy').textContent='Copy link'},1800);
  };
  if(!new URL(location.href).searchParams.has('q') && $('q').value) {
    const url=new URL(location.href);url.searchParams.set('q',$('q').value);history.replaceState(null,'',url);
  }
  dataReady=true;
  window.onpopstate=route;
  route();
}
init().catch(()=>{status('Unable to initialize the directory.');message('Reload to retry.')});
