// SPDX-License-Identifier: 0BSD
// Usage: GITHUB_TOKEN=... node scripts/release-radar.mjs --prior <json> --out <json>
// Writes only the requested local artifact. No push, workflow dispatch, repository code or scoring.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {dirname} from 'node:path';
import {validateSnapshot} from '../docs/radar/validate.mjs';
import {pollRadar} from '../docs/radar/model.mjs';

const args=process.argv.slice(2);
const priorPath=args[args.indexOf('--prior')+1], outPath=args[args.indexOf('--out')+1];
if(args.length!==4 || !args.includes('--prior') || !args.includes('--out') || !priorPath || !outPath || priorPath===outPath)
  throw Error('Use --prior existing.json --out new.json (distinct paths)');
if(!process.env.GITHUB_TOKEN) throw Error('Authenticated read-only GitHub token required for 15-minute request budget');
const prior=JSON.parse(await readFile(priorPath,'utf8'));
validateSnapshot(prior);
const cache={...(prior.cache??{})};
let budget=35, blocked=null;
async function read(endpoint,project) {
  if(!endpoint.startsWith('/repos/') && !endpoint.startsWith('/users/Svyable/repos?'))
    throw Error('Unexpected API endpoint');
  if(blocked) return {ok:false,error:blocked};
  if(budget--<=0) return {ok:false,error:'request-budget'};
  const saved=cache[endpoint];
  try {
    const response=await fetch('https://api.github.com'+endpoint,{headers:{
      Accept:'application/vnd.github+json',Authorization:'Bearer '+process.env.GITHUB_TOKEN,
      'X-GitHub-Api-Version':'2022-11-28',...(saved?.etag?{'If-None-Match':saved.etag}:{})
    },redirect:'error',signal:AbortSignal.timeout(12000)});
    if(response.status===304){
      if(!saved) return {ok:false,error:'304-without-cache'};
      return {ok:true,value:saved.value,next:saved.next};
    }
    if(response.status===403||response.status===429){
      const retry=response.headers.get('retry-after');
      const reset=response.headers.get('x-ratelimit-reset');
      blocked='api-'+response.status+(retry?' retry-after='+retry:reset?' reset='+reset:'');
      return {ok:false,error:blocked};
    }
    if(!response.ok) return {ok:false,error:'http-'+response.status};
    // Project BEFORE saving: public repository IDs and source hashes only; no raw bodies/token.
    const value=project(await response.json());
    const next=/<[^>]+>;\s*rel="next"/.test(response.headers.get('link')??'');
    cache[endpoint]={etag:response.headers.get('etag'),value,next};
    return {ok:true,value,next};
  }catch(error){return {ok:false,error:error.name==='TimeoutError'?'timeout':'request-or-shape-error'};}
}
const snapshot=await pollRadar(prior,read,new Date().toISOString());
// Cache only mutable endpoints and the current immutable path for each source; no unbounded path history.
const currentPaths=new Set(snapshot.sources.filter(r=>r.head&&r.path)
  .map(r=>'/repos/'+r.name+'/contents/'+r.path+'?ref='+r.head));
for(const r of snapshot.sources)if(r.catalogBlob&&r.head)currentPaths.add('/repos/'+r.name+'/contents/CONTENTS.md?ref='+r.head);
snapshot.cache=Object.fromEntries(Object.entries(cache).filter(([k])=>!k.includes('/contents/')||currentPaths.has(k)));
snapshot.poll={kind:'github-rest',attemptedAt:snapshot.observedAt,requests:35-Math.max(0,budget),blocked};
validateSnapshot(snapshot);
await mkdir(dirname(outPath),{recursive:true});
await writeFile(outPath,JSON.stringify(snapshot,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({observedAt:snapshot.observedAt,requests:35-Math.max(0,budget),
  inventory:snapshot.inventory.status,sources:snapshot.sources.length,blocked}));
