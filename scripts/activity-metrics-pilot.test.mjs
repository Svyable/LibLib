// SPDX-License-Identifier: 0BSD
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateActivityPilot,metricRollup,summarizePilot} from './activity-metrics-pilot.mjs';
const pilot=JSON.parse(readFileSync(new URL('../docs/recon/activity-metrics-pilot.json',import.meta.url),'utf8'));
const copy=()=>JSON.parse(JSON.stringify(pilot));
test('bounded actual cohort reconciles without combining primary and fork rankings',()=>{
  const s=summarizePilot(pilot);
  assert.equal(s.all.receiptCount,27);assert.equal(s.primary.receiptCount,18);assert.equal(s.fork.receiptCount,9);
  assert.deepEqual(s.all.metrics.prReportedCommits,{observed:27,total:105,complete:true});
  assert.equal(s.primary.metrics.prAdditions.total,5521);
  assert.equal(s.fork.metrics.prAdditions.total,8320);
  assert.equal(s.all.metrics.prDeletions.total,154);
  assert.equal(s.oneCommitHeads,5);assert.equal(s.proofSampleCount,3);
});
const controls=[
  ['duplicate PR',p=>p.rows.push(p.rows[0])],
  ['closed unmerged',p=>p.rows[0].merged=false],
  ['negative metric',p=>p.rows[0].prAdditions=-1],
  ['head observation for wrong artifact',p=>p.headCommitSample.records[0].sha=p.rows[1].head],
  ['stale proof blob',p=>p.proofSamples.records[0].sourceMatches[0].blobs[1].blob=p.rows[1].head],
  ['receipt publication counted twice',p=>p.proofSamples.records.push({...p.proofSamples.records[0],proofPr:p.proofSamples.records[0].receiptPublicationPr})],
  ['unknown classification silently becomes zero',p=>p.proofSamples.records[2].unclassified=0]
];
for(const [name,mutate] of controls)test('refuse '+name,()=>{const p=copy();mutate(p);assert.throws(()=>validateActivityPilot(p));});
test('unknown is not zero',()=>{
  const p=copy();p.rows[0].prAdditions=null;
  const observed=summarizePilot(p).all.metrics.prAdditions;
  assert.equal(observed.observed,26);assert.equal(observed.complete,false);
  assert.equal(metricRollup([{prReportedCommits:null,prAdditions:null,prDeletions:null,prChangedFiles:null}]).metrics.prAdditions.total,null);
  assert.equal(metricRollup([{prReportedCommits:0,prAdditions:0,prDeletions:0,prChangedFiles:0}]).metrics.prAdditions.total,0);
});
