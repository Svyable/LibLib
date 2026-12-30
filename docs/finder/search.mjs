// SPDX-License-Identifier: 0BSD
// Worker search. No requests leave this origin. Store one compressed projection per project.
const cache=new Map();
async function read(item,tab) {
  const key=item.file;
  if(cache.has(key))return cache.get(key);
  if(!/^(modules|decls)\/[\w.-]+\.bin$/.test(key)) throw Error('Invalid shard name');
  if(!('DecompressionStream' in globalThis)) throw Error('Gzip support is required. Use a current browser.');
  const url=new URL(key,import.meta.url);
  url.searchParams.set('v',item.sha256.slice(0,12));
  const response=await fetch(url);
  if(!response.ok)throw Error('Unable to read '+item.repo);
  const buffer=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const hash=await crypto.subtle.digest('SHA-256',buffer);
  if(Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')!==item.jsonSha256)
    throw Error('Snapshot mismatch for '+item.repo);
  const payload=JSON.parse(new TextDecoder().decode(buffer));
  const rows=tab==='modules'?payload:payload.rows;
  if(rows.length!==item.count)throw Error('Incomplete index for '+item.repo);
  const loaded={rows,paths:payload.paths};
  cache.set(key,loaded);
  return loaded;
}
export const normalize = s => s.toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'').replaceAll('/','.').replace(/\.lean$/,'');
export function search(data,tab,q,kind,page,size) {
  const query=normalize(q.trim()), terms=query.split(/\s+/), bins=[[],[],[],[]];
  const stop=(page+1)*size;
  let count=0;
  const types=new Set();
  for (const [project,loaded] of data) {
    const {rows,paths}=loaded;
    const mod=tab==='modules';
    for(const row of rows) {
      const type=mod?'module':row[1];
      if(!mod)types.add(type);
      if(kind && type!==kind)continue;
      const path=mod?row:paths[row[2]];
      const title=mod?path.slice(0,-5).replaceAll('/','.'):row[0];
      const key=query?normalize(title):'';
      if(query && !terms.every(term=>key.includes(term)||(!mod && normalize(path).includes(term))))continue;
      const tier=!query?3:key===query?0:key.endsWith('.'+query)?1:
        key.startsWith(query)||key.includes('.'+query)?2:3;
      count++;
      if(bins[tier].length<stop) bins[tier].push({title,path,type,line:mod?null:row[3],repo:project.repo,head:project.head});
    }
  }
  return {count,rows:bins.flat().slice(page*size,stop),types:[...types].sort()};
}

if(typeof self!=='undefined' && typeof document==='undefined') {
  let latest=0;
  self.onmessage=async ({data})=>{
    const {id,tab,items,q,kind,page,size}=data;
    latest=id;
    try{
      const projects=[];
      for(const item of items) {
        if(id!==latest)return;
        const loaded=await read(item,tab);
        projects.push([item,loaded]);
      }
      if(id===latest)self.postMessage({id,...search(projects,tab,q,kind,page,size)});
    }catch(e){cache.clear();self.postMessage({id,error:e.message})}
  };
}
