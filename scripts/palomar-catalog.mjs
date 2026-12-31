// SPDX-License-Identifier: 0BSD
import {readFile,writeFile,rename} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {API,PROTOCOL,MAX_BYTES,collect,validateCatalog,pageIdentity,sameRelease,projectRow} from '../docs/registrations/catalog.mjs';
const output=process.argv[2];
if(!output)throw Error('Usage: node scripts/palomar-catalog.mjs OUTPUT [--require]');
const required=process.argv.includes('--require');
const previousURL='https://svyable.github.io/LibLib/registrations/catalog.json';
const deadline=Date.now()+7*60*1000;
const now=()=>new Date().toISOString();
const hash=entries=>createHash('sha256').update(JSON.stringify(entries)).digest('hex');
async function boundedJSON(url,maxBytes){
  const remaining=deadline-Date.now();if(remaining<=0)throw Error('refresh time budget exceeded');
  const res=await fetch(url,{signal:AbortSignal.timeout(Math.min(remaining,20000)),redirect:'error',headers:{accept:'application/json'}});
  if(!res.ok)throw Error('public source HTTP '+res.status);
  const reader=res.body.getReader();let len=0;const chunks=[];
  try{
    for(;;){const {done,value}=await reader.read();if(done)break;
      len+=value.byteLength;if(len>maxBytes)throw Error('response size budget exceeded');chunks.push(value)}
  }finally{await reader.cancel().catch(()=>{})}
  return JSON.parse(Buffer.concat(chunks,len).toString('utf8'));
}
function checked(c){validateCatalog(c);if(c.entriesSha256!==hash(c.entries))throw Error('snapshot digest mismatch');return c}
let previous;
try{previous=checked(JSON.parse(await readFile(output,'utf8')))}catch{}
if(!previous&&!required)try{previous=checked(await boundedJSON(previousURL,MAX_BYTES))}catch{}
const fetchPage=cursor=>{
  const url=new URL(API);if(cursor!==null)url.searchParams.set('cursor',cursor);
  return boundedJSON(url,512*1024);
};
let catalog;
try{
  const first=await fetchPage(null);pageIdentity(first);
  if(previous&&sameRelease(previous,first)){
    const entries=new Map(previous.entries.map(e=>[e.id,e]));
    if(!first.entries.every(e=>JSON.stringify(entries.get(e.id))===JSON.stringify(projectRow(e))))throw Error('cached first-page mismatch');
    catalog={...previous,status:'current',lastAttempt:now()};
  }else catalog=await collect(fetchPage,{first,now});
  catalog.entriesSha256=hash(catalog.entries);
  checked(catalog);
  console.log(JSON.stringify({status:catalog.status,revision:catalog.revision,release:catalog.release,
    pages:catalog.pages,results:catalog.entries.length,reportedProjects:catalog.reportedTotals.projects,
    observedSourceRepos:new Set(catalog.entries.flatMap(e=>e.source?[e.source.repository.toLowerCase()]:[])).size,
    sourceOmitted:catalog.entries.filter(e=>e.sourceOmitted).length,digest:catalog.entriesSha256}));
}catch(e){
  console.warn('Palomar full catalog refresh incomplete: '+e.message);
  if(required)throw e;
  catalog=previous?{...previous,status:'stale',lastAttempt:now()}:
    {schemaVersion:1,sourceProtocol:PROTOCOL,sourceURL:API,license:'CC0',coverage:'unavailable',
      status:'unavailable',lastAttempt:now(),entries:[]};
}
const bytes=JSON.stringify(catalog)+'\n';
if(Buffer.byteLength(bytes)>MAX_BYTES)throw Error('catalog exceeds output budget');
await writeFile(output+'.tmp',bytes);await rename(output+'.tmp',output);
console.log('Palomar snapshot bytes: '+Buffer.byteLength(bytes));
