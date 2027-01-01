// SPDX-License-Identifier: 0BSD
import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {starLane,roleLanes,activityLane,reuseLane} from "../docs/evidence-lanes.mjs";
const read=async p=>JSON.parse(await readFile(new URL("../docs/"+p,import.meta.url),"utf8"));
const [seed,star,badges,activity,reuse]=await Promise.all(["social/observations/2026-12-29.json","star-history/history.json","badges/evidence.json","recon/activity-metrics-pilot.json","reuse/pilot.json"].map(read));
const mathlib={library:true,key:"mathlib",repo:"leanprover-community/mathlib4",githubId:"365697493",role:"primary"};
const sven={library:false,key:"id:129682319",role:"primary"};
test("star creation bounded provider buckets and no fabricated account/young-repo history",()=>{
 const result=starLane(star,seed,mathlib);assert.equal(result.reportedCreations,2465);assert.equal(result.points.length,413);assert.equal(result.status,"bounded");
 assert.equal(result.points.at(-1).label,"2026-12-26");
 assert.match(starLane(star,seed,sven).reason,/Repository-only/);
 assert.match(starLane(star,seed,{...mathlib,repo:"Svyable/mathlib4"}).reason,/Missing/);
 const young=starLane(star,seed,{library:true,key:"energy",repo:"Svyable/EnergyLib",role:"primary"});assert.equal(young.points.length,0);assert.equal(young.reportedCreations,null);
});
test("role groups use stable identity, actual role provenance and draft distinction",()=>{
 const groups=roleLanes(badges,seed,sven);assert.equal(groups.length,3);
 const mel=groups.find(g=>g.repository==="matheconlib/matheconlib");
 assert(mel.association.some(a=>a.value==="COLLABORATOR"));assert.equal(mel.recognition[0].value,"published");
 assert(mel.activity.some(a=>a.value==="comment-review"));
 const math=roleLanes(badges,seed,mathlib);assert.equal(math.length,2);
 assert(math.find(a=>a.login==="kim-em").activity.some(x=>x.value==="merged-pull-request"));
 assert.equal(math.find(a=>a.login==="Svyable").association[0].positive,false);
 assert.deepEqual(roleLanes(badges,seed,{...sven,key:"login:Svyable"}),[]);
 assert.deepEqual(roleLanes(badges,seed,{...mathlib,repo:"Svyable/mathlib4"}),[]);
});
test("daily detail sample preserves primary/fork and authored PR vs exact commit occurrences",()=>{
 const primary=activityLane(activity,sven),fork=activityLane(activity,{...sven,role:"fork"});
 assert.equal(primary.rows.length,11);assert.equal(primary.totals.prReportedCommits,28);
 assert.equal(fork.rows.length,9);assert.equal(fork.totals.prReportedCommits,50);
 assert(primary.rows.every(r=>r.role==="primary"));assert(fork.rows.every(r=>r.role==="fork"));
 assert.equal(primary.points.reduce((n,p)=>n+p.sampled,0),11);
 assert.equal(activityLane(activity,mathlib).totals,null);
});
test("proof samples stay source-bound and no receipt-publication double count",()=>{
 const p=activityLane(activity,sven);assert.equal(p.proofs.length,3);
 const agri=p.proofs.find(x=>x.proofPr==="svyable/agrilib#9");
 assert.equal(agri.namedAuditCount,32);assert.equal(agri.sourceTheorems,9);assert.equal(agri.definitions,8);assert.match(agri.receiptPublicationURL,/\/pull\/11$/);
 const wave=p.proofs.find(x=>x.proofPr==="svyable/wavelib#16");assert.equal(wave.sourceTheorems,29);assert.equal(wave.definitions,11);
 const energy=p.proofs.find(x=>x.proofPr==="svyable/energylib#21");assert.equal(energy.namedAuditCount,23);assert.equal(energy.definitions,null);assert.equal(energy.sourceTheorems,null);
 assert(!p.proofs.some(x=>x.proofPr==="svyable/wavelib#12"));
});
test("missing metrics and days remain unknown; duplicate or stale proof refuses",()=>{
 const modified=structuredClone(activity),row=modified.rows.find(r=>r.prAuthorId===129682319&&r.role==="primary");
 row.prAdditions=null;
 const p=activityLane(modified,sven);assert.equal(p.totals.prAdditions,null);assert.equal(p.points.find(x=>x.date===row.mergedAt.slice(0,10)).values.prAdditions,null);
 const agri=activityLane(activity,{library:true,key:"agri",repo:"Svyable/AgriLib",role:"primary"});assert(agri.points.some(x=>x.sampled===0&&x.values.prAdditions===null));
 let bad=structuredClone(activity);bad.rows.push(bad.rows[0]);assert.throws(()=>activityLane(bad,sven),/duplicate/);
 bad=structuredClone(activity);bad.proofSamples.records[0].sourceMatches[0].blobs[0].blob="0".repeat(40);assert.throws(()=>activityLane(bad,sven),/audit evidence invalid/);
 assert.equal(activityLane(activity,{library:true,key:"agri",repo:"Svyable/Other",role:"primary"}).totals,null);
});
test("reuse relationship attaches only to exact scoped provider/client identities, not generic builders",()=>{
 const r=reuseLane(reuse,sven);assert.equal(r.length,1);assert.equal(r[0].provider.id,"129682319");assert.equal(r[0].consumer.id,"1121490");assert.equal(r[0].draftClients,5);assert.equal(r[0].landedClients,0);assert.equal(r[0].invocations,12);assert.equal(r[0].distinctUses,12);
 assert.equal(reuseLane(reuse,{library:false,key:"id:1121490"}).length,1);
 assert.deepEqual(reuseLane(reuse,{library:false,key:"id:477956"}),[]);
 assert.deepEqual(reuseLane(reuse,mathlib),[]);
 assert.equal(reuseLane(reuse,{library:true,key:"mel",repo:"matheconlib/matheconlib",githubId:"1161314259"}).length,1);
 assert.deepEqual(reuseLane(reuse,{library:true,key:"mel",repo:"matheconlib/matheconlib",githubId:"365697493"}),[]);
});
