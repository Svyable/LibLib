// SPDX-License-Identifier: 0BSD
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { pinKey } from './provider-lineage.mjs';
import { resolveHistoricalDojo } from './historical-dojo.mjs';
const receipt=JSON.parse(readFileSync(new URL('./historical-dojo-sample.json',import.meta.url),'utf8'));
// Synthetic source simulation only. Actual immutable source inspection is separate.
const files=new Map();
function node(n) {
  if(!files.has(pinKey(n))) files.set(pinKey(n),{sha:n.blob,lines:[]});
  files.get(pinKey(n)).lines[n.line-1]=n.kind+' '+n.name.split('.').at(-1)+' (x : Nat)';
}
node(receipt.historical.control.node);
for(const e of [...receipt.historical.observations,...receipt.viewer.observations,receipt.native]) {
  node(e.from);node(e.to);if(e.localPremise)node(e.localPremise);
  for(const i of e.at) files.get(pinKey(e.from)).lines[i-1]=
    e.relation==='definition-unfold'?'  unfold '+e.surface:
    e.relation==='definition-simplification'?'  dsimp ['+e.surface+']':'  exact '+e.surface;
}
const read=n => {
  const f=files.get(pinKey(n));
  return f&&{sha:f.sha,content:f.lines.join('\n')};
};
test('raw, viewer and native edges preserve provenance',()=>{
  const r=resolveHistoricalDojo(receipt,read);
  assert.equal(r.archiveRows,2000);assert.equal(r.annotatedRows,898);
  assert.equal(r.liveProvider,'unavailable');
  assert.equal(r.control.inferredDependencyAbsence,false);
  assert.deepEqual(r.edges.map(e=>e.relation),['definition-simplification','theorem-invocation','theorem-invocation','definition-unfold','theorem-invocation']);
  assert.deepEqual(r.edges.map(e=>e.provenance),['immutable-mirror-split','immutable-mirror-split','filtered-viewer-unpinned','filtered-viewer-unpinned','native-source']);
  assert.deepEqual(r.edges.at(-1).occurrenceLines,[134,136]);
  assert.ok(r.edges.every(e=>e.kernelReplay==='not-observed'&&e.adoption==='not-established'));
});
for(const [label,mutate] of [
  ['raw annotation mismatch',r=>r.historical.observations[0].tuple[1][0].full_name='Bad.name'],
  ['raw row mismatch',r=>r.historical.observations[0].rowIndex=2000],
  ['annotation count inflated',r=>r.historical.annotatedRows=2001],
  ['wrong blob',r=>r.viewer.observations[0].to.blob='a'.repeat(40)],
  ['wrong revision',r=>r.viewer.observations[0].to.revision='a'.repeat(40)],
  ['unfold misclassified',r=>r.viewer.observations[1].relation='theorem-invocation'],
  ['unobserved line',r=>r.native.at=[135]],
  ['wrong local donor',r=>r.native.localPremise.blob='a'.repeat(40)],
  ['live access inflation',r=>r.historical.liveProvider='available'],
  ['duplicate edge',r=>r.viewer.observations[1]=r.viewer.observations[0]],
  ['unverified viewer mislabel',r=>r.viewer.viewerRevisionVerified=true],
]) test(label,()=>{
  const copy=structuredClone(receipt); mutate(copy);
  assert.throws(()=>resolveHistoricalDojo(copy,read));
});
