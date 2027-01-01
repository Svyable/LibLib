// SPDX-License-Identifier: 0BSD
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateReconciliation,totals,relation,sourceURL,commitURL,providerURL} from '../docs/profiles/gigalean-reconciliation-model.mjs';
const data=JSON.parse(readFileSync(new URL('../docs/profiles/gigalean-reconciliation.json',import.meta.url),'utf8'));
test('dated GigaLean provider footprint, fork totals and selected source gaps stay distinct',()=>{
 assert.equal(validateReconciliation(data),data);
 assert.deepEqual(totals(data),{listed:9,same:7,different:2,absent:6,forks:1,providerFiles:4929,providerDecls:55595,forkFiles:2230,forkDecls:14602});
 assert.equal(data.subject.id,129682319);assert.equal(data.subject.providerAccountVerified,false);
 assert.equal(data.provider.profile.blob,'750c2b3cf426d5b279bb92d1263a78feaeb1ec05');
 assert.equal(data.provider.catalog.blob,'d0f626e74e11cdfcffc5b467d629a1817a4af80e');
 assert.deepEqual(data.rows.filter(r=>relation(r)==='different').map(r=>r.repo),['Svyable/500','Svyable/erdos-650']);
 assert.deepEqual(data.rows.filter(r=>r.fork).map(r=>[r.repo,r.parent]),[['Svyable/formal-conjectures','google-deepmind/formal-conjectures']]);
 assert.deepEqual(data.rows.filter(r=>relation(r)==='absent').map(r=>r.repo),['Svyable/EnergyLib','Svyable/AgriLib','Svyable/WaveLib','Svyable/TokenLib','Svyable/FraudLib','Svyable/LibLib']);
 const energy=data.rows.find(r=>r.repo==='Svyable/EnergyLib');
 assert.equal(sourceURL(energy,energy.sourceEvidence.path),'https://github.com/Svyable/EnergyLib/blob/9368f70cbc53521126ff3ccbb46d46655c28c121/EnergyLib.lean');
 assert.equal(commitURL(data.rows[1],data.rows[1].provider.head),'https://github.com/Svyable/500/commit/02cfca72677f55d634b693cee69323368350ea52');
 assert.equal(providerURL(data,data.provider.catalog.path),'https://github.com/ricfulop/mit-cba-gigalean/blob/b181666be6d350b71fc66423efa39a388df94cc2/api/repos.json');
});
test('invalid identity, duplicate repository and unbound source schema fail closed',()=>{
 for(const change of [x=>x.subject.providerAccountVerified=true,x=>x.rows[0].ownerId=1,x=>x.rows[0].parent=null,x=>x.rows[1].repositoryId=x.rows[0].repositoryId,x=>x.rows.push({...x.rows[0],repositoryId:900,repo:x.rows[0].repo.toLowerCase()}),x=>x.rows[1].provider.head='main',x=>x.rows[9].sourceEvidence.blob='main',x=>delete x.rows[9].sourceEvidence,x=>x.rows[9].fork=true,x=>x.provider.revision='main',x=>x.rows[0].provider.role='theorem_author']){
  const d=structuredClone(data);change(d);assert.throws(()=>validateReconciliation(d));
 }
 const changed=structuredClone(data);changed.rows[1].head=changed.rows[1].provider.head;assert.equal(totals(changed).same,8);assert.equal(totals(changed).listed,9);assert.equal(totals(changed).providerDecls,55595);
});
