import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {summarizeRemoval,profileRemovals,originalReach} from "./removal.mjs";
import {summarizePilot} from "./model.mjs";
const d=JSON.parse(readFileSync(new URL("./pilot.json",import.meta.url)));
const s=summarizePilot(d);
assert.equal(s.clients,5);assert.equal(s.mergedClients,0);assert.equal(s.openClients,5);assert.equal(s.draftClients,5);assert.equal(s.providerPRs,7);assert.equal(s.declarationEdges,12);assert.equal(s.relationships.length,1);assert.equal(s.relationships[0].declarationEdges,12);
const edit=(f)=>{const c=structuredClone(d);f(c);return c};
assert.deepEqual(summarizePilot(edit(c=>c.groups.push(structuredClone(c.groups[0])))),s);
for(const [name,f] of [
  ["same actor despite changed login",c=>{c.groups[0].edges[0].provider.actor.id=c.groups[0].client.actor.id;c.groups[0].edges[0].provider.actor.login="renamed"}],
  ["stale source revision",c=>{const e=c.groups[0].edges[0];e.use.url=e.use.url.replace(e.use.revision,"a".repeat(40));e.use.revision="a".repeat(40)}],
  ["opaque actor ID",c=>c.groups[0].client.actor.id="R_opaque"],
  ["claimed merge without receipt",c=>{c.groups[0].client.merged=true;c.groups[0].client.state="closed"}],
  ["missing invocation",c=>c.groups[0].edges[0].occurrences=[]],
  ["conflicting duplicate",c=>{const e=structuredClone(c.groups[0].edges[0]);e.clientSite="other";c.groups[0].edges.push(e)}],
  ["broken link",c=>c.groups[0].edges[0].definition.url="https://example.com"],
  ["failed CI",c=>c.groups[0].verification.conclusion="failure"],
  ["same-repo boundary",c=>{const p=c.groups[0].edges[0].provider;p.repository="other/repo";p.url="https://github.com/other/repo/pull/"+p.number}]
])assert.throws(()=>summarizePilot(edit(f)),undefined,name);
console.log("Reuse pilot: 5 independent-author draft clients, 12 declaration edges, 7 provider PRs, 1 relationship; duplicate and 9 mutation controls passed.");

// Start from the checked-in receipts. Mutations occur in cloned test data only.
const fixture=JSON.parse(readFileSync(new URL("./removal.json",import.meta.url)));
const full=summarizeRemoval(d,fixture);
assert.equal(full.verified,12);
assert.deepEqual(full.reach,{proofs:6,accounts:1,repositories:1,chain:1});
assert.equal(full.original,9);
assert.equal(full.adapted,3);
const total={total:12,verified:12,original:9,adapted:3,day:fixture.observedAt.slice(0,10)};
assert.deepEqual(profileRemovals(full,129682319,'reuseOut'),total);
assert.deepEqual(profileRemovals(full,1121490,'reuseIn'),total);
assert.equal(profileRemovals(full,1121490,'reuseOut'),null);
assert.equal(profileRemovals(full,129682319,'reuseIn'),null);
assert.equal(profileRemovals(full,100,'reuseOut'),null);
assert.equal(profileRemovals(null,129682319,'reuseOut'),null);
function changed(fields) {
  const copy=structuredClone(fixture);
  Object.assign(copy.rows.find(r=>r.client===1920),fields);
  return copy;
}
for(const fields of [
  {removed:'pass'}, {removed:'timeout'}, {removed:'inconclusive'}, {baseline:'fail'},
  {restored:'fail'}, {control:'fail'}, {direct:false}, {replay:false}, {axioms:['sorryAx']},
  {axioms:['unknown']}, {removed:'pass',verified:true},{donorAxioms:['sorryAx']},{typeCheckedWithoutDonor:false},
  {controlName:'other'},{missing:'Other.theorem'},{errorKind:'timeout'},{proofHash64:''},{caller:'Wrong.proof'},{sourceSHA256:'123'},{module:'Wrong'}
]){
  const report=summarizeRemoval(d,changed(fields));
  assert.equal(report.verified,11,JSON.stringify(fields));
  assert.equal(profileRemovals(report,129682319,'reuseOut').verified,11);
}
for(const fields of [
  {revision:d.groups[0].edges[0].provider.head},{head:'a'.repeat(40)},{line:1},
  {provider:9},{client:1},{declaration:'Other.name'},{control:undefined},{replay:'true'},
  {removed:'error'},{axioms:null},{scope:'named-example-narrow-imports'}
])assert.throws(()=>summarizeRemoval(d,changed(fields)));
assert.throws(()=>summarizeRemoval(d,{...fixture,rows:fixture.rows.slice(1)}));
assert.throws(()=>summarizeRemoval(d,{...fixture,rows:[...fixture.rows,fixture.rows[0]]}));
assert.throws(()=>summarizeRemoval(d,{...fixture,observedAt:'2000-01-01T00:00:00Z'}));
assert.equal(summarizeRemoval(edit(c=>c.groups.push(c.groups[0])),fixture).verified,12);
assert.throws(()=>summarizeRemoval(d,{...fixture,toolchain:'leanprover/lean4:stable'}));
assert.throws(()=>summarizeRemoval(d,{...fixture,manifestSHA256:'f'.repeat(64)}));
const promoted=structuredClone(fixture);
promoted.rows.find(r=>r.client===1451).scope='original-module';
assert.throws(()=>summarizeRemoval(d,promoted),/scope/);
console.log("Removal model: independent directions, provenance joins, duplicate refusal and controlled failures passed.");

// Exercise chain length in edges, including a repeated edge, exact pin
// mismatch, module mismatch and exclusions for adaptations and failed controls.
const row = [...full.rows.values()].find(x=>x.client.number===2003);
const after = structuredClone(row);
after.receipt = {...row.receipt, caller:'New.consumer', declaration:row.receipt.caller,
  revision:row.receipt.head, donorModule:row.receipt.module};
after.client.actor.id='999';
assert.deepEqual(originalReach([row,row,after]),{proofs:2,accounts:2,repositories:1,chain:2});
for(const flag of [{adapted:true},{verified:false}]){
  assert.deepEqual(originalReach([row,{...after,...flag}]),{proofs:1,accounts:1,repositories:1,chain:1});
}
for(const drift of [{revision:'b'.repeat(40)},{donorModule:'Other'},{declaration:'Other.consumer'}]){
  assert.equal(originalReach([row,{...after,receipt:{...after.receipt,...drift}}]).chain,1);
}
const cycle={...row,receipt:{...row.receipt,revision:after.receipt.head,
  donorModule:after.receipt.module,declaration:after.receipt.caller}};
assert.throws(()=>originalReach([cycle,after]),/Cycle/);
assert.deepEqual(originalReach([]),{proofs:0,accounts:0,repositories:0,chain:0});
console.log('Original proof graph: deduplication, isolation by module and revision, cycle refusal and a two-edge path passed.');
