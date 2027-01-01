// SPDX-License-Identifier: 0BSD
import {mergeLabel} from './model.mjs';
const ns='http://www.w3.org/2000/svg';
const num=n=>n.toLocaleString('en-US');
const el=(tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;e.className=cls;return e};
const svg=(tag,attrs={},value)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(value!==undefined)e.textContent=value;return e};
const link=(name,url)=>{const e=el('a',name);e.href=url;return e};
const name=r=>r.name||r.repo.split('/').at(-1);
export function starRows(rows,account,lane,filtered=false,limit=18){
  const candidates=rows.filter(r=>r.role===lane);
  const positive=candidates.filter(r=>r[lane]>0).sort((a,b)=>b[lane]-a[lane]||a.repo.localeCompare(b.repo));
  // Search exposes zero/unknown targets without assigning accepted contribution credit.
  const targets=filtered||!positive.length?candidates.filter(r=>!r[lane]):[];
  const picked=[...positive,...targets].slice(0,limit);
  return {picked,total:positive.length+targets.length,max:Math.max(1,...positive.map(r=>r[lane])),account};
}
export function starRadius(n,max,mobile=false){
  return n?Math.max(5,(mobile?24:34)*Math.sqrt(n/max)):8;
}
function polar(cx,cy,rx,ry,angle){return [cx+rx*Math.cos(angle),cy+ry*Math.sin(angle)];}
export function constellation(count,mobile=false){
  const w=mobile?420:920,h=mobile?590:590,cx=w/2,cy=h/2;
  const inner=count<=6?count:Math.min(5,count),outer=count-inner;
  const groups=[[inner,mobile?88:185,mobile?115:128,-Math.PI/2],
    [outer,mobile?166:365,mobile?235:232,-Math.PI/2+Math.PI/Math.max(outer,1)]];
  const positions=[];
  for(const [n,rx,ry,phase] of groups)for(let j=0;j<n;j++){
    const angle=phase+2*Math.PI*j/n;
    const [x,y]=polar(cx,cy,rx,ry,angle);
    positions.push({x,y,ring:rx,angle});
  }
  return {w,h,cx,cy,positions};
}
export function createGalaxyMap(d,a,initialLane='primary'){
  const section=el('section','','constellation');
  const title=el('div','','constellation-heading');
  const heading=el('div');heading.append(el('p','CONTRIBUTION ATLAS','map-kicker'),el('h3','A universe of accepted work'),el('p','Every star is a library. Explore the evidence behind it.','map-subtitle'));
  const lane=el('select');lane.id='map-lane';lane.setAttribute('aria-label','Galaxy contribution layer');
  for(const [v,t] of [['primary','Primary merges'],['fork','Fork merges']]){
    const opt=el('option',t);opt.value=v;lane.append(opt);
  }lane.value=initialLane;
  title.append(heading,lane);
  const layout=el('div','','map-layout'),chart=el('div','','map-chart'),detail=el('aside','','star-detail');
  detail.setAttribute('aria-live','polite');chart.setAttribute('aria-label','Interactive map of contribution counts');
  layout.append(chart,detail);
  const legend=el('div','','map-legend');
  const scope=el('p','','map-scope');
  legend.append(el('span','● Accepted merges','legend-positive'),el('span','○ Observed zero','legend-zero'),el('span','◌ Unknown or incomplete','legend-unknown'),el('span','Star area represents count; minimum dot for visibility.'));
  section.append(title,layout,legend,scope);
  let currentRows=[],query=false,active=null,nodes=[],lastMobile=null;
  function paintDetail(r){
    detail.replaceChildren();
    if(!r){detail.append(el('p','No libraries in this layer. Choose another layer or change the search.','map-subtitle'));return;}
    const observed=mergeLabel(r,lane.value),amount=r[lane.value],total=d.counts[lane.value],share=total?100*amount/total:0;
    detail.append(el('p',r.complete?'COMPLETE TRACKED HISTORY':'INCOMPLETE TRACKED HISTORY','map-kicker'),
      el('h4',name(r)),el('p',r.repo,'map-repo'));
    const big=el('div','','star-metric');big.append(el('strong',observed),el('span',lane.value==='primary'?'accepted primary merges':'accepted fork merges'));detail.append(big);
    if(amount>0){
      const shareLabel=el('p',share.toFixed(1)+'% of '+a.login+'’s observed '+lane.value+' merges','map-subtitle');detail.append(shareLabel);
      const track=el('div','','share-track'),fill=el('span');fill.style.width=Math.min(100,share)+'%';track.append(fill);detail.append(track);
    }
    const rank=r.rank?.place?'#'+num(r.rank.place)+' of '+num(r.rank.size):r.complete&&r.role==='primary'?'Unranked ('+num(r.history.authors)+' authors)':'Not available';
    const facts=el('dl','','star-facts');
    for(const [label,value] of [['Primary library rank',rank],['Tracked history receipts',r.history?.receipts==null?'Unknown':num(r.history.receipts)],['Owned Lean files',r.owned?num(r.owned.files):'—'],['GigaLean declaration metadata',r.giga?num(r.giga.decls):'—']])facts.append(el('dt',label),el('dd',value));
    detail.append(facts);
    if(r.events.length){
      detail.append(el('p','RECENT ACCEPTED RECEIPTS','map-kicker'));
      const receipts=el('div','','star-receipts');
      for(const e of [...r.events].sort((x,y)=>y.day.localeCompare(x.day)||y.number-x.number).slice(0,3))
        receipts.append(link('#'+e.number+' · '+e.day,'https://github.com/'+r.repo+'/pull/'+e.number));
      detail.append(receipts);
    }else detail.append(el('p',r.complete?'No accepted landing observed. Drafts do not count.':'Coverage is incomplete; no rank or zero is inferred.','map-subtitle'));
    detail.append(link('Open library on GitHub ↗','https://github.com/'+r.repo));
  }
  function select(r){
    active=r.repo.toLowerCase();
    for(const [node,row] of nodes){const on=row.repo.toLowerCase()===active;node.classList.toggle('selected',on);node.setAttribute('aria-pressed',String(on));}
    paintDetail(r);
  }
  function draw(){
    const mobile=chart.clientWidth<560;lastMobile=mobile;
    const v=starRows(currentRows,a,lane.value,query,mobile?12:18),rs=v.picked;
    const g=constellation(rs.length,mobile),{w,h,cx,cy}=g;
    let chosen=rs.find(r=>r.repo.toLowerCase()===active)||rs[0];
    if(chosen)active=chosen.repo.toLowerCase();else active=null;
    const map=svg('svg',{viewBox:'0 0 '+w+' '+h,role:'group','aria-label':lane.options[lane.selectedIndex].text+' constellation',class:'star-map'});
    const defs=svg('defs'),glow=svg('radialGradient',{id:'galaxy-glow'});
    glow.append(svg('stop',{offset:'0%','stop-color':'#88adff','stop-opacity':'.72'}),svg('stop',{offset:'32%','stop-color':'#6479ff','stop-opacity':'.23'}),svg('stop',{offset:'100%','stop-color':'#5063cc','stop-opacity':'0'}));
    const sun=svg('radialGradient',{id:'galaxy-sun'});sun.append(svg('stop',{offset:'0%','stop-color':'#fff6c7'}),svg('stop',{offset:'38%','stop-color':'#ffd48b'}),svg('stop',{offset:'100%','stop-color':'#c88749'}));defs.append(glow,sun);map.append(defs);
    // Deterministic, decorative sky. No decorative point encodes a contribution.
    const dust=svg('g',{'aria-hidden':'true',class:'map-dust'});
    for(let j=1;j<=112;j++)dust.append(svg('circle',{cx:(j*193.77)%w,cy:(j*j*41.17)%h,r:j%9===0?1.2:.55,opacity:j%6===0?.54:.19,fill:'#b9d1ff'}));
    map.append(dust);
    const rings=svg('g',{'aria-hidden':'true',class:'orbit-rings'});
    for(const [rx,ry] of (mobile?[[88,115],[166,235]]:[[185,128],[365,232]]))
      rings.append(svg('ellipse',{cx,cy,rx,ry,fill:'none'}));
    map.append(rings);
    const spokes=svg('g',{'aria-hidden':'true',class:'orbit-spokes'});
    for(const pos of g.positions)spokes.append(svg('line',{x1:cx,y1:cy,x2:pos.x,y2:pos.y}));
    map.append(spokes);
    const core=svg('g',{'aria-hidden':'true',class:'galaxy-core'});
    core.append(svg('circle',{cx,cy,r:mobile?59:88,fill:'url(#galaxy-glow)'}),svg('circle',{cx,cy,r:mobile?17:25,fill:'url(#galaxy-sun)'}),svg('text',{x:cx,y:cy+(mobile?38:48),'text-anchor':'middle',class:'core-name'},a.login),svg('text',{x:cx,y:cy+(mobile?52:66),'text-anchor':'middle',class:'core-total'},num(d.counts[lane.value])+' observed'));
    map.append(core);
    nodes=[];
    rs.forEach((r,i)=>{
      const {x,y}=g.positions[i],count=r[lane.value],radius=starRadius(count,v.max,mobile),observed=mergeLabel(r,lane.value);
      const node=svg('g',{class:'galaxy-star '+(count?'landed':r.complete?'zero':'unknown')+(r.complete?'':' incomplete'),tabindex:0,role:'button','aria-pressed':'false','aria-label':name(r)+': '+observed+' '+lane.value+' merges','data-star-repo':r.repo.toLowerCase()});
      node.append(svg('title',{},name(r)+' · '+observed+' '+lane.value+' merges'),svg('circle',{cx:x,cy:y,r:Math.max(radius+13,21),class:'star-hit'}));
      if(count)node.append(svg('circle',{cx:x,cy:y,r:radius*2.15,fill:'url(#galaxy-glow)',class:'star-glow'}));
      node.append(svg('circle',{cx:x,cy:y,r:radius+3,class:'star-outline'}),svg('circle',{cx:x,cy:y,r:radius,class:'star-body'}));
      const short=name(r),label=short.length>(mobile?17:24)?short.slice(0,mobile?16:23)+'…':short;
      const tx=Math.max(mobile?42:65,Math.min(w-(mobile?42:65),x)),ty=y+radius+17;
      node.append(svg('text',{x:tx,y:ty,'text-anchor':'middle',class:'star-label'},label),svg('text',{x:tx,y:ty+14,'text-anchor':'middle',class:'star-count'},observed));
      node.addEventListener('click',()=>select(r));node.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(r)}});
      nodes.push([node,r]);map.append(node);
    });
    chart.replaceChildren(map);
    if(chosen)select(chosen);else paintDetail(null);
    scope.textContent=rs.length?'Showing '+rs.length+' '+lane.value+' libraries'+(v.total>rs.length?' of '+v.total+' qualifying (use search for the rest)':'')+'. Decorative stars are not data. Full evidence table below.':'No tracked libraries match this layer and filter.';
  }
  const observer=new ResizeObserver(()=>{if((chart.clientWidth<560)!==lastMobile)draw();});observer.observe(chart);
  lane.onchange=()=>{active=null;draw();};
  return {section,update(rows,{filtered=false,mode='all'}={}){currentRows=rows;query=filtered;
    if(mode==='forks')lane.value='fork';else if(mode==='merged'||mode==='targets')lane.value='primary';
    draw();}};
}
