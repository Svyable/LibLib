// SPDX-License-Identifier: 0BSD
import test from "node:test";
import assert from "node:assert/strict";
import {providerPlan,reportedLocator,responseStatus,normalizeObservation,groupObservations} from "./semantic-model.mjs";
const at="2026-12-31T17:00:00Z",sha="a".repeat(40);
const opts={observedAt:at};
const lp=providerPlan("loogle",'"Synthetic.foo"',{publicQuery:true});
const ep=providerPlan("leanexplore","synthetic example",{publicQuery:true,packages:["Mathlib"]});
// All response rows are deliberately fabricated schema fixtures.
const hit={name:"Synthetic.foo",module:"Synthetic.Module",type:"synthetic type",doc:"synthetic doc"};
const item={id:17,name:hit.name,module:hit.module,source_link:"https://github.com/example/synthetic/blob/"+sha+"/Synthetic/Module.lean#L7",source_text:"synthetic source",informalization:"synthetic generated description"};
test("explicit outbound authorization, distinct structural and semantic query, bounded request",()=>{
 assert.throws(()=>providerPlan("loogle","unknown"));
 assert.throws(()=>providerPlan("loogle","multiline\nquery",{publicQuery:true}));
 assert.throws(()=>providerPlan("loogle","x",{publicQuery:true,packages:["Mathlib"]}));
 assert.throws(()=>providerPlan("other","x",{publicQuery:true}));
 assert.equal(new URL(lp.site).searchParams.get("q"),'"Synthetic.foo"');
 assert.equal(new URL(ep.api).searchParams.get("limit"),"5");
 assert.equal(new URL(ep.api).searchParams.get("packages"),"Mathlib");
 assert.equal(lp.publication,"not-authorized");
});
test("Loogle counts, unknown version, no content retained, source-local dedup",()=>{
 const o=normalizeObservation(lp,{count:9,hits:[hit,hit]},opts);
 assert.equal(o.status,"matches");assert.equal(o.providerTotal,9);assert.equal(o.hits.length,1);
 assert.equal(o.duplicates,1);assert.equal(o.truncated,true);
 assert.equal(o.hits[0].sourceVersion,null);assert.equal(o.hits[0].sourceSubject,null);
 assert.equal(o.hits[0].verification,"none");
 assert.ok(!JSON.stringify(o).includes("synthetic type"));
});
test("LeanExplore provider-reported locator, unknown global count, stripped generated text",()=>{
 const o=normalizeObservation(ep,{query:ep.query,results:[item],count:1},opts);
 assert.equal(o.status,"matches");assert.equal(o.providerTotal,null);
 assert.equal(o.hits[0].sourceVersion,sha);assert.equal(o.hits[0].versionStatus,"provider-reported-only");
 assert.equal(o.hits[0].locator.path,"Synthetic/Module.lean");
 assert.ok(!JSON.stringify(o).includes("synthetic generated description"));
 assert.ok(!JSON.stringify(o).includes("synthetic source"));
});
test("mutable links unknown, unsafe links null, no path or pin invention",()=>{
 assert.equal(reportedLocator("https://github.com/example/synthetic/blob/main/Foo.lean").revision,null);
 assert.equal(reportedLocator("https://github.com/example/synthetic/blob/main/Foo.lean").path,null);
 for(const u of ["https://evil.invalid/foo","javascript:alert(1)","https://github.com@example.invalid/example/synthetic/blob/"+sha+"/A.lean","https://github.com/example/synthetic/blob/"+sha+"/A%2FB.lean","https://github.com/example/synthetic/blob/"+sha+"/A.lean#bad","https://github.com/example/synthetic/blob/"+sha+"/A.lean?q=private"])assert.equal(reportedLocator(u),null);
});
test("availability, invalid schema, erroneous query and no absence claim",()=>{
 for(const [http,status] of [[429,"rate-limited"],[403,"restricted"],[530,"unavailable"]]){
  const o=responseStatus(ep,{httpStatus:http,observedAt:at});assert.equal(o.status,status);assert.equal(o.absenceEvidence,false);
 }
 assert.equal(responseStatus(ep,{failure:"timeout",observedAt:at}).status,"timeout");
 assert.equal(normalizeObservation(lp,{error:"syntax"},opts).status,"query-error");
 assert.equal(normalizeObservation(lp,{count:0,hits:[]},opts).status,"no-matches");
 assert.equal(normalizeObservation(ep,{query:ep.query,results:[],count:0},opts).absenceEvidence,false);
 assert.equal(normalizeObservation(ep,{query:"wrong",results:[item],count:1},opts).status,"invalid-response");
 assert.equal(normalizeObservation(lp,{count:0,hits:[hit]},opts).status,"invalid-response");
 assert.equal(normalizeObservation(lp,{count:1,hits:[{}]},opts).status,"partial-or-unusable");
});
test("cap and observation groups do not erase distinct provider observations",()=>{
 const o=normalizeObservation(lp,{count:2,hits:[hit,{...hit,name:"Synthetic.bar"}]},{...opts,cap:1});
 const e=normalizeObservation(ep,{query:ep.query,results:[item],count:1},opts);
 const later=normalizeObservation(ep,{query:ep.query,results:[item],count:1},{observedAt:"2026-12-31T17:01:00Z"});
 assert.equal(o.hits.length,1);assert.equal(o.omitted,1);
 const groups=groupObservations([o,e,e,later]);
 assert.equal(groups.length,2);assert.equal(groups.find(g=>g.relationship==="shared-provider-reported-locator").observations.length,2);
 assert.equal(groups.find(g=>g.relationship==="provider-scoped-only").observations.length,1);
});
