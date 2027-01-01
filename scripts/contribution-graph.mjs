// SPDX-License-Identifier: 0BSD
// Offline graph assembly: explicit bounded observations + pinned existing reuse pilot.
import {readFile,writeFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {pathToFileURL} from "node:url";
import {validateGraph} from "../docs/contribution-graph/model.mjs";
const root=new URL("../docs/",import.meta.url);
const cmp=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
export function buildGraph(observations,reuse){
 const g=structuredClone(observations),nodes=new Map(g.nodes.map(n=>[n.id,n]));
 if(g.reuseSnapshot.observedAt!==reuse.observedAt)throw Error("Reuse snapshot timestamp mismatch");
 const repo="repo:matheconlib/matheconlib",pr=n=>"pr:matheconlib/matheconlib#"+n;
 const status=w=>w.merged?"merged-at-observation":w.draft?"draft-at-observation":"open-at-observation";
 function work(w){
  const n=nodes.get(pr(w.number));
  if(!n||n.head!==w.head||n.author!=="gh:"+w.actor.id||n.status!==status(w))throw Error("Pinned reuse work snapshot mismatch");
  return n;
 }
 for(const group of reuse.groups){
  const c=work(group.client).id;
  for(const e of group.edges){
   const p=work(e.provider).id,id="decl:"+e.provider.number+":"+e.declaration;
   if(!nodes.has(id)){
    const n={id,type:"decl",label:e.declaration,provider:p,repo,source:e.definition};
    g.nodes.push(n);nodes.set(id,n);
    g.edges.push({id:"defines:"+id,kind:"definition-source",nodes:[p,id,repo],label:"Exact declaration in provider source",detail:"Pinned source attribution; does not assign sole authorship.",sources:[{label:"Provider declaration",url:e.definition.url}],status:nodes.get(p).status});
   }else if(nodes.get(id).source.url!==e.definition.url)throw Error("Conflicting provider declaration pin");
   g.edges.push({id:"native-use:"+p+"|"+id+"|"+c,kind:"native-use",nodes:[p,id,c,repo],provider:p,client:c,declaration:id,label:"Observed native invocation",detail:group.description+" Client and provider statuses reflect the pinned reuse pilot.",sources:[{label:"Provider declaration",url:e.definition.url},{label:"Resolved client definition",url:e.resolvedDefinition.url},{label:"Client invocation",url:e.use.url},{label:"Exact-head client CI",url:group.verification.upstreamCI}],status:nodes.get(c).status});
  }
 }
 g.nodes.sort(cmp);g.edges.sort(cmp);return validateGraph(g);
}
export async function generate({check=false}={}){
 const read=p=>readFile(new URL(p,root));
 const obs=JSON.parse(await read("contribution-graph/observations.json")),raw=await read("reuse/pilot.json");
 const blob=createHash("sha1").update(Buffer.from("blob "+raw.length+"\0")).update(raw).digest("hex");
 if(blob!==obs.reuseSnapshot.blob)throw Error("Pinned reuse source blob changed; review observations before generating");
 const g=buildGraph(obs,JSON.parse(raw)),output=JSON.stringify(g,null,2)+"\n";
 const dest=new URL("contribution-graph/pilot.json",root);
 if(check){if((await readFile(dest,"utf8"))!==output)throw Error("Generated graph is stale")}else await writeFile(dest,output);
 return g;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const g=await generate({check:process.argv.includes("--check")});console.log("Verified graph assembly",g.nodes.length,"nodes,",g.edges.length,"typed relations");
}
