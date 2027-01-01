// SPDX-License-Identifier: 0BSD
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {basename} from 'node:path';
import {validDeclarationProjects,validDeclarationProject,flattenProjects} from '../docs/search/partitions.mjs';
import {BITS,BYTE_COUNT,addNormalized,maybeContains,maybeMatches} from '../docs/search/trigrams.mjs';
const bundle=JSON.parse(readFileSync('docs/search/declarations.json'));
const law=bundle.projects.find(p=>p.id==='law'),all=flattenProjects(bundle.projects),lawItems=flattenProjects([law]);
const sha=b=>createHash('sha256').update(b).digest('hex');
const norm=s=>s.toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'').replaceAll('/','.').replace(/\.lean$/,'');
const SIZE=20;
test('one law project, exact counts, malformed partition metadata rejected',()=>{
  assert.ok(validDeclarationProjects(bundle.projects));
  assert.equal(bundle.projects.length,31);assert.equal(all.length,178);assert.equal(lawItems.length,148);
  assert.equal(law.count,3677434);assert.equal(bundle.count,4367585);
  for(const mutate of [p=>p.partitions.pop(),p=>p.partitions[1].file=p.partitions[0].file,
    p=>p.partitions[0].kindCounts.def++,p=>p.partitions[0].firstOrdinal=0,p=>p.synopsis.sha256='bad',p=>p.corpusComplete=false,p=>p.blobs.pop()]){
    const p=structuredClone(law);mutate(p);assert.equal(validDeclarationProject(p),false);
  }
  assert.throws(()=>flattenProjects([law,law]));
});
test('trigram filter cannot exclude an actual normalized substring; short/invalid terms scan',()=>{
  const text=['Gödel.mem_procOf','States.Admin/T4.lean','a𝒜🙂𐐀e','RÉSUMÉ e\u0301','UsLaw.Usc.T9.S0.index'];
  const bits=new Uint8Array(BYTE_COUNT);
  for(const s of text)addNormalized(bits,norm(s));
  let checks=0;
  for(const s of text){
    const n=norm(s);
    for(let start=0;start<n.length;start++)for(let stop=start+1;stop<=n.length;stop++){
      assert.ok(maybeContains(bits,n.slice(start,stop)));checks++;
    }
  }
  assert.ok(maybeMatches(bits,['godel','kernel'].filter(t=>text.some(s=>norm(s).includes(t)))));
  assert.ok(maybeContains(bits,'z'));assert.ok(maybeContains(bits,'zz'));
  assert.ok(maybeContains(new Uint8Array(2),'impossible'));
  assert.ok(checks>500);
});
const cases=[
  {label:'law first',scope:'law',q:'',kind:'',page:0},
  {label:'law seam',scope:'law',q:'',kind:'',page:1250},
  {label:'law last',scope:'law',q:'',kind:'',page:183871},
  {label:'law kind',scope:'law',q:'',kind:'theorem',page:26},
  {label:'rare first',scope:'law',q:'Godel.mem_procOf',kind:'theorem',page:0},
  {label:'rare last',scope:'law',q:'UsLaw.Usc.T9.S0.index',kind:'def',page:0},
  {label:'Unicode',scope:'law',q:'Gödel.mem_procOf',kind:'theorem',page:0},
  {label:'short',scope:'law',q:'a',kind:'theorem',page:0},
  {label:'path',scope:'law',q:'UsLaw/Usc/T9/S0.lean',kind:'',page:0},
  {label:'combined',scope:'law',q:'Godel Kernel',kind:'',page:0},
  {label:'absent',scope:'law',q:'zzzz_liblib_317098241_i_am_not_a_name',kind:'',page:0},
  {label:'global first',scope:'all',q:'',kind:'',page:0},
  {label:'global last',scope:'all',q:'',kind:'',page:Math.ceil(bundle.count/SIZE)-1},
  {label:'global rare',scope:'all',q:'Godel.mem_procOf',kind:'theorem',page:0}
];
let oracle;
test('streaming reference checks all 148 source-bound parts, exact global order and no false-negative pruning',
  {timeout:300000},()=>{
    const sb=readFileSync('docs/search/'+law.synopsis.file);assert.equal(sha(sb),law.synopsis.sha256);
    const syn=JSON.parse(sb),map=new Map(syn.entries.map(e=>[e.id,e]));assert.equal(syn.bitCount,BITS);
    const state=cases.map(c=>({...c,query:norm(c.q.trim()),terms:norm(c.q.trim()).split(/\s+/),
      count:0,types:new Set(),bins:[[],[],[],[]]}));
    let locationCount=0,pruned=0,eligible=0;
    for(const p of all){
      const isLaw=p.repo===law.repo;
      const compressed=readFileSync('docs/search/'+p.file);assert.equal(sha(compressed),p.sha256);
      const raw=gunzipSync(compressed,{maxOutputLength:32*1024*1024});assert.equal(sha(raw),p.jsonSha256);
      const {rows,paths}=JSON.parse(raw);assert.equal(rows.length,p.count);
      const active=state.filter(c=>c.scope==='all'||isLaw),matched=new Set();
      const pathKeys=paths.map(norm);
      for(const row of rows){
        const [title,type,pi,line]=row,path=paths[pi],pathKey=pathKeys[pi],key=norm(title);
        for(const c of active){
          c.types.add(type);
          if(c.kind&&type!==c.kind)continue;
          if(c.query&&!c.terms.every(t=>key.includes(t)||pathKey.includes(t)))continue;
          const tier=!c.query?3:key===c.query?0:key.endsWith('.'+c.query)?1:key.startsWith(c.query)||key.includes('.'+c.query)?2:3;
          const n=c.count++,start=c.page*SIZE,stop=start+SIZE;
          matched.add(c.label);
          if((!c.query&&n>=start&&n<stop)||(c.query&&c.bins[tier].length<stop))
            c.bins[tier].push({title,path,type,line,repo:p.repo,head:p.head});
        }
      }
      if(isLaw){
        locationCount+=rows.length;const e=map.get(p.id);assert.equal(e.jsonSha256,p.jsonSha256);
        const bits=Uint8Array.from(Buffer.from(e.bits,'base64'));assert.equal(bits.length,BYTE_COUNT);
        for(const c of active.filter(c=>c.query)){
          const possible=maybeMatches(bits,c.terms);
          if(matched.has(c.label))assert.ok(possible,'false negative: '+p.id+' '+c.label);
          if(c.terms.some(t=>t.length>=3)){eligible++;if(!possible)pruned++;}
        }
      }
    }
    assert.equal(locationCount,3677434);
    oracle=new Map(state.map(c=>[c.label,{count:c.count,rows:c.query?c.bins.flat().slice(c.page*SIZE,(c.page+1)*SIZE):c.bins[3],types:[...c.types].sort()}]));
    assert.equal(oracle.get('global first').count,4367585);
    assert.equal(oracle.get('global last').rows.at(-1).title,'UsLaw.Usc.T9.S0.index');
    assert.deepEqual(oracle.get('rare first'),oracle.get('Unicode'));
    console.log('Independent exact query candidates',eligible,'safe rejected partitions',pruned,
      'reference max RSS KiB',process.resourceUsage().maxRSS);
  });
test('actual optimized worker: exact result/cancellation, synopsis fallback, and missing data fails closed',
  {timeout:300000},async()=>{
    assert.ok(oracle);
    const oldFetch=globalThis.fetch,oldSelf=globalThis.self;
    let fault='',calls=[],events=[],peak=0;
    globalThis.fetch=async(url,{signal}={})=>{
      if(signal?.aborted)throw Error('aborted');
      const name=basename(new URL(url).pathname),b=readFileSync(fileURLToPath(url));
      calls.push({name,bytes:b.length});
      if(fault==='synopsis'&&name==='law-synopsis.json')return new Response(b.subarray(0,-1));
      if(fault==='part'&&name==='law-001.bin')return new Response(null,{status:503});
      return new Response(b);
    };
    globalThis.self={postMessage:e=>{events.push(e);peak=Math.max(peak,process.memoryUsage().heapUsed);}};
    try{
      await import('../docs/search/search.mjs?production-law-worker');
      let id=0;
      const run=async(c)=>{
        const start=performance.now();calls=[];events=[];peak=0;
        const items=c.scope==='law'?lawItems:all;
        await self.onmessage({data:{id:++id,tab:'declarations',items,q:c.q,kind:c.kind,page:c.page,size:SIZE}});
        const e=events.at(-1);assert.equal(e.error,undefined,c.label);
        assert.deepEqual({count:e.count,rows:e.rows,types:e.types},oracle.get(c.label),c.label);
        assert.equal(events.filter(e=>e.progress).length,items.length);
        const legalReads=calls.filter(x=>/^law-\d{3}\.bin$/.test(x.name)).length,synReads=calls.filter(x=>x.name==='law-synopsis.json').length;
        if(!c.q)assert.ok(legalReads<=1,'empty/kind shortcut read unrelated legal partitions');
        if(c.label==='rare first'||c.label==='rare last'||c.label==='absent')assert.ok(legalReads<148,'no useful pruning');
        if(c.label==='short')assert.equal(synReads,0);
        console.log(c.label,'hits',e.count,'reads',calls.length,'law reads',legalReads,'synopsis reads',synReads,
          'bytes',calls.reduce((n,x)=>n+x.bytes,0),'elapsed_ms',Math.round(performance.now()-start),'heap sample',peak);
      };
      for(const c of cases)await run(c);
      await import('../docs/search/search.mjs?production-law-cold-rare');
      await run(cases.find(c=>c.label==='rare first'));
      events=[];const stale=self.onmessage({data:{id:++id,tab:'declarations',items:lawItems,q:'a',kind:'',page:0,size:SIZE}});
      await self.onmessage({data:{id:++id,cancel:true}});await stale;
      assert.ok(events.every(e=>e.progress));
      // A bad synopsis is not a negative query result: scan verified data instead.
      await import('../docs/search/search.mjs?production-law-fallback');fault='synopsis';calls=[];events=[];
      const c=cases.find(c=>c.label==='rare first');
      await self.onmessage({data:{id:++id,tab:'declarations',items:lawItems,q:c.q,kind:c.kind,page:c.page,size:SIZE}});
      let e=events.at(-1);assert.deepEqual({count:e.count,rows:e.rows,types:e.types},oracle.get(c.label));
      assert.ok(calls.some(x=>x.name==='law-synopsis.json'));
      assert.equal(calls.filter(x=>/^law-\d{3}\.bin$/.test(x.name)).length,lawItems.filter(p=>p.kindCounts.theorem).length);
      await import('../docs/search/search.mjs?production-law-missing');fault='part';events=[];
      await self.onmessage({data:{id:++id,tab:'declarations',items:lawItems,q:'',kind:'',page:0,size:SIZE}});
      e=events.at(-1);assert.match(e.error,/Unable to read/);assert.equal(e.count,undefined);
      await import('../docs/search/search.mjs?production-law-kind-mismatch');fault='';events=[];
      const wrong=structuredClone(lawItems[0]),keys=Object.keys(wrong.kindCounts);
      const down=keys.find(k=>wrong.kindCounts[k]>1),up=keys.find(k=>k!==down);
      wrong.kindCounts[down]--;wrong.kindCounts[up]++;
      await self.onmessage({data:{id:++id,tab:'declarations',items:[wrong],q:'',kind:'',page:0,size:SIZE}});
      e=events.at(-1);assert.match(e.error,/Kind metadata mismatch/);assert.equal(e.count,undefined);
    }finally{globalThis.fetch=oldFetch;if(oldSelf===undefined)delete globalThis.self;else globalThis.self=oldSelf;}
  });
