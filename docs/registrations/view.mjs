import {loadGraph,forRegistration,href,fold} from '../claims/model.mjs';
import {summarize,filterProjects,exactRecordURL,sourceURL,normalizeRepo} from "./model.mjs";
const root=document.querySelector("#projects"), status=document.querySelector("#visible"), search=document.querySelector("#search");
function node(tag,value,klass){const e=document.createElement(tag);if(value!==undefined)e.textContent=value;if(klass)e.className=klass;return e;}
function link(label,href){const e=node("a",label);e.href=href;return e;}
function show(data,tracked,problems) {
  const related=r=>forRegistration(problems,r);
  const {versions,ids,projects}=summarize(data.entries);
  const metrics=node("div",undefined,"metrics");
  const matches=tracked?[...projects.keys()].filter(repo=>tracked.has(repo)).length:"—";
  for(const [n,label] of [[ids.size,"unique registered IDs observed"],[versions.size,"exact version records observed"],[projects.size,"original source repositories"],[matches,"currently tracked for PR history"]]){
    const m=node("div",undefined,"metric");m.append(node("strong",n),node("span",label));metrics.append(m);
  }
  document.querySelector("#coverage").replaceChildren(node("p",data.coverage),metrics,node("p","Palomar reported "+data.reportedTotals.results+" results and "+data.reportedTotals.projects+" source projects at revision "+data.revision+"."),node("small","Release "+data.release+" · "+data.catalogBaseline.matches.length+" directory matches at historical revision "+data.catalogBaseline.commit));
  const render=()=>{
    const matches=filterProjects(data,search.value,r=>{const p=related(r);return p?p.title+" "+fold(p.title):""});
    status.textContent=matches.length+" of "+projects.size+" observed source projects";
    root.replaceChildren();
    for (const [repo,rows] of matches) {
      const card=node("article"), lib=tracked?.get(repo);
      const tag=!tracked?"Current directory unavailable":!lib?"Discovery only":lib.role==="fork"?"Tracked fork":"Tracked primary repository";
      const h=node("h2");h.append(link(rows[0].source.repository,"https://github.com/"+rows[0].source.repository));card.append(h,node("p",tag,"tag"));
      if(lib)card.append(link("PR history →","../?library="+encodeURIComponent(lib.id)+"#leaderboards"));
      const list=node("ol");
      for(const row of rows) {
        const li=node("li");li.append(node("strong",row.title),node("br"),link(row.id+" v"+row.version,exactRecordURL(row)),document.createTextNode(" · "),link("Exact source "+row.source.commit.slice(0,8),sourceURL(row)),node("br"),node("small",row.publishedAt+" · "+row.theoremCount+" listed theorem targets · "+row.authors.join("; ")+" (author identity not verified)"));const p=related(row);
        if(p)li.append(node("br"),link(p.title+" →",href(p)));
        list.append(li);
      }
      card.append(list);root.append(card);
    }
  };
  search.addEventListener("input",render);render();
}
async function load(path){
  const response=await fetch(path);
  if(!response.ok)throw Error("Snapshot unavailable");
  return response.json();
}
try {
  const [data,tracked,claims]=await Promise.all([
    load("./registrations.json"),
    load("../registry.json").then(r=>new Map(r.libraries.map(l=>[normalizeRepo(l.repo),l]))).catch(()=>null),
    loadGraph().catch(()=>({problems:[]}))
  ]);
  show(data,tracked,claims.problems);
}catch(e){status.textContent="Registration snapshot unavailable. See the linked JSON; no zero count inferred.";}
