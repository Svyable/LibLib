// SPDX-License-Identifier: 0BSD
import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {validateGraph,graphMap,selectGraph,edgeAttribution,edgeSubjects} from "../docs/contribution-graph/model.mjs";
import {generate} from "./contribution-graph.mjs";
const d=JSON.parse(await readFile(new URL("../docs/contribution-graph/pilot.json",import.meta.url),"utf8"));
const map=graphMap(d),by=id=>d.edges.find(e=>e.id===id),clone=()=>structuredClone(d);
test("exact offline regeneration from pinned reuse plus audited observations",async()=>{
 const built=await generate({check:true});assert.deepEqual(built,d);
 assert.equal(d.nodes.length,63);assert.equal(d.edges.length,101);
});
test("owner inventory and five fork comparisons never assert personal math attribution",()=>{
 const fork=d.edges.filter(e=>e.kind==="fork-lineage");
 assert.equal(fork.length,5);assert.equal(fork.filter(x=>x.comparison.ahead===0&&x.comparison.changedLeanFiles===0).length,4);
 assert.equal(fork.find(x=>x.fork==="repo:svyable/matheconlib").comparison.changedLeanFiles,72);
 for(const e of d.edges.filter(e=>["ownership","fork-lineage","branch-delta"].includes(e.kind)))assert.equal(edgeAttribution(e,map),null);
 assert.equal(map.get("gh:98733450").profile.primaryMerges,null);
 assert.equal(map.get("gh:98733450").profile.gigaFiles,15);
});
test("event actor independent of PR author and merger/close not two merges",()=>{
 const a=edgeAttribution(by("pr-merged:41176345816"),map),b=edgeAttribution(by("pr-closed:41176346076"),map);
 assert.equal(a.actor,"gh:1121490");assert.equal(b.actor,a.actor);
 assert.equal(map.get(a.work).author,"gh:66352028");
 assert.equal(d.edges.filter(e=>e.kind==="pr-merged"&&e.work===a.work).length,1);
 const i=edgeAttribution(by("issue-closed:41178480137"),map);
 assert.equal(i.actor,"gh:1121490");assert.equal(map.get(i.work).author,"gh:129682319");
 assert.equal(edgeAttribution(by("pr-opened:pr:matheconlib/matheconlib#2018")??by("opened:pr:matheconlib/matheconlib#2018"),map).actor,"gh:98733450");
});
test("twelve exact invocation triples, separate adoption/review and open status",()=>{
 const uses=d.edges.filter(e=>e.kind==="native-use");
 assert.equal(uses.length,12);assert.equal(uses.filter(e=>e.status.includes("draft")).length,12);
 assert.equal(d.edges.filter(e=>e.kind==="review-adoption").length,1);
 assert.equal(d.edges.filter(e=>e.kind==="substantive-comment").length,1);
 let bad=clone();const e=bad.edges.find(x=>x.kind==="native-use");bad.edges.push({...e,id:"different-alias"});assert.throws(()=>validateGraph(bad),/Duplicate native-use triple/);
 bad=clone();bad.edges.find(x=>x.kind==="native-use").declaration=uses[1].declaration;assert.throws(()=>validateGraph(bad),/Native reuse/);
});
test("braid records keep proposed transfer, interface mirror and same-author invocation distinct from reuse",()=>{
 const transfers=d.edges.filter(e=>e.kind==="proposed-transfer");
 assert.equal(transfers.length,2);assert.equal(d.edges.filter(e=>e.kind==="interface-mirror").length,1);
 assert.equal(d.edges.filter(e=>e.kind==="source-invocation").length,3);
 const t=by("transfer:367:1929");assert.equal(t.provider,"pr:svyable/matheconlib#367");assert.equal(t.client,"pr:matheconlib/matheconlib#1929");
 assert.equal(d.edges.filter(e=>e.kind==="native-use"&&e.nodes.some(id=>id.includes("367")||id.includes("375"))).length,0);
 const gln=map.get("candidate:gln-convexon-bounded");
 assert.equal(gln.status,"candidate-unverified");assert.equal(gln.ci,null);assert.equal(gln.mergeCommit,null);
 assert.equal(by("transfer:gln-convexon:1978").client,"issue:matheconlib/matheconlib#1978");
 const bad=clone();bad.edges.find(e=>e.id==="transfer:367:1929").kind="native-use";assert.throws(()=>validateGraph(bad),/Invalid decl reference/);
});
test("branch source candidate counts once despite sibling commits; focused receipt is separate from upstream",()=>{
 const z=map.get("candidate:bartle-graves"),s=map.get("candidate:strong-jensen");
 assert.equal(z.status,"candidate-unverified");assert.equal(z.ci,null);
 assert.equal(d.edges.filter(e=>e.kind==="branch-delta"&&e.nodes.includes(z.id)).length,1);
 assert.equal(d.edges.filter(e=>e.kind==="commit-actor"&&e.work===z.id).length,2);
 assert.equal(s.status,"candidate-focused-verified");assert(s.ci);assert.equal(s.mergeCommit,null);
 const bad=clone();bad.nodes.find(n=>n.id===z.id).ci=s.ci;assert.throws(()=>validateGraph(bad),/Unverified candidate/);
});
test("filter toggles preserve attribution and cannot treat fork owners as proof authors",()=>{
 for(const actor of d.subjects){
  const g=selectGraph(d,{subject:actor});
  for(const e of g.edges)assert(edgeSubjects(e,map).includes(actor));
  for(const lane of ["mathematics","collaboration","activity","lineage"]){
   const sub=selectGraph(d,{subject:actor,lane});
   for(const e of sub.edges)assert.deepEqual(edgeAttribution(e,map),edgeAttribution(by(e.id),map));
  }
 }
 const g=selectGraph(d,{subject:"gh:98733450",relation:"native-use"});assert.equal(g.edges.length,0);
 const z=selectGraph(d,{subject:"gh:98733450",relation:"review-adoption"});assert.equal(z.edges.length,1);
 const bad=clone();const e=bad.edges.find(x=>x.kind==="authored-pr"&&x.nodes.includes("gh:129682319"));e.nodes[0]="gh:1121490";assert.throws(()=>validateGraph(bad),/PR authorship/);
});
test("draft cannot turn into merged receipt, close actor must be explicit, invalid source links fail",()=>{
 let bad=clone();const e=bad.edges.find(x=>x.kind==="upstream-merge");const a=bad.nodes.find(x=>x.id===e.nodes[0]);a.mergeCommit=null;assert.throws(()=>validateGraph(bad),/No merge/);
 bad=clone();bad.edges.find(e=>e.kind==="pr-closed").eventActor="gh:129682319";assert.throws(()=>validateGraph(bad),/Event actor/);
 bad=clone();bad.edges[0].sources[0].url="javascript:alert(1)";assert.throws(()=>validateGraph(bad),/public evidence/);
});
