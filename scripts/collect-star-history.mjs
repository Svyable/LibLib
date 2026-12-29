// SPDX-License-Identifier: 0BSD
// Explicit bounded public REST pilot. Not connected to a workflow.
// Usage: node scripts/collect-star-history.mjs <checked identity seed> <new output path>
import {readFile,writeFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";
import {API_VERSION,DOCS,SCOPE,IDENTITY_SEED,MAX_PAGES,pageURL,parseLink,selectTargets,validateSnapshot} from "../docs/star-history/model.mjs";
export const digest=raw=>createHash("sha256").update(raw).digest("hex");
export function verifyPayloads(snapshot){
 for(const p of snapshot.projects.flatMap(r=>r.pages))if(digest(JSON.stringify(p.weeks))!==p.sha256)throw Error("Exact compact response byte digest mismatch");
 return snapshot;
}
export async function collect({seed,request,now=()=>new Date().toISOString()}){
 const targets=selectTargets(seed),projects=[],start=now();
 let cursor=0,globalStop=false;
 async function worker(){for(;;){
  const index=cursor++;if(index>=targets.length)return;
  const t=targets[index],p={...t,pages:[],error:null};
  for(let page=1;page<=MAX_PAGES;page++){
   const url=pageURL(t.repo,t.id,page);
   if(globalStop){p.error={key:t.key,page,url,status:"not-sampled",message:"Rate limit safety budget"};break}
   const requestedAt=now();
   try{
    const res=await request(url);
    if(res.status===429||(res.status===403&&(res.headers.get("x-ratelimit-remaining")==="0"||res.headers.get("retry-after"))))globalStop=true;
    if(!res.ok){p.error={key:t.key,page,url,status:res.status,message:"Public REST request failed"};break}
    const text=await res.text(),retrievedAt=now(),weeks=JSON.parse(text);
    // Observed endpoint uses compact JSON. Reject other serialization rather
    // than claim the normalized digest represents the actual raw response.
    if(JSON.stringify(weeks)!==text)throw Error("Unsupported raw JSON serialization");
    const link=res.headers.get("link"),apiVersion=res.headers.get("x-github-api-version-selected");
    const record={key:t.key,repository:t.repo,githubRepositoryId:t.id,page,url,requestedAt,retrievedAt,httpStatus:res.status,responseDate:res.headers.get("date"),apiVersion,link,sha256:digest(text),weeks,rateRemaining:res.headers.get("x-ratelimit-remaining")};
    const links=parseLink(link,t.id,page);
    p.pages.push(record);
    const remaining=res.headers.get("x-ratelimit-remaining");
    if(remaining!==null&&Number(remaining)<=10)globalStop=true;
    if(!links.next)break;
   }catch(e){p.error={key:t.key,page,url,status:"unavailable",message:"Public REST response unavailable or invalid"};break}
  }
  projects[index]=p;
 }}
 await Promise.all(Array.from({length:3},worker));
 const snapshot={schemaVersion:1,kind:"github-star-creation-history",apiVersion:API_VERSION,officialDocs:DOCS,identitySeed:IDENTITY_SEED,scope:SCOPE,observedBetweenUTC:[start,now()],projects};
 return verifyPayloads(validateSnapshot(snapshot,seed));
}
async function main(){
 const [seedPath,outPath]=process.argv.slice(2);if(!seedPath||!outPath)throw Error("Usage: node scripts/collect-star-history.mjs <checked identity seed> <new output path>");
 const bytes=await readFile(seedPath);if(digest(bytes)!==IDENTITY_SEED.sha256)throw Error("Identity seed exact bytes changed");
 const seed=JSON.parse(bytes.toString("utf8"));
 const request=url=>fetch(url,{headers:{"Accept":"application/vnd.github+json","X-GitHub-Api-Version":API_VERSION,"User-Agent":"LibLib bounded aggregate public star-creation pilot"},redirect:"error",signal:AbortSignal.timeout(20000)});
 const snapshot=await collect({seed,request});
 await writeFile(outPath,JSON.stringify(snapshot,null,2)+"\n",{flag:"wx"});
 console.log("Bounded star history: "+snapshot.projects.length+" projects, "+snapshot.projects.reduce((n,p)=>n+p.pages.length,0)+" exact pages. No net-stock inference.");
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
