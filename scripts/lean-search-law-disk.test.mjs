// SPDX-License-Identifier: 0BSD
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {basename,resolve} from 'node:path';
import {search} from '../docs/search/search.mjs';
const cache=process.env.LAW_DISK_CACHE,out=process.env.LAW_DISK_OUTPUT;
const sha=b=>createHash('sha256').update(b).digest('hex');
const git=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const norm=s=>s.toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'').replaceAll('/','.').replace(/\.lean$/,'');
const size=20;
test('five-source independent exact tuple and earliest ordinal replay, seam query oracle, worker cancel',
  {skip:!(cache&&out)},async()=>{
    const r=JSON.parse(readFileSync(resolve(out,'receipt.json')));
    const canonical=JSON.parse(readFileSync('docs/recon/lean-law-disk-5.json'));
    const stable=x=>({...x,parts:x.parts.map(({bytes,sha256,...p})=>p)});
    assert.deepEqual(stable(r),stable(canonical));
    assert.equal(r.verifiedSourceShards,5);assert.equal(r.corpusComplete,false);assert.equal(r.served,false);
    const pins=JSON.parse(readFileSync('docs/recon/lean-law-source-pins.json'));
    const manifest=readFileSync(resolve(cache,pins.manifest));
    assert.equal(git(manifest),pins.manifestBlob);
    assert.equal(r.manifestBlob,pins.manifestBlob);
    // Independent JS tuple map, preserving first encounter across distinct
    // source files. This test does not use the Python DB or its keys.
    const unique=new Map(),types=new Set();let total=0,withinTotal=0,crossTotal=0;
    for(const [i,s] of r.sourceReceipts.entries()){
      const source=pins.sourceShards[i],b=readFileSync(resolve(cache,source.path));
      assert.equal(git(b),source.blob);assert.equal(b.length,source.bytes);assert.equal(sha(b),s.sourceSha256);
      const raw=gunzipSync(b);
      assert.equal(raw.length,s.rawBytes);
      const lines=new TextDecoder('utf-8',{fatal:true}).decode(raw).trimEnd().split('\n');
      let within=0,cross=0,added=0,row=0;
      for(const line of lines){
        row++;total++;
        const {r:repo,n,k,p,l}=JSON.parse(line);
        assert.equal(repo,r.project.repo);
        const key=JSON.stringify([n,k,p,l]),prior=unique.get(key);
        if(prior){if(prior.shard===i+1)within++;else cross++;}
        else{unique.set(key,{ordinal:total,shard:i+1,row});types.add(k);added++;}
      }
      assert.deepEqual([row,added,within,cross],[s.inputRows,s.uniqueAdded,s.withinShardDuplicates,s.crossShardDuplicates]);
      withinTotal+=within;crossTotal+=cross;
    }
    assert.deepEqual([total,unique.size,withinTotal,crossTotal],
      [r.sourceRows,r.uniqueRows,r.withinShardDuplicates,r.crossShardDuplicates]);
    const iterator=unique.entries(),split=[];let count=0;
    for(const p of r.parts){
      const b=readFileSync(resolve(out,p.file));assert.equal(sha(b),p.sha256);
      const raw=gunzipSync(b);assert.equal(sha(raw),p.jsonSha256);assert.equal(raw.length,p.rawBytes);
      const payload=JSON.parse(raw);assert.ok(payload.rows.length<=25000&&raw.length<=8*1024*1024);
      assert.equal(payload.rows.length,p.count);
      for(const [j,row] of payload.rows.entries()){
        const [n,k,pathIndex,line]=row,{done,value}=iterator.next();
        assert.equal(done,false);assert.equal(JSON.stringify([n,k,payload.paths[pathIndex],line]),value[0]);
        const {ordinal,shard,row:sourceRow}=value[1];
        if(j===0)assert.deepEqual([ordinal,shard,sourceRow],[p.firstOrdinal,...p.firstSource]);
        if(j===payload.rows.length-1)assert.deepEqual([ordinal,shard,sourceRow],[p.lastOrdinal,...p.lastSource]);
        count++;
      }
      split.push([p,payload]);
    }
    assert.equal(count,unique.size);assert.ok(iterator.next().done);
    // Small independent page oracle; blank queries can slice the single tier
    // directly, nonblank fixtures retain only a bounded prefix per tier.
    function oracle(q,kind,page){
      const query=norm(q.trim()),terms=query.split(/\s+/),bins=[[],[],[],[]];
      let count=0,stop=(page+1)*size,start=page*size;
      for(const key of unique.keys()){
        const [title,type,path,line]=JSON.parse(key);
        if(kind&&type!==kind)continue;
        const name=query?norm(title):'';
        if(query&&!terms.every(t=>name.includes(t)||norm(path).includes(t)))continue;
        const tier=!query?3:name===query?0:name.endsWith('.'+query)?1:
          name.startsWith(query)||name.includes('.'+query)?2:3;
        const n=count++;
        if((!query&&n>=start&&n<stop)||(query&&bins[tier].length<stop))
          bins[tier].push({title,path,type,line,repo:r.project.repo,head:r.project.head});
      }
      return {count,rows:query?bins.flat().slice(start,stop):bins[3],types:[...types].sort()};
    }
    const last=Math.ceil(count/size)-1;
    const cases=[['','',0],['','',1249],['','',1250],['','',4014],['','',last],
      ['','theorem',26],['Godel.mem_procOf','theorem',0],['Godel','theorem',26],
      ['finite group','',3],['absent_914029_falsifier','',0]];
    const expected=new Map();
    for(const [q,kind,page] of cases){
      const a=oracle(q,kind,page);
      assert.deepEqual(search(split,'declarations',q,kind,page,size),a);
      expected.set(JSON.stringify([q,kind,page]),a);
    }
    const oldFetch=globalThis.fetch,oldSelf=globalThis.self;
    let calls=0,transferred=0,events=[];
    globalThis.fetch=async (url,{signal}={})=>{
      if(signal?.aborted)throw Error('aborted');
      const b=readFileSync(resolve(out,'decls',basename(url.pathname)));calls++;transferred+=b.length;
      return new Response(b);
    };
    globalThis.self={postMessage:e=>events.push(e)};
    try{
      await import('../docs/search/search.mjs?law-disk-5-worker');
      for(const [id,q,kind,page] of [[1,'','',0],[2,'','',4014],[3,'','',last],[4,'Godel.mem_procOf','theorem',0]]){
        events=[];const before=calls,byteBefore=transferred,start=performance.now();
        await self.onmessage({data:{id,tab:'declarations',items:r.parts,q,kind,page,size}});
        const lastEvent=events.at(-1);
        assert.equal(lastEvent.error,undefined);
        assert.equal(events.filter(e=>e.progress).length,r.parts.length);
        assert.deepEqual({count:lastEvent.count,rows:lastEvent.rows,types:lastEvent.types},
          expected.get(JSON.stringify([q,kind,page])));
        console.log('5-shard worker page',page,'query',q||'(all)','elapsed_ms',Math.round(performance.now()-start),
          'reads',calls-before,'bytes',transferred-byteBefore);
      }
      events=[];
      const stale=self.onmessage({data:{id:5,tab:'declarations',items:r.parts,q:'Godel',kind:'',page:0,size}});
      await self.onmessage({data:{id:6,cancel:true}});await stale;
      assert.ok(events.every(e=>e.id!==5||e.progress));
    }finally{
      globalThis.fetch=oldFetch;if(oldSelf===undefined)delete globalThis.self;else globalThis.self=oldSelf;
    }
    console.log('Independent exact tuples',count,'cross-shard duplicates',crossTotal,'oracle query cases',cases.length,
      'test process max RSS KiB',process.resourceUsage().maxRSS);
  });
