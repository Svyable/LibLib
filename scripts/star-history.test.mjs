// SPDX-License-Identifier: 0BSD
import assert from "node:assert/strict";
import test from "node:test";
import {readFile} from "node:fs/promises";
import {validateSnapshot,historyFor,parseLink,pageURL,selectTargets,API_VERSION,IDENTITY_SEED,MAX_PAGES} from "../docs/star-history/model.mjs";
import {verifyPayloads,digest,collect} from "./collect-star-history.mjs";
const seedBytes=await readFile(new URL("../docs/social/observations/2026-12-29.json",import.meta.url));
const seed=JSON.parse(seedBytes.toString("utf8"));
const snapshot=JSON.parse(await readFile(new URL("../docs/star-history/history.json",import.meta.url),"utf8"));
const project=key=>snapshot.projects.find(p=>p.key===key);
const copy=()=>structuredClone(snapshot);
test("checked source identity, 15 raw compact response byte hashes and 294 weekly records",()=>{
 assert.equal(digest(seedBytes),IDENTITY_SEED.sha256);
 assert.equal(validateSnapshot(snapshot,seed),snapshot);assert.equal(verifyPayloads(snapshot),snapshot);
 assert.equal(snapshot.projects.length,10);
 assert.equal(new Set(snapshot.projects.map(p=>p.id)).size,10);
 assert.equal(snapshot.projects.reduce((n,p)=>n+p.pages.length,0),15);
 assert.equal(snapshot.projects.flatMap(p=>p.pages).flatMap(p=>p.weeks).length,294);
 assert.equal(snapshot.projects.every(p=>p.pages.length<=MAX_PAGES),true);
});
test("bounded date window excludes newest week; creation flows not net balance",()=>{
 const m=historyFor(project("mathlib"));assert.equal(m.status,"bounded");assert.equal(m.closedWeeks,59);assert.equal(m.points.length,413);assert.equal(m.reportedCreations,2465);
 assert.equal(m.points[0].label,"2025-11-09");assert.equal(m.points.at(-1).label,"2026-12-26");assert.equal(m.points[0].cumulative,m.points[0].creations);
 assert.equal(m.points.at(-1).cumulative,m.reportedCreations);assert(m.points.every(p=>p.week!==m.omittedNewestWeek.week));
 const mel=historyFor(project("mel"));assert.equal(mel.status,"pagination-exhausted");assert.equal(mel.closedWeeks,45);assert.equal(mel.reportedCreations,75);
 assert.equal(mel.omittedNewestWeek.total,1);
 for(const key of ["agri","wave","energy","liblib"]){const h=historyFor(project(key));assert.equal(h.closedWeeks,0);assert.equal(h.points.length,0);assert.equal(h.reportedCreations,null)}
 assert.equal(snapshot.projects.reduce((n,p)=>n+historyFor(p).points.length,0),1988);
});
test("weekly shape sums/order and broken source identities fail closed",()=>{
 let s=copy();s.projects[0].pages[0].weeks[0].days[0]++;assert.throws(()=>validateSnapshot(s,seed),/sum/);
 s=copy();s.projects[0].pages[0].weeks[0].days.pop();assert.throws(()=>validateSnapshot(s,seed),/sum/);
 s=copy();s.projects[0].pages[1].weeks[0].week=s.projects[0].pages[0].weeks.at(-1).week;assert.throws(()=>validateSnapshot(s,seed),/week tokens/);
 s=copy();s.projects[1].id=s.projects[0].id;assert.throws(()=>validateSnapshot(s,seed),/Identity seed/);
 s=copy();s.projects[0].pages[0].weeks[0].week+=864000;assert.throws(()=>validateSnapshot(s,seed),/newest week/);
});
test("scope, pagination, exact raw response-byte digest and activation boundaries",()=>{
 let s=copy();s.scope="net star stock";assert.throws(()=>validateSnapshot(s,seed),/metadata/);
 s=copy();s.projects[0].pages[0].link=s.projects[0].pages[0].link.replace("129571436","365697493");assert.throws(()=>validateSnapshot(s,seed),/canonical identity/);
 s=copy();s.projects[0].pages[1].url="https://example.org/";assert.throws(()=>validateSnapshot(s,seed),/page provenance/);
 s=copy();s.projects[0].pages[0].weeks[0].days[0]++;s.projects[0].pages[0].weeks[0].total++;assert.throws(()=>verifyPayloads(s),/digest mismatch/);
 s=copy();s.projects[0].pages.pop();assert.throws(()=>validateSnapshot(s,seed),/failure reason/);
 assert.throws(()=>parseLink('<https://api.github.com/repositories/129571436/stargazers/history?per_page=30&page=3>; rel="next"',"129571436",1),/direction/);
});
test("collector replay of exact observed pages is bounded and deterministic, no external API",async()=>{
 const byURL=new Map(snapshot.projects.flatMap(p=>p.pages).map(p=>[p.url,p]));
 let calls=0;const now=()=>snapshot.observedBetweenUTC[1];
 const replay=await collect({seed,now,request:async url=>{
  calls++;const p=byURL.get(url);assert(p,"Unexpected public endpoint");
  return {status:200,ok:true,headers:{get:k=>({"link":p.link,"date":p.responseDate,"x-github-api-version-selected":API_VERSION,"x-ratelimit-remaining":"59"}[k]??null)},text:async()=>JSON.stringify(p.weeks)};
 }});
 assert.equal(calls,15);assert.equal(replay.projects.length,10);assert.equal(historyFor(replay.projects[1]).reportedCreations,2465);
 assert.deepEqual(replay.projects.map(p=>p.pages.map(q=>q.sha256)),snapshot.projects.map(p=>p.pages.map(q=>q.sha256)));
});
test("missing public responses stay unavailable, no inferred zero and no repeated retries",async()=>{
 const seen=[];const replay=await collect({seed,now:()=>snapshot.observedBetweenUTC[1],request:async url=>{
  seen.push(url);return {ok:false,status:429,headers:{get:()=>null}};
 }});
 assert(seen.length<=3);assert.equal(replay.projects.length,10);
 assert(replay.projects.every(p=>historyFor(p).points.length===0&&historyFor(p).reportedCreations===null&&historyFor(p).status==="unavailable"));
});
