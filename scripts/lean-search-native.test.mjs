// SPDX-License-Identifier: 0BSD
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {sourceHeaders} from './lean-search-native.mjs';
import {validNativeBundle,combineDeclarationBundles} from '../docs/search/native.mjs';
import {flattenProjects} from '../docs/search/partitions.mjs';
import {search} from '../docs/search/search.mjs';
const read=name=>JSON.parse(readFileSync(new URL('../docs/'+name,import.meta.url)));
const historical=read('search/declarations.json'),native=read('search/native-declarations.json');
const pins=read('recon/lean-native-source-pins.json');

test('conservative lexical headers exclude comments, strings and anonymous declarations',()=>{
  const src=[
    '/- outer /- nested -/ theorem fake : True := trivial -/',
    '-- def fake2 := 0',
    'private theorem real₁ : True := trivial',
    'def quoted := "inside',
    'theorem fake3 : True := trivial',
    '"',
    'def raw := r#"',
    'def fake4 := 1',
    '"#',
    '@[simp] protected theorem Foo.bar : True := trivial',
    'instance : Foo := sorry',
    'instance named : Foo := sorry',
    'example : True := trivial',
    'def «name with spaces» := 1',
    'namespace Inner',
    'noncomputable def actual : Nat := 1',
    'end Inner'
  ].join('\n');
  assert.deepEqual(sourceHeaders(src),[
    ['real₁','theorem',3],['quoted','def',4],['raw','def',7],['Foo.bar','theorem',10],
    ['named','instance',12],['«name with spaces»','def',14],['actual','def',16]
  ]);
});
test('native source pins, counts and blob scope stay independent of historical denominator',()=>{
  assert.ok(validNativeBundle(native));assert.equal(native.projects.length,5);
  assert.equal(native.count,2501);assert.equal(historical.count,4367585);
  assert.equal(historical.projects.length,31);assert.equal(pins.projects.reduce((n,p)=>n+p.files.length,0),192);
  assert.equal(pins.projects.reduce((n,p)=>n+p.files.reduce((s,f)=>s+f.size,0),0),1227090);
  const combined=combineDeclarationBundles(historical,native);assert.equal(combined.length,36);
  assert.equal(combined.reduce((n,p)=>n+p.count,0),4370086);
  assert.equal(flattenProjects(combined).length,183);
  assert.deepEqual(combined.slice(0,31),historical.projects);
  for(const [i,p] of native.projects.entries()){
    const pin=pins.projects[i];assert.equal(p.repo,pin.repo);assert.equal(p.head,pin.head);
    assert.equal(p.sourceFiles,pin.files.length);assert.equal(p.licenseBlob,pin.license.sha);
    assert.ok(pin.files.every(f=>f.path===pin.root+'.lean'||f.path.startsWith(pin.root+'/')));
    assert.match(pin.tree,/^[a-f0-9]{40}$/);
  }
  const broken=structuredClone(native);broken.projects[0].evidence='proof';assert.equal(validNativeBundle(broken),false);
  const duplicate=structuredClone(native);duplicate.projects[0].repo=historical.projects[0].repo;
  assert.throws(()=>combineDeclarationBundles(historical,duplicate));
  const invalid=structuredClone(native);invalid.projects[0].kindCounts.theorem++;
  assert.equal(validNativeBundle(invalid),false);
});
test('native query, kind filter, source pins and last page use the real shared search engine',()=>{
  const payloads=native.projects.map(p=>[p,JSON.parse(gunzipSync(readFileSync(new URL('../docs/search/'+p.file,import.meta.url))))]);
  const all=search(payloads,'declarations','','',125,20);assert.equal(all.count,2501);assert.equal(all.rows.length,1);
  const first=search(payloads,'declarations','','',0,20);assert.equal(first.rows[0].repo,'Svyable/EnergyLib');
  for(const [p,data] of payloads){
    const candidate=data.rows.find(r=>r[1]==='theorem'&&data.rows.filter(x=>x[0]===r[0]).length===1);
    const match=search([[p,data]],'declarations',candidate[0],'theorem',0,20);
    assert.equal(match.rows[0].title,candidate[0]);assert.equal(match.rows[0].head,p.head);
    assert.equal(match.rows[0].path,data.paths[candidate[2]]);assert.equal(match.rows[0].line,candidate[3]);
  }
});

test('actual worker loads native payloads, checks bytes and preserves query result counts',async()=>{
  const prevSelf=globalThis.self,prevFetch=globalThis.fetch;
  const events=[];let calls=[];
  globalThis.self={postMessage:event=>events.push(event)};
  globalThis.fetch=async url=>{
    const name=new URL(url).pathname.split('/').at(-1);calls.push(name);
    const bytes=readFileSync(new URL('../docs/search/decls/'+name,import.meta.url));
    return new Response(bytes);
  };
  try{
    await import('../docs/search/search.mjs?native-actual-worker');
    const items=flattenProjects(native.projects);
    await self.onmessage({data:{id:1,tab:'declarations',items,q:'',kind:'',page:125,size:20}});
    assert.equal(events.at(-1).count,2501);assert.equal(events.at(-1).rows.length,1);
    assert.deepEqual(calls,['native-fraudlib.bin']);
    calls=[];events.length=0;
    const cancer=items.find(p=>p.repo==='Svyable/CancerLib');
    await self.onmessage({data:{id:2,tab:'declarations',items:[cancer],q:'fixed_min',kind:'theorem',page:0,size:20}});
    assert.equal(events.at(-1).rows[0].title,'fixed_min');
    assert.equal(events.at(-1).rows[0].head,cancer.head);
    assert.deepEqual(calls,['native-cancerlib.bin']);
  }finally{globalThis.self=prevSelf;globalThis.fetch=prevFetch;}
});
