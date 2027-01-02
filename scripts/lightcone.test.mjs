// SPDX-License-Identifier: 0BSD
import fs from 'node:fs';import assert from 'node:assert/strict';import test from 'node:test';
import {readPinnedRemoval} from '../docs/reuse/removal.mjs';
import {reviewedSnapshot} from '../docs/declarations/lineage-model.mjs';
import {buildLightcone,select,focusCandidates,focusView} from '../docs/lightcone/model.mjs';
const raw=p=>fs.readFileSync(new URL('../docs/'+p,import.meta.url));
const read=p=>JSON.parse(raw(p));
const lineage=await reviewedSnapshot(raw('declarations/lineage.json').toString());
const removal=await readPinnedRemoval(raw('reuse/pilot.json'),raw('reuse/removal.json'));
const input={lineage,pilot:read('reuse/pilot.json'),removal,adoption:read('adoption/receipts.json'),gln:read('bridges/gln.json'),locators:read('lightcone/l4-locators.json')};
const graph=buildLightcone(input);
test('exact cohort counts; one overlapping receipt deduplicated by exact endpoint identity',()=>{
 assert.deepEqual(graph.stats,{proofRelationships:76,bridgeAssociations:73,nodes:175,edges:149,original:9,adapted:3,l4:32,l5:0,bridgeStatements:52,unlinkedEditorial:4});
 assert.equal(new Set(graph.edges.map(e=>e.key)).size,graph.edges.length);
 assert.equal(graph.edges.filter(e=>e.evidence.includes('receipt')).length,32);
 assert.equal(graph.edges.filter(e=>e.evidence.includes('receipt')&&e.evidence.includes('original')).length,1);
});
test('original vs adapted and linked source locations; no draft or source edge earns L5',()=>{
 assert.equal(select(graph,{evidence:'original'}).length,9);
 assert.equal(select(graph,{evidence:'adapted'}).length,3);
 assert.ok(select(graph,{evidence:'adapted'}).every(e=>graph.nodes.get(e.to).kind==='source-site'));
 assert.equal(select(graph,{evidence:'adoption'}).length,0);
 assert.ok(select(graph,{evidence:'original'}).every(e=>e.relation==='independent'));
 assert.ok(select(graph,{evidence:'original'}).every(e=>e.observations.some(o=>o.scope.includes('Original proof term')&&o.axioms?.length)));
 assert.ok(select(graph,{evidence:'receipt',relation:'self'}).length>=9);
});
test('bridge associations cannot be promoted to proof-use or adoption',()=>{
 const rows=select(graph,{q:'p-curvature',evidence:'bridge'});assert.ok(rows.length===2);
 assert.ok(rows.every(e=>e.kind==='bridge'&&e.evidence.join(',')==='bridge'&&e.relation==='bridge'));
 assert.ok(rows.every(e=>graph.nodes.get(e.to).artifactDigest?.length===64));
 assert.ok(rows.every(e=>e.observations[0].scope.includes('8/8 checks passed')));
 const all=select(graph,{evidence:'bridge'});assert.equal(all.length,73);
 assert.ok(all.some(e=>e.observations[0].scope.includes('6/8 checks passed')));
});
test('focus cones are bounded and donor/consumer direction is preserved',()=>{
 const rows=select(graph,{q:'rate_spec'});assert.equal(rows.length,2);
 const keys=focusCandidates(graph,rows);
 const donor=keys.find(k=>graph.nodes.get(k.key).symbol.endsWith('.rate_spec'));
 const view=focusView(graph,rows,donor.key,1);
 assert.equal(view.outgoingTotal,2);assert.equal(view.outgoing.length,1);assert.equal(view.incomingTotal,0);
 assert.ok(rows.every(e=>e.from===donor.key));
 assert.equal(select(graph,{q:'never_a_real_theorem_xyz'}).length,0);
 assert.equal(select(graph,{repo:'Svyable/WaveLib',evidence:'receipt'}).length,18);
});
test('explicit locator mismatch is rejected and stale removal degrades rather than fabricating originals',()=>{
 const loc=structuredClone(input.locators);loc[Object.keys(loc)[0]].revision='0'.repeat(40);
 assert.throws(()=>buildLightcone({...input,locators:loc}),/locator/);
 const nested=Object.keys(input.locators).find(k=>input.locators[k].packageRoot);
 const root=structuredClone(input.locators);delete root[nested].packageRoot;
 assert.throws(()=>buildLightcone({...input,locators:root}),/locator/);
 const stale=buildLightcone({...input,removal:null});
 assert.equal(stale.stats.original,0);assert.equal(stale.stats.adapted,0);
 assert.equal(select(stale,{evidence:'original'}).length,0);
 assert.equal(stale.stats.l4,32);
});
