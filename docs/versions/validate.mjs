import fs from "node:fs";
import assert from "node:assert/strict";
import { compare, validate } from "./model.mjs";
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
assert.equal(by.lean.release.tag,null);
// Negative controls: duplicate identity, stale source pin, false release and false lock.
for (const mutate of [
  d=>d.repositories[1].identity.id=d.repositories[0].identity.id,
  d=>d.repositories[0].toolchain.evidence.url=d.repositories[0].toolchain.evidence.url.replace(d.repositories[0].snapshot.revision,"main"),
  d=>d.repositories[0].release.tag="v4.39.0",
  d=>d.repositories.find(r=>r.id==="wave").dependencyLock.packages=[]
]) { const bad=structuredClone(data);mutate(bad);assert.throws(()=>validate(bad)); }
assert.equal(fs.readFileSync(new URL("./index.html",import.meta.url),"utf8"),render(data,compare,validate));
console.log("Validated 15 source snapshots, 11 committed locks, comparison boundaries, 4 negative controls, and reproducible static HTML.");
