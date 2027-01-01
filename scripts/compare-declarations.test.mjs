// SPDX-License-Identifier: 0BSD
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseComparison,matchName,comparisonURL,normalizeComparison,groupMatches,compareDeclarations,loadExactHeader,fixtureMatches,fixtureLinks,validateFixture} from '../docs/declarations/compare-model.mjs';
import {routes} from '../docs/lookup/core.mjs';
const fixture=JSON.parse(readFileSync(new URL('../docs/declarations/compare-fixture.json',import.meta.url)));
const [a,b]=fixture.rows;
const h=r=>({name:r.name,repo:r.repo,head_sha:r.commit,path:r.path,line:r.line,kind:r.kind,type_sig:r.header,lean_toolchain:r.leanToolchain,decl_id:r.repo+':'+r.commit+':'+r.line,source:'gigalean_decls',pinned:true,is_private:false});
const data=(hits,snap='snap-synthetic')=>({hits,snapshot_id:snap,count:hits.length,index_stats:{built_at_utc:'2026-12-30T00:00:00Z'}});
const response=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{'Content-Type':'application/json'}});
test('two immutable source receipts have equal qualified names but distinct hypotheses and toolchains',()=>{
 assert.equal(validateFixture(fixture),fixture);assert.equal(fixtureMatches(fixture,a.name).length,2);assert.equal(fixtureMatches(fixture,'eq_mul_of_superadditive').length,2);assert.equal(fixtureMatches(fixture,'Wrong.eq_mul_of_superadditive').length,0);
 assert.match(a.header,/one_lt : 1 < r/);assert.match(b.header,/∃ᶠ r in atTop/);assert.notEqual(a.leanToolchain,b.leanToolchain);
 assert.match(fixtureLinks(a).source,/9924a353b78b2920c20fdf585ae0e302d6206451.*#L14-L16$/);assert.match(fixtureLinks(b).source,/6b1a33c1a32933e35fb9584b09ac00f74f4eea16.*#L114-L116$/);
 assert.equal(a.imports[0].text,'import ForMathlib.Compatibility02.Lemmas');assert.equal(b.imports[0].text,'import Mathlib');
 const bad=structuredClone(fixture);bad.rows[0].commit='main';assert.throws(()=>validateFixture(bad));assert.match(routes(a.name).comparison,/compare\.html\?q=Real\.eq_mul_of_superadditive$/);
});
test('strict query and scope, terminal versus qualified grouping, validated exact source and bounded cap',()=>{
 const filter=parseComparison({q:a.name,repos:a.repo+','+b.repo,leanVersion:'4.36.0'});assert.equal(filter.repos.length,2);assert.throws(()=>parseComparison({q:'"foo"'}));assert.throws(()=>parseComparison({q:'x',repos:'../bad'}));assert.throws(()=>parseComparison({q:'x',repos:'a/b,A/B'}));assert.throws(()=>parseComparison({q:'x',commit:a.commit}));assert.throws(()=>parseComparison({q:'x',repos:'a/b,c/d,e/f,g/h,i/j'}));
 assert.equal(matchName(a.name,'eq_mul_of_superadditive'),true);assert.equal(matchName(a.name,'Other.eq_mul_of_superadditive'),false);
 const u=comparisonURL(filter,a.repo,50,'snap-test');assert.equal(u.searchParams.get('q'),'"'+a.name+'"');assert.equal(u.searchParams.get('limit'),'50');assert.equal(u.searchParams.get('snapshot_id'),'snap-test');assert.equal(u.searchParams.get('include_upstream'),'false');
 const x=normalizeComparison(data([h(a),h(b)]),{filter:parseComparison({q:a.name}),limit:2});assert.equal(x.capped,true);assert.equal(x.hits.length,2);assert.equal(groupMatches(x.hits)[0].repositories,2);
 const g=groupMatches([...x.hits,x.hits[0],{...x.hits[0],name:'Else.eq_mul_of_superadditive',decl_id:'other'}]);assert.equal(g.length,2);assert.equal(g.find(r=>r.name===a.name).hits.length,2);
 assert.throws(()=>groupMatches([x.hits[0],{...x.hits[0],type_sig:'conflicting'}]));
 const scoped=normalizeComparison(data([h(a),h(b)]),{filter,repo:a.repo,limit:2});assert.equal(scoped.hits.length,0);assert.equal(scoped.omitted,2);
 const pinned=normalizeComparison(data([{...h(a),head_sha:b.commit}]),{filter:parseComparison({q:a.name,repos:a.repo,commit:a.commit}),repo:a.repo,limit:2});assert.equal(pinned.omitted,1);
 assert.throws(()=>normalizeComparison(data([h(a)],'different'),{filter,limit:2,pin:'old'}));
 assert.throws(()=>normalizeComparison(data([h(a),h(b)]),{filter,limit:1}));
});
test('one snapshot across bounded scoped requests, no partial results on failure or stale pin',async()=>{
 const requests=[];
 const fetcher=async url=>{requests.push(url);return response(data([url.searchParams.get('repo')===a.repo?h(a):h(b)]));};
 const r=await compareDeclarations({q:a.name,repos:[a.repo,b.repo]},{fetcher});assert.equal(r.groups[0].hits.length,2);assert.equal(requests[1].searchParams.get('snapshot_id'),'snap-synthetic');assert.equal(requests.reduce((n,u)=>n+Number(u.searchParams.get('limit')),0),100);
 let calls=0;await assert.rejects(()=>compareDeclarations({q:a.name,repos:[a.repo,b.repo]},{fetcher:async()=>++calls===1?response(data([h(a)])):response({error:'stale'},409)}),/snapshot changed/);
 calls=0;await assert.rejects(()=>compareDeclarations({q:a.name,repos:[a.repo,b.repo]},{fetcher:async()=>response(data([h(a)],++calls===1?'one':'two'))}),/snapshot changed/);
 await assert.rejects(()=>compareDeclarations({q:a.name},{fetcher:async()=>response({},403)}),/Provider unavailable \(HTTP 403\)/);
});
test('exact header must match selected source, name, snapshot and line; previews do not suffice',async()=>{
 const hit=normalizeComparison(data([h(a)]),{filter:parseComparison({q:a.name}),limit:2}).hits[0];
 const detail={...hit,ok:true,header_status:'complete',source_header:a.header,elaborated_type:null};
 const r=await loadExactHeader(hit,{fetcher:async()=>response(detail)});assert.equal(r.source_header,a.header);
 for(const bad of [{head_sha:b.commit},{snapshot_id:'stale'},{line:999},{name:'Other.Name'},{header_status:'partial'}])await assert.rejects(()=>loadExactHeader(hit,{fetcher:async()=>response({...detail,...bad})}),/stale, mismatched/);
});
