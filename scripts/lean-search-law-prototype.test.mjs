// SPDX-License-Identifier: 0BSD
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {basename,resolve} from 'node:path';
import {projectLines,checkedTuple,law,limits} from './lean-search-law-prototype.mjs';
import {search} from '../docs/search/search.mjs';
const sha256=b=>createHash('sha256').update(b).digest('hex');
const input=(n,k='theorem',p='A.lean',l=1)=>JSON.stringify({r:law.repo,n,k,p,l});
const unpack=raw=>JSON.parse(raw);
const tuples=p=>p.rows.map(([n,k,i,l])=>[n,k,p.paths[i],l]);
test('dedup crosses output boundaries without conflating same-name different locations',async()=>{
  const source=[input('a'),input('b'),input('a'),input('a','theorem','A.lean',2),
    input('a','def'),input('b'),input('c')],parts=[];
  const counts=await projectLines(source,(raw,part)=>parts.push([unpack(raw),part]),{rows:2});
  assert.deepEqual(counts,{inputRows:7,uniqueRows:5,duplicateRows:2,partitions:3});
  assert.deepEqual(parts.flatMap(([p])=>tuples(p)),[
    ['a','theorem','A.lean',1],['b','theorem','A.lean',1],['a','theorem','A.lean',2],
    ['a','def','A.lean',1],['c','theorem','A.lean',1]]);
  assert.deepEqual(parts.map(([,r])=>[r.firstOrdinal,r.lastOrdinal]),[[1,2],[4,5],[7,7]]);
  assert.throws(()=>checkedTuple(JSON.parse(input('a','theorem','../escape.lean',1))));
  assert.throws(()=>checkedTuple(JSON.parse(input('a','theorem','A.lean',0))));
  assert.throws(()=>checkedTuple(JSON.parse(input('a','unknown','A.lean',1))));
  await assert.rejects(()=>projectLines([input('a')],()=>{},{rows:limits.rows+1}));
});
const pin=JSON.parse(readFileSync('docs/recon/lean-law-source-pins.json'));
test('all 45 source pins are metadata-only and bind the exact historical denominator',()=>{
  assert.equal(pin.sourceShards.length,45);
  assert.equal(new Set(pin.sourceShards.map(p=>p.path)).size,45);
  assert.equal(pin.sourceShards.reduce((n,p)=>n+p.bytes,0),law.providerBytes);
  assert.equal(pin.sourceShards[0].blob,law.shardBlob);
  assert.equal(pin.project.head,law.head);
  assert.equal(pin.project.providerRows,law.providerRows);
  assert.ok(pin.sourceShards.every(p=>/^[a-f0-9]{40}$/.test(p.blob)));
});
const cache=process.env.LAW_PROTOTYPE_CACHE,out=process.env.LAW_PROTOTYPE_OUTPUT;
test('real first shard: exact replay, search tiers/page seams and actual worker cancellation',{skip:!(cache&&out)},async()=>{
  const r=JSON.parse(readFileSync(resolve(out,'receipt.json')));
  const canonical=JSON.parse(readFileSync('docs/recon/lean-law-prototype.json'));
  // Compressed gzip bytes may differ by zlib version. Compare immutable raw
  // bytes, paths, row counts, source pins and first/last ordinals exactly.
  const stable=x=>({...x,parts:x.parts.map(({bytes,sha256,...p})=>p)});
  assert.deepEqual(stable(r),stable(canonical));
  assert.equal(r.corpusComplete,false);assert.equal(r.served,false);assert.equal(r.verifiedSourceShards,1);
  const raw=readFileSync(resolve(cache,law.shard));
  assert.equal(sha256(raw),r.sourceSha256);
  const project={repo:law.repo,head:law.head},paths=new Map(),rows=[],seen=new Set();
  for(const line of gunzipSync(raw).toString('utf8').trimEnd().split('\n')){
    const {n,k,p,l}=JSON.parse(line);
    const key=JSON.stringify([n,k,p,l]);
    if(seen.has(key))continue;seen.add(key);
    if(!paths.has(p))paths.set(p,paths.size);
    rows.push([n,k,paths.get(p),l]);
  }
  const whole={paths:[...paths.keys()],rows},split=r.parts.map(p=>{
    const raw=gunzipSync(readFileSync(resolve(out,p.file)));
    assert.equal(sha256(raw),p.jsonSha256);
    assert.ok(p.count<=limits.rows&&raw.length<=limits.rawBytes);
    return [p,unpack(raw)];
  });
  assert.equal(rows.length,80281);
  assert.deepEqual(split.flatMap(([,p])=>tuples(p)),tuples(whole));
  const cases=[['','',0],['','',1249],['','',1250],['','',2499],['','',2500],
    ['','',Math.ceil(rows.length/20)-1],['Godel.mem_procOf','theorem',0],['Godel','theorem',26],['legal','',3],
    ['__definitely_not_172830_','',0]];
  for(const [q,kind,page] of cases)
    assert.deepEqual(search(split,'declarations',q,kind,page,20),search([[project,whole]],'declarations',q,kind,page,20));
  let events=[],calls=0,compressedBytes=0,peakHeap=0;
  const oldFetch=globalThis.fetch,oldSelf=globalThis.self;
  globalThis.fetch=async (url,{signal}={})=>{
    if(signal?.aborted)throw Error('aborted');
    const b=readFileSync(resolve(out,'decls',basename(url.pathname)));calls++;compressedBytes+=b.length;
    return new Response(b);
  };
  globalThis.self={postMessage:e=>{events.push(e);peakHeap=Math.max(peakHeap,process.memoryUsage().heapUsed);}};
  try{
    await import('../docs/search/search.mjs?law-prototype-worker');
    for(const [id,page,q,kind] of [[1,0,'',''],[2,1250,'',''],[3,0,'Godel.mem_procOf','theorem']]){
      events=[];const started=performance.now(),before=calls,bytesBefore=compressedBytes;
      await self.onmessage({data:{id,tab:'declarations',items:r.parts,q,kind,page,size:20}});
      const last=events.at(-1);
      assert.equal(last.error,undefined);
      assert.equal(events.filter(e=>e.progress).length,4);
      const expected=search([[project,whole]],'declarations',q,kind,page,20);
      assert.deepEqual({count:last.count,rows:last.rows,types:last.types},expected);
      console.log('law worker page',page,'query',q||'(all)','elapsed_ms',Math.round(performance.now()-started),
        'reads',calls-before,'compressed_bytes',compressedBytes-bytesBefore,'sampled_peak_heap',peakHeap);
    }
    events=[];
    const stale=self.onmessage({data:{id:4,tab:'declarations',items:r.parts,q:'Godel',kind:'',page:0,size:20}});
    await self.onmessage({data:{id:5,cancel:true}});await stale;
    assert.ok(events.every(e=>e.id!==4||e.progress),'Canceled query returned a result or error');
  }finally{
    globalThis.fetch=oldFetch;if(oldSelf===undefined)delete globalThis.self;else globalThis.self=oldSelf;
  }
});
