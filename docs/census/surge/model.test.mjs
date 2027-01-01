// SPDX-License-Identifier: 0BSD
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {summarize,selectRows} from './model.mjs';
const data=JSON.parse(readFileSync(new URL('./cohort.json',import.meta.url),'utf8'));
test('exact selected path accounting and coverage; no credit mutation',()=>{
 const r=summarize(data);
 assert.equal(r.total,3537602);assert.equal(r.denominator,11999669);assert.equal(r.total+r.other,r.denominator);
 assert.equal((100*r.total/r.denominator).toFixed(4),'29.4808');
 assert.equal(r.tracked,2);assert.equal(r.surveyed,5);assert.ok(data.records.every(r=>r.uniqueBlobs===null&&r.verifiedDeclarations===null&&r.independentAdoptions===null&&r.dynamicDiscovery===null));
 assert.equal(data.rankPolicy,'Evidence only; no registry admission, score, author credit, or rank mutation.');
});
test('real byte-level cross-fork sample without whole-cohort extrapolation',()=>{
 const r=summarize(data);assert.equal(r.observedPaths,13);assert.equal(r.observedBlobs,10);assert.equal(r.repeatedPaths,3);assert.equal(r.duplicateGroups.length,3);
 for(const g of r.duplicateGroups)assert.deepEqual(g.rows.map(a=>a.repo),['openai/math','mizar/openai-math']);
});
test('fail closed on bad identities, stale source metadata, group totals and unknown promotions',()=>{
 for(const change of [
  d=>d.records[1].githubId=d.records[0].githubId,
  d=>d.records[1].repo=d.records[0].repo.toUpperCase(),
  d=>d.records[0].reportedPaths++,
  d=>{d.records[0].reportedPaths++;d.records[1].reportedPaths--},
  d=>d.provider.denominator++,
  d=>d.records[0].metadata.githubId='wrong',
  d=>d.records[0].metadata.head=null,
  d=>d.records[0].uniqueBlobs=0,
  d=>d.records[0].verifiedDeclarations=4,
  d=>d.records[0].independentAdoptions=1,
  d=>d.records[0].dynamicDiscovery=false,
  d=>d.rankPolicy='credit these',
  d=>d.records[4].samples[1].paths.push(d.records[4].samples[1].paths[0])
 ]){const c=JSON.parse(JSON.stringify(data));change(c);assert.throws(()=>summarize(c))}
});
test('filter and rank conservation: selection never changes observation totals',()=>{
 const snapshot=JSON.stringify(data),total=summarize(data);
 assert.equal(selectRows(data,'','tracked').length,2);assert.equal(selectRows(data,'','untracked').length,8);
 assert.equal(selectRows(data,'','surveyed').length,5);assert.equal(selectRows(data,'','sampled').length,3);
 assert.equal(selectRows(data,'','fork')[0].repo,'mizar/openai-math');
 assert.equal(selectRows(data,'1496431352').length,1);assert.equal(selectRows(data,'no-match').length,0);
 assert.equal(JSON.stringify(data),snapshot);assert.deepEqual(summarize(data),total);
});