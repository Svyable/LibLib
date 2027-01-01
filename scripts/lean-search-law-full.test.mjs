// SPDX-License-Identifier: 0BSD
// The real capped worker is tested against the independent external-sort oracle,
// without loading all projected tuples into a Node object or array.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {basename,resolve} from 'node:path';

const out=process.env.LAW_FULL_OUT,verify=process.env.LAW_FULL_VERIFY;
test('disk corpus worker matches independent streamed ordinal/name oracle and cancels stale requests',
  {skip:!(out&&verify),timeout:300000},async()=>{
    const receipt=JSON.parse(readFileSync(resolve(out,'receipt.json')));
    const replay=JSON.parse(readFileSync(resolve(verify,'independent-receipt.json')));
    assert.equal(receipt.served,false);assert.equal(replay.served,false);
    assert.equal(receipt.corpusComplete,replay.corpusComplete);
    assert.equal(receipt.verifiedSourceShards,replay.verifiedSourceShards);
    assert.equal(receipt.sourceRows,replay.sourceRows);
    assert.equal(receipt.uniqueRows,replay.uniqueRows);
    assert.equal(receipt.parts.length,replay.verifiedOutputPartitions);
    let events=[],calls=0,transferred=0,peakHeap=0;
    const oldFetch=globalThis.fetch,oldSelf=globalThis.self;
    globalThis.fetch=async (url,{signal}={})=>{
      if(signal?.aborted)throw Error('aborted');
      const b=readFileSync(resolve(out,'decls',basename(url.pathname)));calls++;transferred+=b.length;
      return new Response(b);
    };
    globalThis.self={postMessage:e=>{events.push(e);peakHeap=Math.max(peakHeap,process.memoryUsage().heapUsed);}};
    try{
      await import('../docs/search/search.mjs?law-full-external-oracle');
      // Test all independent query fixtures, including empty-query page seams,
      // final page, a kind filter and two exact named source locations.
      for(const [j,c] of replay.oracle.cases.entries()){
        const id=j+1,start=performance.now(),before=calls,byteBefore=transferred;
        events=[];peakHeap=0;
        await self.onmessage({data:{id,tab:'declarations',items:receipt.parts,q:c.query,kind:c.kind,page:c.page,size:20}});
        const final=events.at(-1);
        assert.equal(final.error,undefined,c.label);
        assert.equal(events.filter(e=>e.progress).length,receipt.parts.length);
        assert.deepEqual({count:final.count,rows:final.rows,types:final.types},c.expected,c.label);
        console.log('worker',c.label,'hits',final.count,'elapsed_ms',Math.round(performance.now()-start),
          'reads',calls-before,'compressed_bytes',transferred-byteBefore,'sampled_heap',peakHeap,
          'max_rss_kib',process.resourceUsage().maxRSS);
      }
      const id=replay.oracle.cases.length+1;events=[];
      const stale=self.onmessage({data:{id,tab:'declarations',items:receipt.parts,q:'Godel',kind:'',page:0,size:20}});
      await self.onmessage({data:{id:id+1,cancel:true}});await stale;
      assert.ok(events.every(e=>e.id!==id||e.progress),'Canceled search returned a result or error');
    }finally{
      globalThis.fetch=oldFetch;if(oldSelf===undefined)delete globalThis.self;else globalThis.self=oldSelf;
    }
});
