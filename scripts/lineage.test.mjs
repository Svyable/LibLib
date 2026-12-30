// SPDX-License-Identifier: 0BSD
import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {validateLineage,selectFamilies,actorRelation,sourceURL} from '../docs/declarations/lineage-model.mjs';
const data=JSON.parse(readFileSync(new URL('../docs/declarations/lineage.json',import.meta.url)));
const changed=fn=>{const d=structuredClone(data);fn(d);return d};
test('eight selected families, source header grouping and exact direct evidence',()=>{
 assert.equal(validateLineage(data),data);assert.equal(selectFamilies(data).length,8);
 const cut=selectFamilies(data,{family:'directed-cuts'})[0];assert.equal(cut.nodes.length,4);assert.equal(cut.edges.length,2);
 assert.equal(cut.edges.find(e=>e.from==='energy-route').kind,'candidate-correspondence');
 const c=selectFamilies(data,{q:'#1439'})[0];assert.equal(c.id,'production-lots');assert.equal(c.edges.length,4);
 const p=selectFamilies(data,{q:'cov_comm'})[0];assert.equal(p.id,'covariance');assert.equal(p.edges.length,2);
 assert.ok(!p.edges.some(e=>e.from==='portfolio-cov'&&e.to==='risk-transform')); // no transitive promotion
 const collision=selectFamilies(data,{q:'Real.eq_mul_of_superadditive'})[0];assert.equal(collision.edges[0].kind,'same-name-different-statement');
 assert.match(collision.nodes[0].header,/one_lt : 1 < r/);assert.match(collision.nodes[1].header,/∃ᶠ r in atTop/);
 assert.equal(selectFamilies(data,{q:'unmatched-zzzz'}).length,0);assert.equal(selectFamilies(data,{family:'unrecognized'}).length,0);
 assert.match(sourceURL(cut.nodes[0]),/f48af87d42954e8ae323f9f88b26deb99b2ac19f.*#L26-L28$/);
});
test('source invocation witness and matched blob have exact client pins',()=>{
 const use=data.edges.findIndex(e=>e.kind==='source-use'&&e.resolved);
 assert.throws(()=>validateLineage(changed(d=>d.edges[use].witness.revision=d.nodes[0].revision)),/Invocation witness/);
 assert.throws(()=>validateLineage(changed(d=>d.edges[use].resolved.blob=d.nodes[0].blob)),/nonidentical file bytes/);
 assert.throws(()=>validateLineage(changed(d=>d.edges[use].resolved.revision=d.nodes[0].revision)),/Wrong resolved provider pin/);
 assert.throws(()=>validateLineage(changed(d=>d.nodes[0].revision='main')),/Invalid declaration/);
 assert.throws(()=>validateLineage(changed(d=>d.nodes[0].pr.head=d.nodes[2].revision)),/Wrong PR/);
 assert.throws(()=>validateLineage(changed(d=>d.edges.push(d.edges[use]))),/Duplicate relationship/);
 assert.throws(()=>validateLineage(changed(d=>d.nodes.push({...d.nodes[0],id:'duplicate-test'}))),/Duplicate source identity/);
 assert.throws(()=>validateLineage(changed(d=>{const e=d.edges.find(e=>e.kind==='same-name-different-statement');d.edges.push({...e,from:e.to,to:e.from})})),/Duplicate relationship/);
 assert.throws(()=>validateLineage(changed(d=>d.edges[0].kind='formal-equivalence')),/Unsupported relationship/);
 assert.equal(actorRelation(data.nodes.find(n=>n.id==='lot-opt'),data.nodes.find(n=>n.id==='lot-argmax')),'Distinct observed PR author accounts');
 assert.equal(actorRelation(data.nodes.find(n=>n.id==='portfolio-cov'),data.nodes.find(n=>n.id==='risk-helper')),'Same observed PR author account');
});

import {reviewedSnapshot} from '../docs/declarations/lineage-model.mjs';
test('replay evidence is bound to exact reviewed bytes, calls and scoped iff witnesses',async()=>{
 const raw=readFileSync(new URL('../docs/declarations/lineage.json',import.meta.url),'utf8');
 assert.equal((await reviewedSnapshot(raw)).nodes.length,46);
 const pick=evidence=>selectFamilies(data,{evidence});
 assert.equal(pick('compiled')[0].edges.length,12);
 assert.deepEqual(pick('iff').map(f=>f.proof.iff),['iff','feasible']);
 const compiled=pick('compiled');
 assert.equal(compiled[1].edges.length,5);
 assert.deepEqual(compiled[1].imports.map(n=>n.id),['interval']);
 const all=selectFamilies(data);
 assert.equal(new Set(all.flatMap(f=>f.nodes.map(n=>n.id))).size,46);
 assert.equal(all.flatMap(f=>f.nodes).length,46);
 assert.equal(all.flatMap(f=>f.edges).length,38);
 assert.throws(()=>validateLineage(changed(d=>d.audit.sensor.iff='bands')),/sensor equivalence/);
 assert.equal(pick('identical-source')[0].edges.length,1);
 assert.equal(pick('proposed-transfer')[0].edges.length,1);
 assert.equal(pick('independent').length,0);
 assert.equal(selectFamilies(data,{q:'χ < chiCrit N'})[0].id,'convex-phase');
 assert.equal(selectFamilies(data,{q:data.audit.head})[0].id,'report-recovery');
 assert.throws(()=>validateLineage(changed(d=>d.audit.head='a'.repeat(40))),/witness/);
 assert.throws(()=>validateLineage(changed(d=>d.audit.uses[0]=['words','error'])),/Compiled use/);
 assert.throws(()=>validateLineage(changed(d=>d.nodes.find(n=>n.id==='e24').sourceBlock+=' ')),/Source blocks/);
 assert.throws(()=>validateLineage(changed(d=>d.edges[1].adoption=true)),/Unsupported adoption/);
 await assert.rejects(reviewedSnapshot(raw.replace(data.audit.auditBlob,'0'.repeat(40))),/differs/);
 await assert.rejects(reviewedSnapshot(raw.replace(String(data.audit.run),'123456789')),/differs/);
});
