// SPDX-License-Identifier: 0BSD
import assert from "node:assert/strict";
import test from "node:test";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {validateSnapshot,badgesFor,IDENTITY_SEED} from "../docs/badges/model.mjs";
const seedBytes=await readFile(new URL("../docs/social/observations/2026-12-29.json",import.meta.url));
const seed=JSON.parse(seedBytes.toString("utf8"));
const data=JSON.parse(await readFile(new URL("../docs/badges/evidence.json",import.meta.url),"utf8"));
const clone=()=>structuredClone(data);
const get=(repositoryId,actorId,s=data)=>badgesFor(s,seed,{repositoryId,actorId});
test("bounded exact public source identities and checked seed",()=>{
 assert.equal(createHash("sha256").update(seedBytes).digest("hex"),IDENTITY_SEED.sha256);
 assert.equal(validateSnapshot(data,seed),data);assert.equal(data.records.length,8);
 assert.equal(new Set(data.records.map(r=>r.repositoryId)).size,3);
 assert.equal(new Set(data.records.map(r=>r.actorId)).size,4);
});
test("MEL collaborator, exact merged-PR contributor, comment review and project-listed core remain separate",()=>{
 const s=get("1161314259","129682319");
 assert.deepEqual(s.association.map(x=>x.value),["COLLABORATOR"]);assert.equal(s.association[0].sources.length,3);
 assert.deepEqual(s.activity.map(x=>[x.value,x.observedCount]),[["merged-pull-request",2],["comment-review",1]]);
 assert.match(s.activity[1].sources[0],/pullrequestreview-6530265461$/);
 assert.equal(s.recognition[0].value,"published");assert.equal(s.recognition[0].label,"Project-listed Core contributor");
 assert.equal(s.permissionStatus,"unknown/not requested");
});
test("published core explicit roster independent from observed collaborator association",()=>{
 const b=get("1161314259","1121490");assert.equal(b.association[0].value,"COLLABORATOR");assert.equal(b.recognition[0].value,"published");assert.equal(b.recognition[0].label,"Project-listed Core contributor");assert.equal(b.activity.length,0);
 const t=get("1161314259","66352028");assert.equal(t.association[0].value,"COLLABORATOR");assert.equal(t.activity.length,0);assert.equal(t.recognition.length,0);
});
test("Mathlib NONE/open not contributor; kim-em merged and contributor; own repo OWNER",()=>{
 const s=get("365697493","129682319");assert.equal(s.association[0].value,"NONE");assert.equal(s.association[0].positive,false);assert.equal(s.activity.length,0);
 const k=get("365697493","477956");assert.equal(k.association[0].value,"CONTRIBUTOR");assert.equal(k.activity[0].observedCount,1);
 const own=get("1515729354","129682319");assert.equal(own.association[0].value,"OWNER");assert.equal(own.activity[0].observedCount,1);assert.equal(own.recognition.length,0);
});
test("no evidence is not declined; no cross-repo or name-only role",()=>{
 const absent=get("365697493","66352028");assert.equal(absent.status,"not-observed");assert.equal(absent.association.length,0);assert.equal(absent.permissionStatus,"unknown/not requested");
 assert.throws(()=>get("365697493","Svyable"),/numeric/);
 let s=clone();s.records[0].repositoryId="365697493";assert.throws(()=>validateSnapshot(s,seed),/identity/);
 s=clone();s.records[0].authorAssociation="ADMIN";assert.throws(()=>validateSnapshot(s,seed),/identity/);
});
test("draft proposal, fake publication, duplicate source, fake merge and blocking review rejected or not badged",()=>{
 let s=clone();const i=s.recognition.findIndex(x=>x.actorId==="129682319");
 s.roster.checkedAccounts.find(x=>x.actorId==="129682319").listed=false;
 s.recognition[i]={"kind":"proposed-role","status":"proposed","role":"Core contributor","actorId":"129682319","login":"Svyable","repositoryId":"1161314259","observedAt":"2026-12-29T04:58:30Z","source":"https://github.com/matheconlib/matheconlib/pull/1464","sourceCommit":"994ef35e2d75b50831482ec3f365c1dbc6c8bd1f","sourceBlob":"0a2eadc5ff97bb00e36529d9cfba4b486089b2c2","sourcePath":"website/src/index.njk","sourceLine":"      <li>Sven Benson<span class=\"aff\">Independent researcher</span><a class=\"handle\" href=\"https://github.com/Svyable\">@Svyable</a></li>","proposalEvidenceRecordId":"6074466762"};
 assert.equal(get("1161314259","129682319",s).recognition[0].value,"proposed");
 s.recognition[i].status="published";assert.throws(()=>validateSnapshot(s,seed),/Draft role proposal/);
 s=clone();s.roster.checkedAccounts.find(x=>x.actorId==="129682319").listed=false;assert.throws(()=>validateSnapshot(s,seed),/Published role/);
 s=clone();s.records.push(s.records[0]);assert.throws(()=>validateSnapshot(s,seed),/Duplicate/);
 s=clone();s.records.find(x=>x.number===47847).merged=true;assert.throws(()=>validateSnapshot(s,seed),/pull request state/);
 s=clone();s.records.find(x=>x.kind==="review").recordState="CHANGES_REQUESTED";assert(!get("1161314259","129682319",s).activity.some(x=>x.value==="comment-review"));
 s=clone();s.records.find(x=>x.kind==="review").repositoryIdentityVia="https://api.github.com/repos/Svyable/LibLib/pulls/1748";assert.throws(()=>validateSnapshot(s,seed),/review evidence/);
});
