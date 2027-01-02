// SPDX-License-Identifier: 0BSD
import {validate,reviewEvents,mergeEvents,adoptionEvents,buckets,reuseSummary,integrationSummary,subject} from './model.mjs';
const $=id=>document.getElementById(id), params=new URLSearchParams(location.search);
const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;n.className=cls;return n}, link=(text,href)=>{const a=el('a',text);a.href=href;return a};
const day=86400000,fmt=x=>String(x).replace('T',' ').replace('Z',' UTC'),names={primary:'Primary PR merges',fork:'Fork PR merges',reviews:'Review events',adoptions:'Source-adopted reviews',landings:'Consumer merges'},colors={primary:'#79e5ca',fork:'#b5a6fa',reviews:'#ffcc80',adoptions:'#8dc4ff',landings:'#fb8ba4'};
const read=async p=>{const r=await fetch(p,{cache:'no-cache'});if(!r.ok)throw Error('Unavailable');return r.json()};
const card=(value,title,detail)=>{const n=el('div','','impact-card');n.append(el('strong',String(value??'—'),value===null?'unknown':''),el('b',title),el('small',detail));return n};
const nsvg=(tag,attrs={},txt='')=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(txt)n.textContent=txt;return n};
function plot(rows,keys){
  const node=$('chart'),svg=nsvg('svg',{viewBox:'0 0 720 280',class:'chart-svg','aria-hidden':'true'}),max=Math.max(1,...rows.flatMap(r=>keys.map(k=>r.counts[k]))),left=58,right=700,top=14,bot=238,X=i=>left+(right-left)*(rows.length===1?.5:i/(rows.length-1)),Y=n=>bot-(bot-top)*n/max;
  for(let i=0;i<=4;i++){const v=Math.round(max*i/4),y=Y(v);svg.append(nsvg('line',{x1:left,y1:y,x2:right,y2:y,stroke:'#294358'}),nsvg('text',{x:left-8,y:y+4,'text-anchor':'end'},String(v)))}
  const ticks=new Set([0,Math.floor((rows.length-1)/2),rows.length-1]);for(const i of ticks)if(rows[i])svg.append(nsvg('text',{x:X(i),y:265,'text-anchor':i===0?'start':i===rows.length-1?'end':'middle'},rows[i].start));
  for(const k of keys){
    const path=rows.map((r,i)=>(i?'L':'M')+X(i)+' '+Y(r.counts[k])).join(' ');
    svg.append(nsvg('path',{d:path,fill:'none',stroke:colors[k],'stroke-width':2.6,'stroke-linejoin':'round','vector-effect':'non-scaling-stroke'}));
    if(rows.length<=31)for(let i=0;i<rows.length;i++){const circle=nsvg('circle',{cx:X(i),cy:Y(rows[i].counts[k]),r:3,fill:colors[k]});circle.append(nsvg('title',{},rows[i].start+' '+names[k]+': '+rows[i].counts[k]));svg.append(circle)}
  }node.replaceChildren(svg);
  const legend=$('legend');legend.replaceChildren(...Object.keys(names).map(k=>{const s=el('span',keys.includes(k)?names[k]:names[k]+' · unavailable',keys.includes(k)?'':'off'),i=el('i');i.style.color=colors[k];s.prepend(i);return s}));
  const table=el('table'),head=table.createTHead().insertRow();['UTC interval',...keys.map(k=>names[k])].forEach(s=>head.append(el('th',s)));const body=table.createTBody();for(const row of rows){const tr=body.insertRow();tr.append(el('td',row.start===row.end?row.start:row.start+'–'+row.end));for(const k of keys)tr.append(el('td',String(row.counts[k])))}
  $('chart-table').replaceChildren(table);
}
function stage(title,label,href){const x=el('div','','stage');x.append(el('b',title),href?link(label,href):el('small',label,'pending'));return x}
function showCase(c){
  const a=el('article','','case');a.dataset.case=c.id;a.append(el('p',c.repo+' #'+c.to,'eyebrow'),el('h3',c.adoption.symbol.replaceAll('_',' ')),el('p',c.description),el('p','Consumer PR actor: @'+c.actor.login+' · commit actor: @'+c.commitActor.login));
  a.append(stage('1 · Review',fmt(c.review.at)+' · #'+c.from,c.review.url),stage('2 · Acknowledgment',fmt(c.ack.at)+' · '+(c.ack.basis==='PR-body-observed'?'body observed; first acknowledgment date unknown':'author comment'),c.ack.url),stage('3 · Source-adopted',fmt(c.adoption.at)+' · commit timestamp',c.adoption.source),stage('4 · Consumer landing',c.merge?fmt(c.merge.at):c.state==='open'?'Open consumer; not merged':'Closed without merge',c.merge?.url));
  a.append(el('p','Exact-head hosted CI: '+c.ci.status.replaceAll('_',' ')),link('Check',c.ci.url),el('p','Source blob '+c.adoption.blob,'source-pin'),link('Consumer PR #'+c.to,c.adoption.url));return a;
}
async function start(){
  const raw=params.get('id');if(raw!==null&&raw!==String(subject))throw Error('This bounded impact pilot covers Svyable only; other contributor coverage is unknown.');
  const data=validate(await read('adoptions.json'));
  const [reviews,profile,reuse,integrations,profileIndex]=await Promise.all(['../profiles/reviews.json','../profiles/svyable.json','../reuse/pilot.json','../profiles/integrations.json','../profiles/index.json'].map(p=>read(p).catch(()=>null)));
  let re=[],me=null,rv=null,int=null,reviewScope='only the '+data.cases.length+' recorded adoption reviews; review snapshot unavailable';
  try{re=reviewEvents(data,reviews);if(reviews)reviewScope='review sample '+reviews.inspected+' of '+reviews.discovered+' discovered PRs inspected, observed '+fmt(reviews.observedAt)+'; '+re.length+' distinct review events after joining adoption receipts'}catch{re=reviewEvents(data,null);reviewScope='review sample invalid; only the '+data.cases.length+' recorded adoption reviews'}
  try{me=mergeEvents(profile)}catch{}
  try{rv=reuseSummary(reuse)}catch{}
  try{int=integrationSummary(integrations)}catch{}
  const trackedScope=profileIndex&&Number.isSafeInteger(profileIndex.complete)&&Number.isSafeInteger(profileIndex.sources)?profileIndex.complete+' of '+profileIndex.sources+' tracked libraries complete through '+fmt(profileIndex.at):'Tracked library coverage denominator unavailable';
  const events=[...re,...(me||[]),...adoptionEvents(data)],end=events.reduce((s,e)=>e.at>s?e.at:s,data.observedAt.slice(0,10)),keys=Object.keys(names).filter(k=>me!==null||!['primary','fork'].includes(k));
  const repos=[...new Set([...events.map(x=>x.repo),...(reuse?.groups||[]).map(g=>g.client.repository),...(integrations?.records||[]).map(g=>g.repo)])].sort();
  for(const repo of repos)$('repo').append(new Option(repo,repo));
  const presets={period:['7','30','90','0'],group:['day','week'],mode:['count','cumulative'],repo:['',...repos]};
  for(const [id,allowed] of Object.entries(presets)){const v=params.get(id);$(id).value=allowed.includes(v)?v:(id==='period'?'30':allowed[0]);$(id).addEventListener('change',render)}
  $('scope').textContent='Svyable · GitHub '+subject+' · adoption snapshot '+fmt(data.observedAt)+'. '+data.scope;
  function render(){
    const filter=$('repo').value,days=Number($('period').value),weekly=$('group').value==='week',cumulative=$('mode').value==='cumulative';
    const b=buckets(events,{repo:filter,days,weekly,cumulative,end}),cases=data.cases.filter(c=>(!filter||filter===c.repo)&&c.adoption.at.slice(0,10)>=b.start&&c.adoption.at.slice(0,10)<=b.end),metrics=$('metrics');
    let rr=null,ii=null;try{rr=reuseSummary(reuse,filter)}catch{}try{ii=integrationSummary(integrations,filter)}catch{}
    metrics.replaceChildren(card(me===null?null:b.totals.primary,'Primary PR merges',me===null?'Tracked profile receipts unavailable.':trackedScope+' · selected interval'),card(me===null?null:b.totals.fork,'Fork PR merges',trackedScope+' · separate fork category'),card(b.totals.reviews,'Review events',reviewScope),card(cases.length,'Independent source adoptions','Manually source-inspected cases in selected period'),card(cases.filter(c=>c.ack).length,'Explicit acknowledgments','Of selected source-adopted cases only; no all-review conversion rate'),card(cases.filter(c=>c.state==='open').length,'Open consumers','As of adoption snapshot'),card(b.totals.landings,'Consumer merges','Date of actual independent consumer landing'),card(rr?.clients??null,'Reuse clients',rr?rr.uses+' distinct declaration-use sites · snapshot '+fmt(rr.at):'Reuse evidence unavailable'),card(ii?.landings??null,'Merged-PR integrations',ii?ii.declarations+' source theorem headers · verified snapshot':'Integration evidence unavailable'),card(ii?.manualLandings??null,'Manual-commit integrations',ii?ii.manualDeclarations+' source theorem headers · not ordinary PR merges':'Integration evidence unavailable'));
    $('chart-scope').textContent=b.start+' to '+b.end+' UTC · '+(b.step===7?'7-day bins from interval start':'day bins')+' · '+(cumulative?'within-period cumulative counts':'counts by interval')+'. '+reviewScope+'. '+(me===null?'Primary/fork series unavailable.':trackedScope+'.');
    plot(b.rows,keys);
    $('cases').replaceChildren(...cases.sort((a,b)=>b.adoption.at.localeCompare(a.adoption.at)).map(showCase));if(!cases.length)$('cases').append(el('p','No source-inspected adoption cases in this selection. Coverage is bounded.'));
    const q=new URLSearchParams({id:String(subject),period:String(days),group:weekly?'week':'day',mode:cumulative?'cumulative':'count'});if(filter)q.set('repo',filter);history.replaceState(null,'','?'+q);
  }
  render();$('impact').hidden=false;
}
start().catch(e=>{$('scope').textContent=e.message+' No counts are shown.';$('scope').setAttribute('role','alert')});
