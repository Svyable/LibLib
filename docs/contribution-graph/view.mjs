// SPDX-License-Identifier: 0BSD
import {kinds,lanes,graphMap,selectGraph,edgeAttribution} from "./model.mjs";
const $=id=>document.getElementById(id);
const html=(tag,value,klass)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=value;if(klass)n.className=klass;return n};
const svg=(tag,attrs={},value)=>{const n=document.createElementNS("http://www.w3.org/2000/svg",tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(value!==undefined)n.textContent=value;return n};
const colors={mathematics:"#62e7d4",collaboration:"#b6a7ff",activity:"#ffc77d",lineage:"#a8b8d2"};
const fmt=n=>n===null||n===undefined?"Unknown":n.toLocaleString("en-US");
const nice={actor:"Contributor accounts",work:"Contributions / work",decl:"Pinned mathematics",repo:"Libraries / repositories"};
function link(label,url){const a=html("a",label);a.href=url;return a}
function activate(n,fn){n.addEventListener("click",fn);n.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();fn()}})}
const value=(id,options)=>$(id).replaceChildren(...options.map(([v,t])=>new Option(t,v)));
try{
 const res=await fetch("./pilot.json");if(!res.ok)throw Error("Missing graph");
 const data=await res.json(),nodes=graphMap(data);
 let focus="",lastTrigger=null;
 value("subject",[["","All three subjects"],...data.subjects.map(id=>[id,nodes.get(id).label])]);
 value("relation",[["","All relationships"],...Object.entries(kinds)]);
 $("lane").value="collaboration";
 const route=new URLSearchParams(location.search),requested=route.has("id")||route.has("login");
 const matched=data.subjects.filter(id=>{const n=nodes.get(id);return route.has("id")?String(n.githubId)===route.get("id"):n.login.toLowerCase()===route.get("login")?.toLowerCase()});
 let unknownRoute=requested&&matched.length!==1;
 if(requested&&!unknownRoute){$("subject").value=matched[0];$("lane").value=""}
 $("stamp").textContent="Profile source observation "+data.profileSnapshot.observedAt+" · GigaLean source "+data.profileSnapshot.gigaAt+" · Reuse pilot "+data.reuseSnapshot.observedAt+" · LibLib source "+data.sourceRevision.slice(0,12)+".";
 for(const id of data.subjects){
  const n=nodes.get(id),p=n.profile,tile=html("article",undefined,"profile-tile");
  tile.append(html("h3",n.label),html("small","GitHub account · "+n.githubId));
  const grid=html("div",undefined,"metric-grid");
  for(const [label,count] of [["GigaLean owner-indexed files",p.gigaFiles],["GigaLean owner-indexed declarations",p.gigaDeclarations],["LibLib primary PR activity",p.primaryMerges],["LibLib fork PR activity",p.forkMerges]]){
   const box=html("div");box.append(html("strong",fmt(count)),html("small",label));grid.append(box);
  }
  tile.append(grid,html("small","Owner inventory ranks in source snapshot: files #"+p.gigaFileRank+" / declarations #"+p.gigaDeclRank+" of "+data.profileSnapshot.researchers+" researchers. Not author credit."));
  tile.append(html("small",p.profileMatched?"LibLib primary PR rank #"+p.primaryRank+" of "+data.profileSnapshot.primaryAuthors+" eligible authors.":"No numeric profile match in the sampled PR/world index. Activity unknown; GigaLean profile present."));
  tile.append(link("GitHub ↗",n.url),link("GigaLean ↗","https://gigalean.org/@"+p.gigaHandle),link("LibLib profile",p.profileMatched?"../profiles/?id="+n.githubId:"../profiles/?directory=1&view=giga"));
  const b=html("button","Explore relationships");b.type="button";b.addEventListener("click",()=>{$("subject").value=id;$("lane").value="";$("relation").value="";focus="";unknownRoute=false;render();$("explorer").scrollIntoView({block:"start"})});tile.append(b);
  $("profiles").append(tile);
 }
 function describeEndpoints(e){
  return e.nodes.map(id=>nodes.get(id).label).join(" · ");
 }
 function openReceipt(e,trigger){
  lastTrigger=trigger??null;
  const box=$("drawerBody");box.replaceChildren(html("p",kinds[e.kind]+" · "+e.status,"eyebrow"),html("h4",e.label),html("p",e.detail));
  const dl=html("dl");
  function field(label,content){dl.append(html("dt",label),html("dd",content))}
  const credit=edgeAttribution(e,nodes);
  if(credit){
   field(credit.kind==="event"?"Event actor":"PR author account",nodes.get(credit.actor).label+" · "+nodes.get(credit.actor).githubId);
   const w=nodes.get(credit.work);field("Work's author account",nodes.get(w.author).label+" · "+nodes.get(w.author).githubId);
   field("Event time",e.at??"Not recorded in this receipt");
  }else field("Attribution","No personal math credit inferred by this relation.");
  if(e.comparison){const c=e.comparison;field("Pinned upstream",c.base);field("Pinned fork head",c.head);field("Ahead / behind",c.ahead+" / "+c.behind);field("Changed files / Lean files",c.changedFiles+" / "+c.changedLeanFiles)}
  field("Endpoints",describeEndpoints(e));
  box.append(dl);
  const ul=html("ul");for(const src of e.sources){const li=html("li");li.append(link(src.label+" ↗",src.url));ul.append(li)}box.append(ul);
  $("closeDrawer").hidden=false;$("drawerTitle").tabIndex=-1;$("drawerTitle").focus();$("drawer").scrollIntoView({block:"nearest"});
 }
 $("closeDrawer").addEventListener("click",()=>{$("drawerBody").replaceChildren(html("p","Select another relation hub or receipt."));$("closeDrawer").hidden=true;if(lastTrigger?.isConnected)lastTrigger.focus();else $("reset").focus()});
 function setFocus(id){
  focus=focus===id?"":id;render();
  if(focus){const target=[...$("graph").querySelectorAll(".graph-node")].find(n=>n.dataset.id===id);target?.focus()}
  else $("reset").focus();
 }
 function render(){
  const g=unknownRoute?{edges:[],nodes:[]}:selectGraph(data,{subject:$("subject").value,lane:$("lane").value,relation:$("relation").value,focus});
  $("visible").textContent=unknownRoute?"Requested account is outside this bounded graph; no relationships inferred.":g.edges.length+" relationship receipts · "+g.nodes.length+" distinct nodes · bounded sample, no rank";
  $("focusState").textContent=focus?"Focused node: "+nodes.get(focus).label:"No node selected.";
  $("clearFocus").hidden=!focus;
  const cols=["actor","work","decl","repo"].map(type=>g.nodes.filter(n=>n.type===type)),
   maxRows=Math.max(1,...cols.map(col=>col.length)),height=Math.max(330,80+maxRows*44),Xs=[26,330,655,985],
   sizes=[230,285,285,240],positions=new Map(),graph=$("graph");
  graph.setAttribute("viewBox","0 0 1260 "+height);
  graph.replaceChildren();
  for(let i=0;i<cols.length;i++){
   graph.append(svg("text",{x:Xs[i],y:22,class:"graph-column"},nice[["actor","work","decl","repo"][i]]));
   const col=cols[i];
   for(let j=0;j<col.length;j++){
    const cy=50+(height-78)*(j+.5)/col.length;
    positions.set(col[j].id,{x:Xs[i],y:cy,w:sizes[i]});
   }
  }
  const lines=svg("g",{"aria-hidden":"true"});
  const hubs=svg("g");
  for(let i=0;i<g.edges.length;i++){
   const e=g.edges[i],pos=e.nodes.map(id=>positions.get(id)),x=pos.reduce((a,p)=>a+p.x+p.w/2,0)/pos.length+(i%5-2)*12,
    y=pos.reduce((a,p)=>a+p.y,0)/pos.length+(i%7-3)*8,color=colors[lanes[e.kind]];
   for(const p of pos){
    const start=p.x+(x>=p.x+p.w/2?p.w:0);
    lines.append(svg("path",{d:`M ${start} ${p.y} L ${x} ${Math.max(33,y)}`,stroke:color,class:"graph-line","data-lane":lanes[e.kind],"data-edge":e.id}));
   }
   const hub=svg("g",{class:"graph-hub",role:"button",tabindex:0,"aria-label":"Inspect "+e.label,"data-id":e.id});
   hub.append(svg("circle",{cx:x,cy:Math.max(33,y),r:6,fill:color}),svg("title",{},e.label));activate(hub,()=>openReceipt(e,hub));
   hub.addEventListener("focus",()=>{for(const el of lines.children)el.classList.toggle("active",el.dataset.edge===e.id)});hub.addEventListener("blur",()=>{for(const el of lines.children)el.classList.remove("active")});
   hubs.append(hub);
  }
  graph.append(lines);
  for(const n of g.nodes){
   const p=positions.get(n.id),widget=svg("g",{role:"button",tabindex:0,"aria-label":"Focus "+n.label,class:"graph-node","data-id":n.id,"data-type":n.type});
   const label=n.type==="decl"?n.label.split(".").at(-1):n.label;
   const short=label.length>36?label.slice(0,35)+"…":label;
   widget.append(svg("rect",{x:p.x,y:p.y-15,width:p.w,height:30}),svg("text",{x:p.x+9,y:p.y+4},short),svg("title",{},n.label));
   activate(widget,()=>setFocus(n.id));graph.append(widget);
  }
  graph.append(hubs);
  if(!g.edges.length)graph.append(svg("text",{x:26,y:90,fill:"#a8b8d2"},"No relationships match this selection."));
  $("receipts").replaceChildren(...g.edges.map(e=>{
   const card=html("article",undefined,"relation-card");card.dataset.edge=e.id;
   card.append(html("small",kinds[e.kind]),html("h4",e.label),html("p",describeEndpoints(e)));
   const b=html("button","Inspect evidence");b.type="button";b.addEventListener("click",()=>openReceipt(e,b));card.append(b);return card;
  }));
  if(!g.edges.length)$("receipts").append(html("p","No matching relationship in this bounded sample.","empty"));
 }
 for(const id of ["subject","lane","relation"])$(id).addEventListener("change",()=>{focus="";unknownRoute=false;render()});
 $("reset").addEventListener("click",()=>{for(const id of ["subject","lane","relation"])$(id).value="";focus="";unknownRoute=false;render()});
 $("clearFocus").addEventListener("click",()=>{focus="";render();$("reset").focus()});
 render();
}catch(e){$("visible").textContent="Evidence graph unavailable or invalid; no totals inferred.";console.error(e)}
