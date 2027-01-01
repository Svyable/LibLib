// SPDX-License-Identifier: 0BSD
import test from 'node:test';
import assert from 'node:assert/strict';
import {galaxy,mergeLabel,filterRows} from '../docs/galaxy/model.mjs';
import {fixture,finance,forkRepo,partial,owned,other} from './galaxy-fixture.mjs';
const from=o=>galaxy(o.directory,o.account,o.registry);
const find=(g,repo)=>g.all.find(r=>r.repo===repo);
test('MathFinLib first accepted landing increases exactly one primary merge, not drafts or forks',()=>{
  const prior=from(fixture()),draft=from(fixture({draft:true})),next=from(fixture({landed:true}));
  assert.deepEqual(prior,draft);
  assert.equal(mergeLabel(find(prior,finance),'primary'),'0');
  assert.equal(find(prior,finance).rank.place,null);
  assert.equal(mergeLabel(find(next,finance),'primary'),'1');
  assert.deepEqual(find(next,finance).rank,{place:2,size:3});
  assert.equal(next.counts.primary,prior.counts.primary+1);
  assert.equal(next.counts.primaryRepos,prior.counts.primaryRepos+1);
  assert.equal(next.counts.fork,prior.counts.fork);
  assert.equal(mergeLabel(find(next,forkRepo),'fork'),'1');
  assert.equal(mergeLabel(find(next,forkRepo),'primary'),'—');
  assert.equal(find(next,forkRepo).rank,null);
});
test('zero only when coverage complete; untracked and partial remain distinct',()=>{
  const g=from(fixture());
  assert.equal(mergeLabel(find(g,partial),'primary'),'Unknown');
  assert.equal(mergeLabel(find(g,other),'primary'),'0');
  assert.equal(find(g,owned).owned.files,5);
  assert.equal(find(g,owned).giga.decls,9);
  assert.equal(mergeLabel(find(g,owned),'primary'),'—');
  assert.equal(g.counts.complete,3);
});
test('filtering preserves entire cohort ranks and can surface unlanded targets',()=>{
  const g=from(fixture({landed:true}));
  assert.deepEqual(filterRows(g.all,'mathfinlib','merged').map(r=>r.repo),[finance]);
  assert.equal(filterRows(g.all,'mathfinlib','merged')[0].rank.place,2);
  assert.ok(!filterRows(g.all,'','targets').some(r=>r.repo===finance));
  assert.equal(filterRows(g.all,'','owned')[0].repo,owned);
});
test('reject source/account races and conflicting counts instead of inventing ranks',()=>{
  const a=fixture();a.account.main=99;assert.throws(()=>from(a),/snapshots disagree/);
  const b=fixture({landed:true});b.directory.breakdown.projects[0][1].pop();assert.throws(()=>from(b),/disagrees/);
  const c=fixture();c.account.merges.push(c.account.merges[0]);assert.throws(()=>from(c),/Invalid accepted/);
  const d=fixture();d.directory.breakdown.projects=[];assert.throws(()=>from(d),/Missing complete cohort/);
});
test('incomplete history with an accepted merge is a lower bound, rank withheld',()=>{
  const o=fixture({landed:true});o.directory.tracking[0][2]='partial';
  const r=find(from(o),finance);assert.equal(mergeLabel(r,'primary'),'≥1');assert.equal(r.rank,null);
});
test('reuse is distinct independently authored sampled consumer receipts, never merge credit',()=>{
  const o=fixture();const c={repository:finance,number:15,url:'https://github.com/'+finance+'/pull/15',actor:{id:'42'},merged:false,state:'open'};
  const rel={provider:{id:'41'},consumer:{id:'42'},clients:[c,c],observedAt:o.directory.at};
  o.account.evidence={reuse:[rel]};
  const g=from(o);assert.equal(find(g,finance).reuse.length,1);assert.equal(g.counts.primary,0);
  assert.equal(filterRows(g.all,'','reuse').length,1);
});
