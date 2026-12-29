import fs from "node:fs";
import assert from "node:assert/strict";
import { compare, validate } from "./model.mjs";
import {createHash} from "node:crypto";
import {joinPlatform,parsePick,comparePicks,renderPlatform} from "./platform.mjs";
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),"utf8"));
const platform=read("./platform-picks.json"),cohort=read("../recon/rocq-cohort.json"),identity=read("../recon/identity-observations.json");
for(const p of platform.picks){const raw=Buffer.from(p.csv);assert.equal(createHash("sha1").update("blob "+raw.length+"\0").update(raw).digest("hex"),p.sha)}
const joined=joinPlatform(platform,cohort,identity);assert.deepEqual(joined.comparison,{shared:154,changed:18,onlyA:2,onlyB:0});assert.equal(joined.rows.length,4);assert(joined.maps.every(m=>m.get("coq").version==="8.18.0"));
const coqeal=joined.rows.find(r=>r.package==="coq-coqeal");assert.equal(coqeal.githubRepositoryId,"16694745");assert.deepEqual(coqeal.versions.map(v=>v.version),["1.1.3","2.0.0"]);
const wrong=structuredClone(platform);wrong.rows.find(r=>r.package==="coq-coqeal").versions[0].version="2.0.0";assert.throws(()=>joinPlatform(wrong,cohort,identity));
const wrongSource=structuredClone(cohort);wrongSource.libraries.find(l=>l.repo==="coq-community/coqeal").metadata=wrongSource.libraries.find(l=>l.repo==="coq-community/coqeal").metadata.filter(m=>!m.path.includes("coq-coqeal.1.1.3/"));assert.throws(()=>joinPlatform(platform,wrongSource,identity));
const falsePatch=structuredClone(platform);falsePatch.scope.patches="verified";assert.throws(()=>joinPlatform(falsePatch,cohort,identity));
assert.deepEqual(comparePicks(new Map([["foo",{version:"1"}]]),new Map()),{shared:0,changed:0,onlyA:1,onlyB:0});
console.log("Rocq Platform exact source join passed: 154 shared, 18 changed, four canonical repos, eight recipes; wrong version, missing recipe and false patch rejected");
import { render } from "./render.mjs";
const path=new URL("./versions.json",import.meta.url);
const data=JSON.parse(fs.readFileSync(path,"utf8"));
const by=validate(data);
assert.equal(data.repositories.length,15);
assert.equal(data.repositories.filter(r=>r.dependencyLock.status==="committed-manifest").length,11);
assert.equal(data.repositories.filter(r=>r.package.declaredVersion!==null).length,9);
let c=compare(by.mel,by.agri);
assert.equal(c.sameToolchain,true);
assert.equal(c.shared,9);
assert.equal(c.conflicts.length,0);
assert.equal(c.identicalResolvedSet,true);
assert.equal(c.identicalFullLock,false);
c=compare(by.mel,by.formalchem);
assert.equal(c.shared,9);
assert.equal(c.onlyB,1);
assert.equal(c.identicalResolvedSet,false);
assert.equal(c.identicalFullLock,false);
c=compare(by.tauceti,by.mathlib);
assert.equal(c.sameToolchain,true);
assert.equal(c.shared,8);
assert.equal(c.conflicts.length,1);
assert.equal(c.conflicts[0].a.name,"batteries");
assert.equal(c.conflicts[0].a.resolvedRevision,"208461cbfb241b1a1c2bcb0b3f8e5d8f26a0d5a4");
assert.equal(c.conflicts[0].b.resolvedRevision,"00039a73925e2518a9ad449e39f3f84d8805f8d8");
c=compare(by.wave,by.energy);
assert.equal(c.lockState,"missing");
assert.equal(c.identicalResolvedSet,false);
assert.equal(by.lean.toolchain.kind,"local-stage-path");
assert.equal(by.lean.compilerSourceVersion.value,"4.39.0-pre");
assert.equal(by.lean.release.tag,"v4.37.1");
assert.equal(by.lean.release.tagResolution.exactSnapshotMatch,false);
assert.equal(data.repositories.filter(r=>r.release.status==="published-latest-release-observed").length,5);
assert.equal(data.repositories.filter(r=>r.release.status==="latest-release-not-returned").length,10);
assert.equal(by.formalchem.release.tagResolution.exactSnapshotMatch,true);
assert.equal(by.formalchem.release.tagResolution.chain[0].type,"tag");
assert.equal(by.englib.release.tagResolution.chain[0].type,"tag");
assert.equal(by.mathlib.release.tagResolution.resolvedCommit,by.physlib.dependencyLock.lockedMathlib.resolvedRevision);
assert.equal(by.mathlib.release.tagResolution.resolvedCommit,by.englib.dependencyLock.lockedMathlib.resolvedRevision);
// Negative controls: duplicate identity, stale source pin, false release and false lock.
for (const mutate of [
  d=>d.repositories[1].identity.id=d.repositories[0].identity.id,
  d=>d.repositories[0].toolchain.evidence.url=d.repositories[0].toolchain.evidence.url.replace(d.repositories[0].snapshot.revision,"main"),
  d=>d.repositories.find(r=>r.id==="wave").release.tag="v0.1.0",
  d=>d.repositories.find(r=>r.id==="formalchem").release.tagResolution.chain[1].sha="0000000000000000000000000000000000000000",
  d=>d.repositories.find(r=>r.id==="wave").dependencyLock.packages=[]
]) { const bad=structuredClone(data);mutate(bad);assert.throws(()=>validate(bad)); }
assert.equal(fs.readFileSync(new URL("./index.html",import.meta.url),"utf8"),render(data,compare,validate,renderPlatform(platform)));
console.log("Validated 15 source snapshots, 11 committed locks, comparison boundaries, 5 negative controls, and reproducible static HTML.");
