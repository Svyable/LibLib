// SPDX-License-Identifier: 0BSD
import test from 'node:test';
import assert from 'node:assert/strict';
import {collect,projectRow,validateCatalog,searchCatalog,sameRelease,pageIdentity} from '../docs/registrations/catalog.mjs';
const row=(i,patch={})=>({id:'PALOMAR-2026-12-25-'+String(i).padStart(6,'0'),version:1,versions:1,status:'registered',
  path:'entries/PALOMAR-2026-12-25-'+String(i).padStart(6,'0')+'-v1.json',
  title:'A result '+i,authors:[{name:'Contributor '+i}],source:{repository:'Repo/Project'+i,commit:'a'.repeat(40)},
  formalization:{theorem_names:['native_theorem_'+i]},classification:{arxiv:['math.CO'],msc2020:['05C25']},
  published_at:'2026-12-25T00:00:00Z',trust:{level:'high'},abbreviated:false,...patch});
const page=(entries,next,results=3,patch={})=>({schema_version:1,revision:7,release:'b'.repeat(64),totals:{results,projects:results},
  entries,next,dropped:[],...patch});
const now=()=> '2026-12-31T12:00:00Z';
test('complete immutable cursor chain, deterministic exact IDs and source links',async()=>{
  const calls=[],first=page([row(1),row(3)],'c'),last=page([row(2)],null);
  const c=await collect(async x=>{calls.push(x);return x===null?first:last},{now});
  assert.deepEqual(calls,[null,'c']);
  assert.equal(c.pages,2);assert.equal(c.entries.length,3);assert.equal(c.coverage,'complete');
  assert.deepEqual(c.entries.map(r=>r.id),[row(3).id,row(2).id,row(1).id]);
  assert.equal(c.entries[0].authorAccountVerification,'not-verified');
  assert.ok(sameRelease(c,first));
  assert.equal(sameRelease(c,{...first,revision:8}),false);
  assert.equal(searchCatalog(c.entries,'native_theorem_2',s=>s.toLowerCase()).length,1);
  assert.equal(searchCatalog(c.entries,'repo/project2 contributor',s=>s.toLowerCase()).length,1);
  assert.equal(searchCatalog(c.entries,'nonexistent',s=>s.toLowerCase()).length,0);
  assert.throws(()=>validateCatalog({...c,entries:c.entries.slice(1)}),/count mismatch/);
  assert.throws(()=>validateCatalog({...c,entries:[c.entries[0],c.entries[0],c.entries[2]]}),/repeated/);
});
test('missing source is retained honestly; no preservation-copy source or author inference',()=>{
  const x=projectRow(row(1,{source:null,source_omitted:true,abbreviated:true,trust:null,authorAccountVerification:'owner-matched'}));
  assert.equal(x.source,null);assert.equal(x.sourceOmitted,true);assert.equal(x.trust,'unknown');
  assert.equal(x.authorAccountVerification,'not-verified');assert.equal(x.abbreviated,true);
  assert.equal(projectRow(row(2,{source:{repository:'PalomarArchive/copy',commit:'a'.repeat(40)}})).source,null);
  assert.throws(()=>projectRow(row(3,{status:'draft'})),/active result/);
  assert.throws(()=>projectRow(row(3,{path:'wrong'})),/record path/);
});
test('partial, inconsistent, looped, duplicate and over-budget traversal fail closed',async()=>{
  const first=page([row(1)],'c');
  const run=last=>collect(async x=>x===null?first:last,{now});
  await assert.rejects(run(page([row(2),row(3)],null,3,{revision:8})),/changed release/);
  await assert.rejects(run(page([row(1),row(3)],null)),/duplicate/);
  await assert.rejects(run(page([row(2)],null)),/count mismatch/);
  await assert.rejects(run(page([row(2)],'c')),/cursor loop/);
  await assert.rejects(run(page([], 'x')),/empty intermediate/);
  await assert.rejects(run(page([row(2),row(3)],null,3,{dropped:['some']})),/incomplete/);
  await assert.rejects(collect(async()=>page([row(1)],'c',26),{now,maxPages:1}),/configured coverage/);
  assert.throws(()=>pageIdentity({...first,next:'x'.repeat(4097)}),/cursor/);
});

test('canonical ID search is exact even when folded tokens match other rows',()=>{
  const fold=value=>value.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[\s._/+:–—-]+/g,' ').trim();
  const first=projectRow(row(1));
  const other=projectRow(row(2,{title:'An analysis of result '+first.id}));
  const rows=[other,first];
  assert.deepEqual(searchCatalog(rows,'  '+first.id.toLowerCase()+'  ',fold),[first]);
  assert.deepEqual(searchCatalog(rows,'PALOMAR-2026-12-25-999999',fold),[]);
  assert.equal(searchCatalog(rows,'analysis of result',fold).length,1);
});
