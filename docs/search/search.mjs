// SPDX-License-Identifier: 0BSD
// Worker search. No requests leave this origin. Keep a bounded LRU of parsed payloads.
import {validKindCounts} from './partitions.mjs';
import {BITS,BYTE_COUNT,SEEDS,maybeMatches} from './trigrams.mjs';
const cache=new Map(),synopsisCache=new Map();
const CACHE_ROWS=250000,CACHE_BYTES=32*1024*1024,PREFIX_LIMIT=512;
let cachedRows=0,cachedBytes=0;
function clearCache(){
  cache.clear();synopsisCache.clear();cachedRows=0;cachedBytes=0;
}
function evictFor(n,bytes){
  while(cache.size&&(cachedRows+n>CACHE_ROWS||cachedBytes+bytes>CACHE_BYTES)){
    const k=cache.keys().next().value,e=cache.get(k);
    cachedRows-=e.loaded.rows.length;cachedBytes-=e.bytes;cache.delete(k);
  }
}
function remember(key,loaded,bytes){
  const n=loaded.rows.length;
  if(n>CACHE_ROWS||bytes>CACHE_BYTES)return;
  evictFor(n,bytes);
  cache.set(key,{loaded,bytes});cachedRows+=n;cachedBytes+=bytes;
}
function checkedKinds(item,loaded){
  if(item.kindCounts!==undefined){
    if(!validKindCounts(item.kindCounts,item.count))throw Error('Invalid kind metadata');
    if(!loaded.kindCounts){
      const counts={};for(const r of loaded.rows)counts[r[1]]=(counts[r[1]]||0)+1;
      loaded.kindCounts=counts;
    }
    if(Object.keys(loaded.kindCounts).length!==Object.keys(item.kindCounts).length||
      Object.entries(loaded.kindCounts).some(([k,v])=>item.kindCounts[k]!==v))
      throw Error('Kind metadata mismatch for '+item.repo);
  }
  return loaded;
}
async function read(item,tab,signal) {
  const key=item.file+':'+item.sha256;
  if(cache.has(key)){
    const e=cache.get(key);cache.delete(key);cache.set(key,e);return checkedKinds(item,e.loaded);
  }
  if(!/^(modules|decls)\/[\w.-]+\.bin$/.test(item.file)) throw Error('Invalid shard name');
  if(!('DecompressionStream' in globalThis)) throw Error('Gzip support is required. Use a current browser.');
  const url=new URL(item.file,import.meta.url);
  url.searchParams.set('v',item.sha256.slice(0,12));
  if(item.count>CACHE_ROWS)throw Error('Index shard exceeds row budget for '+item.repo);
  evictFor(item.count,0);
  const response=await fetch(url,{signal});
  if(!response.ok)throw Error('Unable to read '+item.repo);
  // Limit decoded bytes before creating a large JSON object.
  const reader=response.body.pipeThrough(new DecompressionStream('gzip')).getReader();
  const chunks=[];let bytes=0;
  try{
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      if(signal?.aborted)throw Error('Search canceled');
      bytes+=value.byteLength;
      if(bytes>CACHE_BYTES)throw Error('Index shard exceeds decoded byte budget for '+item.repo);
      evictFor(item.count,bytes);
      chunks.push(value);
    }
  }catch(e){await reader.cancel().catch(()=>{});throw e;}
  const buffer=new Uint8Array(bytes);let pos=0;
  for(const chunk of chunks){buffer.set(chunk,pos);pos+=chunk.byteLength;}
  const hash=await crypto.subtle.digest('SHA-256',buffer);
  if(Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')!==item.jsonSha256)
    throw Error('Snapshot mismatch for '+item.repo);
  const payload=JSON.parse(new TextDecoder().decode(buffer));
  const rows=tab==='modules'?payload:payload.rows;
  if(rows.length!==item.count||rows.length>CACHE_ROWS)throw Error('Incomplete or oversized index for '+item.repo);
  const loaded=checkedKinds(item,{rows,paths:payload.paths});
  if(signal?.aborted)throw Error('Search canceled');
  // A concurrent read canceled by a newer search may not insert duplicate cache accounting.
  if(cache.has(key))return cache.get(key).loaded;
  remember(key,loaded,bytes);
  return loaded;
}
async function synopsis(desc,signal){
  if(!desc||desc.file!=='decls/law-synopsis.json'||!/^[a-f0-9]{64}$/.test(desc.sha256)||
    !Number.isSafeInteger(desc.bytes)||desc.bytes<=0||desc.bytes>4*1024*1024)throw Error('Invalid synopsis metadata');
  if(synopsisCache.has(desc.sha256))return synopsisCache.get(desc.sha256);
  const url=new URL(desc.file,import.meta.url);url.searchParams.set('v',desc.sha256.slice(0,12));
  const response=await fetch(url,{signal});
  if(!response.ok)throw Error('Synopsis unavailable');
  const reader=response.body.getReader(),chunks=[];let n=0;
  try{
    for(;;){
      const {done,value}=await reader.read();if(done)break;
      n+=value.length;if(n>desc.bytes)throw Error('Oversized synopsis');chunks.push(value);
    }
  }catch(e){await reader.cancel().catch(()=>{});throw e;}
  if(n!==desc.bytes)throw Error('Incomplete synopsis');
  const buffer=new Uint8Array(n);let pos=0;
  for(const b of chunks){buffer.set(b,pos);pos+=b.length;}
  const digest=await crypto.subtle.digest('SHA-256',buffer);
  if(Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')!==desc.sha256)
    throw Error('Synopsis digest mismatch');
  const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer));
  if(data.schemaVersion!==1||data.bitCount!==BITS||JSON.stringify(data.seeds)!==JSON.stringify(SEEDS)||
    !Array.isArray(data.entries))throw Error('Unknown synopsis encoding');
  const map=new Map();
  for(const e of data.entries){
    if(typeof e.id!=='string'||map.has(e.id)||!/^[a-f0-9]{64}$/.test(e.jsonSha256)||
      typeof e.bits!=='string'||e.bits.length!==4*Math.ceil(BYTE_COUNT/3))throw Error('Invalid synopsis entry');
    const raw=atob(e.bits);if(raw.length!==BYTE_COUNT)throw Error('Bad synopsis bits');
    map.set(e.id,{jsonSha256:e.jsonSha256,bits:Uint8Array.from(raw,c=>c.charCodeAt(0))});
  }
  if(signal?.aborted)throw Error('Search canceled');
  const decoded={repo:data.repo,head:data.head,map};
  synopsisCache.set(desc.sha256,decoded);return decoded;
}
// A synopsis is a verified superset of trigrams from every normalized name and
// path in its exact partition. Any invalid, missing or unindexable case scans.
async function candidate(item,terms,local,signal){
  if(!item.synopsis||!terms.some(t=>t.length>=3))return true;
  const key=item.synopsis.sha256;
  if(!local.has(key)){
    try{local.set(key,await synopsis(item.synopsis,signal));}
    catch(e){if(signal?.aborted)throw e;local.set(key,null);}
  }
  const data=local.get(key),entry=data?.map.get(item.id);
  if(!entry||data.repo!==item.repo||data.head!==item.head||entry.jsonSha256!==item.jsonSha256)return true;
  return maybeMatches(entry.bits,terms);
}
export const normalize = s => s.toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'').replaceAll('/','.').replace(/\.lean$/,'');
const blank=()=>[0,0,0,0];
const buckets=()=>[[],[],[],[]];
function scanner(tab,q,kind){
  const query=normalize(q.trim()),terms=query.split(/\s+/),mod=tab==='modules';
  return (project,loaded,select,emit,types)=>{
    const counts=blank(),{rows,paths}=loaded;
    for(const row of rows){
      const type=mod?'module':row[1];
      if(!mod&&types)types.add(type);
      if(kind&&type!==kind)continue;
      let tier=3,path,title;
      if(query){
        path=mod?row:paths[row[2]];
        title=mod?path.slice(0,-5).replaceAll('/','.'):row[0];
        const key=normalize(title);
        if(!terms.every(term=>key.includes(term)||(!mod&&normalize(path).includes(term))))continue;
        tier=key===query?0:key.endsWith('.'+query)?1:
          key.startsWith(query)||key.includes('.'+query)?2:3;
      }
      const rank=counts[tier]++;
      if(select&&select(tier,rank)){
        // No closure or result object is allocated for a nonselected match.
        path??=mod?row:paths[row[2]];
        title??=mod?path.slice(0,-5).replaceAll('/','.'):row[0];
        emit(tier,{title,path,type,line:mod?null:row[3],repo:project.repo,head:project.head});
      }
    }
    return counts;
  };
}
function windows(totals,page,size){
  let offset=0;const start=page*size,end=start+size;
  return totals.map(n=>{
    const w=[Math.max(0,start-offset),Math.min(n,end-offset)];
    offset+=n;return w;
  });
}
function intersects(counts,offsets,targets){
  return counts.some((n,i)=>n&&targets[i][0]<targets[i][1]&&offsets[i]<targets[i][1]&&offsets[i]+n>targets[i][0]);
}
function accumulate(totals,counts){counts.forEach((n,i)=>totals[i]+=n);}
function collect(scan,project,loaded,offsets,targets,bins){
  scan(project,loaded,(tier,rank)=>{
    const pos=offsets[tier]+rank,[lo,hi]=targets[tier];
    return pos>=lo&&pos<hi;
  },(tier,row)=>bins[tier].push(row));
}
const result=(totals,rows,types)=>({count:totals.reduce((n,v)=>n+v,0),rows,types:[...types].sort()});

// Exact same tier and source-row order as the historical search. The prefix
// fast path visits each project once for normal early pages. Deep pages count
// then materialize only the requested page, never all preceding results.
export function search(data,tab,q,kind,page,size) {
  const scan=scanner(tab,q,kind),totals=blank(),types=new Set(),prefix=buckets();
  const stop=(page+1)*size,small=stop<=PREFIX_LIMIT;
  const counts=data.map(([project,loaded])=>{
    const c=scan(project,loaded,small?tier=>prefix[tier].length<stop:null,
      (tier,row)=>prefix[tier].push(row),types);
    accumulate(totals,c);return c;
  });
  if(small)return result(totals,prefix.flat().slice(page*size,stop),types);
  const targets=windows(totals,page,size),offsets=blank(),bins=buckets();
  data.forEach(([project,loaded],i)=>{
    if(intersects(counts[i],offsets,targets))collect(scan,project,loaded,offsets,targets,bins);
    accumulate(offsets,counts[i]);
  });
  return result(totals,bins.flat(),types);
}

if(typeof self!=='undefined' && typeof document==='undefined') {
  let latest=0,controller;
  self.onmessage=async ({data})=>{
    const {id,tab,items,q,kind,page,size}=data;
    latest=id;controller?.abort();
    if(data.cancel)return;
    controller=new AbortController();
    const signal=controller.signal,scan=scanner(tab,q,kind),totals=blank(),types=new Set();
    const query=normalize(q.trim()),terms=query.split(/\s+/),localSynopsis=new Map();
    const prefix=buckets(),counts=[],stop=(page+1)*size,small=stop<=PREFIX_LIMIT;
    const current=()=>id===latest&&!signal.aborted;
    // A task-turn yield lets new requests cancel even when the payload is cached.
    const yieldTask=()=>new Promise(resolve=>setTimeout(resolve,0));
    try{
      for(const item of items){
        if(!current())return;
        const metadata=tab==='declarations'&&validKindCounts(item.kindCounts,item.count);
        let c;
        if(metadata){
          for(const k of Object.keys(item.kindCounts))types.add(k);
          if(kind&&!item.kindCounts[kind])c=blank();
          else if(!query){
            c=blank();c[3]=kind?item.kindCounts[kind]:item.count;
            if(small&&c[3]&&prefix[3].length<stop){
              const loaded=await read(item,tab,signal);
              if(!current())return;
              const actual=scan(item,loaded,tier=>prefix[tier].length<stop,(tier,row)=>prefix[tier].push(row),types);
              if(actual[3]!==c[3])throw Error('Kind count does not match '+item.repo);
            }
          }else if(!(await candidate(item,terms,localSynopsis,signal)))c=blank();
        }
        if(!c){
          const loaded=await read(item,tab,signal);
          if(!current())return;
          c=scan(item,loaded,small?tier=>prefix[tier].length<stop:null,
            (tier,row)=>prefix[tier].push(row),types);
        }
        if(!current())return;
        counts.push(c);accumulate(totals,c);
        self.postMessage({id,progress:{done:counts.length,total:items.length}});
        await yieldTask();
      }
      if(!current())return;
      if(small){self.postMessage({id,...result(totals,prefix.flat().slice(page*size,stop),types)});return;}
      const targets=windows(totals,page,size),offsets=blank(),bins=buckets();
      for(const [i,item] of items.entries()){
        if(!current())return;
        if(intersects(counts[i],offsets,targets)){
          const loaded=await read(item,tab,signal);
          if(!current())return;
          collect(scan,item,loaded,offsets,targets,bins);
          await yieldTask();
        }
        accumulate(offsets,counts[i]);
      }
      if(current())self.postMessage({id,...result(totals,bins.flat(),types)});
    }catch(e){if(current()){clearCache();self.postMessage({id,error:e.message});}}
  };
}
