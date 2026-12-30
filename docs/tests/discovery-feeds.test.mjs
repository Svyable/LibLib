// SPDX-License-Identifier: 0BSD
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
import {leanSourceFeed,registrationFeed} from "../discovery-feeds.mjs";
const require=createRequire(import.meta.url);
const {catalog,applyIdentityOverlay,filterCatalog,sortCatalog,coverageFunnel,normalize,counts,sourceLabels,resolveHistoryRoute}=require("../galaxy.js");
const read=p=>JSON.parse(readFileSync(new URL("../"+p,import.meta.url),"utf8"));
const reg=read("registry.json"),reservoir=read("recon/reservoir-cohort-500.json"),agda=read("recon/agda-cohort.json"),rocq=read("recon/rocq-cohort.json"),overlay=read("recon/identity-observations.json"),summary=read("leaderboard.json");
const lean=leanSourceFeed(read("recon/lean-source-cohort.json")),pal=registrationFeed(read("registrations/registrations.json"));
const batch2=read("recon/lean-source-batch2.json"),continuation=leanSourceFeed(batch2);
const before=applyIdentityOverlay(catalog(reg,reservoir,agda,rocq),overlay,reservoir.extension.trackedIdentities);
const pilot=applyIdentityOverlay(catalog(reg,reservoir,agda,rocq,lean,pal),overlay,reservoir.extension.trackedIdentities);
const after=applyIdentityOverlay(catalog(reg,reservoir,agda,rocq,lean,continuation,pal),overlay,reservoir.extension.trackedIdentities);
const slug=l=>l.repo.toLowerCase();
const registry=new Map(reg.libraries.map(l=>[slug(l),l.id]));
assert.equal(registry.size,reg.libraries.length);
const trackedId=l=>registry.get(slug(l));
const bySlug=l=>after.get(trackedId(l)??"discovery:"+slug(l));
function checkUnion(directory,...extra){
  const expected=new Set([reg,reservoir,agda,rocq,...extra].flatMap(feed=>feed.libraries.map(slug)));
  assert.equal(directory.size,expected.size);
  assert.deepEqual(new Set([...directory.values()].map(slug)),expected);
  assert.deepEqual(new Set(filterCatalog(directory,"","","tracked").map(r=>r.id)),new Set(registry.values()));
  assert.equal(coverageFunnel(directory,normalize(reg,summary).coverage).discoveryOnly,expected.size-registry.size);
}
checkUnion(before);
checkUnion(pilot,lean,pal);
checkUnion(after,lean,continuation,pal);
assert.equal(continuation.libraries.length,500);
assert.equal(lean.libraries.length,73);assert.equal(pal.libraries.length,25);
assert.deepEqual(filterCatalog(after,"","","tracked").map(x=>x.id),filterCatalog(before,"","","tracked").map(x=>x.id));
for(const [label,n] of [["GigaLean",571],["Direct source",1],["Mathlib downstream",2],["Reservoir",997],["Palomar",25]])assert.equal(sortCatalog(after,{sourceFilter:label}).length,n,label);
const registeredTracked=pal.libraries.filter(trackedId);
assert.equal(sortCatalog(after,{sourceFilter:"Palomar",status:"discovered"}).length,pal.libraries.length-registeredTracked.length);
const tracked=sortCatalog(after,{sourceFilter:"Palomar",status:"tracked"});
assert.deepEqual(tracked.map(x=>x.id).sort(),registeredTracked.map(trackedId).sort());
for(const id of ["erdos-460","fc","fork--svyable--formal-conjectures","proof-atlas"])assert(tracked.some(x=>x.id===id));
assert.equal(tracked.flatMap(x=>x.registrationEvidence).length,registeredTracked.flatMap(x=>x.registrationEvidence).length);
const exact=after.get("discovery:amlalabs/fictionet-sdk");
assert.deepEqual(sourceLabels(exact).sort(),["GigaLean","Reservoir"]);
assert.equal(exact.identityObservation.githubRepositoryId,"1398378063");
assert.notEqual(exact.discoverySources[0].head,exact.discoverySources[1].head);
const cslib=lean.libraries.find(l=>slug(l)==="cslib-community/cslib-frontier");
assert.equal(cslib.identityObservation,null);
assert(bySlug(cslib).discoverySources.some(s=>s.head===cslib.discoverySources[0].head));
assert.equal(after.get("proof-atlas").registrationEvidence.length,3);
assert.equal(after.get("proof-atlas").registrationIdentity.githubRepositoryId,"1494411170");
assert.equal([...after.values()].flatMap(x=>x.registrationEvidence||[]).length,34);
assert.equal(new Set([...after.values()].flatMap(x=>x.registrationEvidence||[]).map(r=>r.id+"@"+r.version)).size,34);
const langlands=after.get("langlands");
assert.equal(langlands.catalogStatus,"tracked");
assert.deepEqual(sourceLabels(langlands),["GigaLean"]);
assert.equal(langlands.discoverySources[0].head,batch2.libraries.find(l=>l.repo===langlands.repo).sources[0].head);
assert.equal(after.has("discovery:math-yiluo/langlands-lib"),false);
// Every promoted source keeps its original provenance, independently of
// the tracked head. Unpromoted entries must still carry no proof audit.
const added=continuation.libraries.filter(l=>!trackedId(l)).map(bySlug);
assert(added.every(l=>l&&l.catalogStatus==="discovered"&&l.buildStatus==="not-assessed"&&l.proofAuditStatus==="not-assessed"));
assert.equal(continuation.libraries.filter(l=>!l.identityObservation).length,499);
assert.equal(added.filter(l=>!l.identityObservation).length,continuation.libraries.filter(l=>!trackedId(l)&&!l.identityObservation).length);
assert.equal(new Set(added.map(slug)).size,500-continuation.libraries.filter(trackedId).length);
for(const candidate of [...lean.libraries,...continuation.libraries]){
  const row=bySlug(candidate);
  assert.equal(row.catalogStatus,trackedId(candidate)?"tracked":"discovered");
  if(trackedId(candidate))assert(!after.has("discovery:"+slug(candidate)));
  for(const evidence of candidate.discoverySources){
    assert.match(evidence.head,/^[a-f0-9]{40}$/);
    assert(evidence.headURL.endsWith(evidence.head));
    assert(row.discoverySources.some(s=>s.source===evidence.source&&s.head===evidence.head&&s.headURL===evidence.headURL));
  }
}
for(const [domain,n,sourceFilter] of [["Lean · Unknown Lean source",204,"GigaLean"],["Lean · Package or dependency candidate",26,"GigaLean"],["Lean · Research result or corpus candidate",143,""]]){
  const rows=continuation.libraries.filter(l=>l.domain===domain);
  assert.equal(rows.length,n);
  assert.deepEqual(new Set(sortCatalog(after,{sourceFilter,domain}).map(slug)),new Set(rows.filter(l=>!trackedId(l)).map(slug)));
}
const burton=after.get("discovery:peterburton1728/sets-of-uniqueness");
assert.deepEqual(sourceLabels(burton),["Direct source"]);
assert.equal(burton.identityObservation.githubRepositoryId,"1515850928");
const bp=burton.discoverySources[0];
assert.equal(bp.head,"762cddb5aaeb65099762cb79339ad09fcd1a2565");
assert.equal(bp.headURL,"https://github.com/peterburton1728/sets-of-uniqueness/commit/"+bp.head);
assert(bp.detail.includes("72 Lean files")&&bp.detail.includes("32 BorelDet port files")&&bp.detail.includes("not verified by LibLib"));
assert.equal(bp.extraLinks.find(x=>x.label.includes("NOTICE")).url,"https://github.com/peterburton1728/sets-of-uniqueness/blob/"+bp.head+"/NOTICE");
// No slug/identity guesses or registration/proof promotion at the adapter boundary.
const one=structuredClone(batch2.libraries[0]);
const direct=structuredClone(batch2.libraries.at(-1));
const wrap=rows=>({...batch2,libraries:rows});
assert.throws(()=>leanSourceFeed(wrap([one,{...one,repo:one.repo.toUpperCase()}])),/Invalid source candidate/);
assert.throws(()=>leanSourceFeed(wrap([{...one,githubRepositoryId:"123",visibility:"public"}])),/identity observation/);
assert.throws(()=>leanSourceFeed(wrap([{...one,visibility:"public"}])),/Unobserved identity/);
assert.throws(()=>leanSourceFeed(wrap([{...one,repo:"PalomarArchive/copy"}])),/Invalid source candidate/);
assert.throws(()=>leanSourceFeed(wrap([{...one,sources:[{...one.sources[0],discoverySource:"palomar_registry"}]}])),/Invalid GigaLean scope/);
assert.throws(()=>leanSourceFeed(wrap([{...direct,sources:[{...direct.sources[0],treeTruncated:true}]}])),/Invalid direct source/);
const alias={...direct,repo:"other/alias",identitySource:"https://api.github.com/repos/other/alias",sources:[{...direct.sources[0],repo:"other/alias",treeSource:"https://api.github.com/repos/other/alias/git/trees/"+bp.head+"?recursive=1"}]};
assert.throws(()=>leanSourceFeed(wrap([direct,alias])),/duplicate repository identity/);
assert.equal(filterCatalog(after,"PALOMAR-2026-12-25-000244").length,1);
assert.equal(resolveHistoryRoute("?repo=svyable%2F500",after,summary).id,"proof-atlas");
assert.match(resolveHistoryRoute("?repo=svyable%2Ferdos-514-ii-palomar",after,summary).error,/Discovery-only/);
assert.equal(counts(normalize(reg,summary)).libraries.length,registry.size);
assert.throws(()=>leanSourceFeed({schemaVersion:1,kind:"lean-source-metadata-pilot",libraries:[{repo:"bad/source",candidateKind:"tooling",buildStatus:"verified",proofAuditStatus:"not-assessed"}]}),/Invalid/);
assert.throws(()=>registrationFeed({schemaVersion:1,entries:[{...read("registrations/registrations.json").entries[0],source:{repository:"PalomarArchive/copied",commit:"0".repeat(40)}}]}),/Preservation/);
console.log("Source feed conservation",after.size,"entries",registry.size,"tracked",after.size-registry.size,"discovery, 34 exact registration records over 25 original repos, source labels and rank isolation checked");
