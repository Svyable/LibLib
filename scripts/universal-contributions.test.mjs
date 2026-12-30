// SPDX-License-Identifier: 0BSD
import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {validateLedger,identityGroups,projectLedger,downstream,filterRows} from "../docs/contributions/model.mjs";
const read=async p=>JSON.parse(await readFile(new URL("../docs/contributions/"+p,import.meta.url),"utf8"));
const [data,schema]=await Promise.all(["illustrative-001.json","schema.json"].map(read));
const clone=()=>structuredClone(data);
const row=(p,id)=>p.rows.find(c=>c.id===id);
const work=(d,id)=>d.contributions.find(c=>c.id===id);
const source=(d,id)=>d.sources.find(s=>s.id===id);
test("synthetic scope and machine-readable schema deliberately exclude live data",()=>{
  assert.equal(schema.properties.mode.const,"synthetic");assert.equal(validateLedger(data),data);
  const d=clone();d.mode="public";assert.throws(()=>validateLedger(d),/synthetic/);
  const e=clone();e.sources[0].url="https://example.com/real";assert.throws(()=>validateLedger(e),/synthetic immutable/i);
  const f=clone();f.contributions[0].unverifiedRanking=100;assert.throws(()=>validateLedger(f),/fields/);
});
test("one canonical work despite versions, explicit crosspost and duplicate actor credit",()=>{
  const p=projectLedger(data),a=row(p,"field-discovery");
  assert.deepEqual(p.summary,{canonicalContributions:9,pinnedContributions:8,representations:10,supportedRoleCredits:8,independentSupportedChecks:3,identityGroups:7,supportedReuseEdges:5});
  assert.equal(a.representations.length,3);
  assert.equal(a.credits.length,1);
  assert.deepEqual(a.credits[0].accounts,["local:field-a","orcid:fixture-a"]);
  assert.equal(a.credits[0].evidence.length,2);
  const d=clone();work(d,a.id).credits.push(work(d,a.id).credits[0]);
  assert.equal(projectLedger(d).summary.supportedRoleCredits,p.summary.supportedRoleCredits);
});
test("namespace-local identity and verified voluntary link, never same-name join",()=>{
  const p=identityGroups(data);
  assert.equal(p.byKey.get("local:field-a"),p.byKey.get("orcid:fixture-a"));
  assert.notEqual(p.byKey.get("local:other-a"),p.byKey.get("local:field-a"));
  const d=clone();d.identityLinks[0].consentB="unknown";assert.throws(()=>validateLedger(d),/voluntarily/);
  const e=clone();e.identityLinks[1].verification="verified";assert.throws(()=>validateLedger(e),/voluntarily/);
  const f=clone();f.identityLinks[0].evidence=null;assert.throws(()=>validateLedger(f),/exact asserted/);
});
test("precise source version, work ownership and explicit equivalence required",()=>{
  let d=clone();d.sources.push({...d.sources[0],id:"different-alias",digest:"1".repeat(64)});assert.throws(()=>validateLedger(d),/Duplicate source record version/);
  d=clone();const a=work(d,"field-discovery");a.representations[2].equivalence=null;assert.throws(()=>validateLedger(d),/exact asserted/);
  d=clone();const b=work(d,"open-tool"), bs=source(d,b.representations[0].source);bs.recordId="field-discovery";bs.version="different-version";assert.throws(()=>validateLedger(d),/more than one canonical/);
  d=clone();const c=work(d,"field-discovery");source(d,c.representations[1].source).recordId="unrelated";assert.throws(()=>validateLedger(d),/Version must retain/);
  d=clone();d.sources[0].digest="bad";assert.throws(()=>validateLedger(d),/SHA-256/);
  d=clone();d.sources[0].observedAt="2026-02-30T00:00:00Z";assert.throws(()=>validateLedger(d),/Invalid source observation/);
});
test("source-backed role and verification assertions must bind exact target",()=>{
  let d=clone();work(d,"field-discovery").credits[0].role="reviewer";assert.throws(()=>validateLedger(d),/exact asserted/);
  d=clone();work(d,"field-discovery").checks[1].independence="unknown";assert.throws(()=>validateLedger(d),/exact asserted/);
  d=clone();work(d,"pending-observation").credits[0].state="supported";assert.throws(()=>validateLedger(d),/pinned/);
  d=clone();work(d,"cleared-discrepancy").resolutionEvidence=null;assert.throws(()=>validateLedger(d),/exact asserted/);
});
test("self check overrides asserted independence; unknown stays unknown; methods not a rank",()=>{
  const p=projectLedger(data),a=row(p,"field-discovery"),d=row(p,"formal-certificate");
  assert.equal(a.checks.find(c=>c.method==="source-review").independence,"self");
  assert.equal(a.checks.find(c=>c.method==="reproduction").independence,"independent-supported");
  assert.deepEqual(d.evidenceKinds,["source-documented","reproduction","kernel-replay"]);
  assert.equal(d.resolution,"unresolved");
  assert.deepEqual(row(p,"cleared-discrepancy").evidenceKinds,["source-documented"]);
  assert.equal(row(p,"cleared-discrepancy").resolution,"cleared");
  const f=clone(),c=work(f,"field-discovery");c.checks[1].independence="unknown";source(f,c.checks[1].evidence).assertion.independence="unknown";
  assert.equal(row(projectLedger(f),c.id).checks.find(q=>q.method==="reproduction").independence,"unknown");
});
test("unique downstream through diamond, duplicate links and cycles; no unknown-edge reach",()=>{
  const r=downstream(data,"field-discovery");
  assert.deepEqual(r,["downstream-use","lab-reproduction","open-tool","plain-language-guide"]);
  assert(!r.includes("pending-observation"));
  const d=clone();const x={id:"extra-cycle",namespace:"illustrative",recordId:"extra-cycle",version:"v1",digest:"f".repeat(64),url:"https://example.invalid/ledger/cycle",observedAt:data.observedAt,assertion:{kind:"reuse",from:"downstream-use",to:"field-discovery"}};
  d.sources.push(x);d.reuse.push({from:"downstream-use",to:"field-discovery",state:"supported",evidence:x.id});
  assert.deepEqual(downstream(d,"field-discovery"),r);
  assert.equal(projectLedger(d).summary.supportedReuseEdges,6);
  const e=clone();e.reuse[0].to="pending-observation";assert.throws(()=>validateLedger(e),/pinned endpoints/);
});
test("projection never mutates source records; prior snapshots are not silently rewritten",()=>{
  const before=JSON.stringify(data);const original=projectLedger(data);
  const d=clone();d.snapshotId="illustrative-002";d.identityLinks[0].verification="pending";d.identityLinks[0].evidence=null;
  const later=projectLedger(d);
  assert.equal(original.summary.supportedRoleCredits,8);assert.equal(later.summary.supportedRoleCredits,9);
  assert.equal(original.snapshotId,"illustrative-001");assert.equal(later.snapshotId,"illustrative-002");
  assert.equal(JSON.stringify(data),before);
  assert.equal(projectLedger(data).summary.identityGroups,7);
});
test("filters treat unknown, provenance, verification and resolution independently",()=>{
  const {rows}=projectLedger(data);
  assert.deepEqual(filterRows(rows,{evidenceStrength:"kernel-replay"}).map(c=>c.id),["formal-certificate"]);
  assert.deepEqual(filterRows(rows,{resolution:"cleared"}).map(c=>c.id),["cleared-discrepancy"]);
  assert.deepEqual(filterRows(rows,{provenance:"unknown"}).map(c=>c.id),["pending-observation"]);
  assert.equal(filterRows(rows,{role:"curator"}).length,0);
  assert.deepEqual(filterRows(rows,{text:"local:teacher-e"}).map(c=>c.id),["plain-language-guide"]);
});
