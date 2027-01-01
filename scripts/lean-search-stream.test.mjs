// SPDX-License-Identifier: 0BSD
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {normalize,search} from '../docs/search/search.mjs';
const bundle=JSON.parse(readFileSync('docs/search/declarations.json'));
const projects=bundle.projects.filter(p=>!p.partitions);
const manifest={projects,count:projects.reduce((n,p)=>n+p.count,0)};
const load=p=>JSON.parse(gunzipSync(readFileSync('docs/search/'+p.file)));
// Original exact matching/tier semantics: retained as a regression oracle only.
function reference(data,tab,q,kind,page,size){
  const query=normalize(q.trim()),terms=query.split(/\s+/),bins=[[],[],[],[]],stop=(page+1)*size;
  let count=0;const types=new Set();
  for(const [p,{rows,paths}] of data)for(const row of rows){
    const mod=tab==='modules',type=mod?'module':row[1];
    if(!mod)types.add(type);
    if(kind&&type!==kind)continue;
    const path=mod?row:paths[row[2]],title=mod?path.slice(0,-5).replaceAll('/','.'):row[0];
    const key=query?normalize(title):'';
    if(query&&!terms.every(t=>key.includes(t)||(!mod&&normalize(path).includes(t))))continue;
    const tier=!query?3:key===query?0:key.endsWith('.'+query)?1:key.startsWith(query)||key.includes('.'+query)?2:3;
    count++;
    if(bins[tier].length<stop)bins[tier].push({title,path,type,line:mod?null:row[3],repo:p.repo,head:p.head});
  }
  return {count,rows:bins.flat().slice(page*size,stop),types:[...types].sort()};
}
test('bounded page windows exactly preserve ranked source order and late-page queries',()=>{
  const data=manifest.projects.map(p=>[p,load(p)]);
  const last=Math.ceil(manifest.count/20)-1;
  const cases=[['', '',0],['', '',25],['','',last],['eq','theorem',0],
    ['eq','theorem',26],['finite group','',1],['not_a_known_symbol_934984440','',0]];
  for(const [q,kind,page] of cases){
    const a=performance.now();
    const bounded=search(data,'declarations',q,kind,page,20);
    const b=performance.now();
    const expected=reference(data,'declarations',q,kind,page,20);
    assert.deepEqual(bounded,expected);
    console.log('query',JSON.stringify(q),kind||'all',page,'bounded_ms',Math.round(b-a),'oracle_ms',Math.round(performance.now()-b),'hits',bounded.count);
  }
});
test('actual worker scans 30 exact payloads, emits progress, and ignores canceled queries',async()=>{
  const originalFetch=globalThis.fetch,originalSelf=globalThis.self;
  let calls=0,bytes=0,events=[],peakHeap=0;
  globalThis.fetch=async (url,{signal}={})=>{
    if(signal?.aborted)throw Error('aborted');
    const b=readFileSync(fileURLToPath(url));calls++;bytes+=b.length;return new Response(b);
  };
  globalThis.self={postMessage:event=>{events.push(event);peakHeap=Math.max(peakHeap,process.memoryUsage().heapUsed);}};
  try{
    await import('../docs/search/search.mjs?worker-regression');
    const query=async (id,page)=>{
      const start=performance.now(),before=calls,beforeBytes=bytes;events=[];peakHeap=0;
      await self.onmessage({data:{id,tab:'declarations',items:manifest.projects,q:'',kind:'',page,size:20}});
      assert.equal(events.filter(e=>e.progress).length,30);
      assert.deepEqual(events.filter(e=>e.progress).at(-1).progress,{done:30,total:30});
      const last=events.at(-1);assert.equal(last.error,undefined);assert.equal(last.count,manifest.count);
      // Empty-query global ordering is the project order; no need to retain the
      // full corpus to independently compute the first and last page fixtures.
      const p=page?manifest.projects.at(-1):manifest.projects[0],payload=load(p);
      const wanted=page?payload.rows.slice(-(manifest.count-page*20)):payload.rows.slice(0,20);
      assert.deepEqual(last.rows,wanted.map(r=>({title:r[0],path:payload.paths[r[2]],type:r[1],
        line:r[3],repo:p.repo,head:p.head})));
      assert.ok(last.types.includes('theorem'));
      console.log('worker page',page,'elapsed_ms',Math.round(performance.now()-start),
        'reads',calls-before,'compressed_bytes',bytes-beforeBytes,'peak_progress_heap',peakHeap,
        'max_rss_kib',process.resourceUsage().maxRSS);
    };
    await query(1,0);
    await query(2,Math.ceil(manifest.count/20)-1);
    events=[];
    const stale=self.onmessage({data:{id:3,tab:'declarations',items:manifest.projects,q:'eq',kind:'',page:0,size:20}});
    await self.onmessage({data:{id:4,cancel:true}});
    await stale;
    assert.ok(events.every(e=>e.id!==3||e.progress),'Canceled query returned a result or error');
  }finally{
    globalThis.fetch=originalFetch;
    if(originalSelf===undefined)delete globalThis.self;else globalThis.self=originalSelf;
  }
});
