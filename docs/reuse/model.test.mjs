import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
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
