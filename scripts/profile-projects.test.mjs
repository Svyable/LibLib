// SPDX-License-Identifier: 0BSD
import test from 'node:test'
import assert from 'node:assert/strict'
import {primaryProjects} from '../docs/profiles/projects.mjs'
import {standings} from '../docs/profiles/metrics.mjs'

const repo='Org/Example'
const snapshot={
  tracking:[[repo,'primary','partial'],['Other/Example','fork','complete'],['Org/Empty','primary','complete']],
  index:[[1,'A',5],[2,'B',8],[3,'C',5]],histories:[[repo,6,2,1],['Org/Empty',0,0,0]],
  breakdown:{projects:[[repo,[[1,3],[3,1]]],['Other/Example',[[2,7]]]]}
}
test('project filter links only exact primary destinations and preserves full standings',()=>{
  const projects=primaryProjects(snapshot)
  assert.equal(projects.size,2)
  assert(!projects.has('example')&&!projects.has('other/example'))
  const project=projects.get('org/example')
  assert.equal(project.repo,repo)
  assert.equal(project.status,'partial')
  assert.deepEqual([...project.counts],[[1,3],[3,1]])
  assert.equal(projects.get('org/empty').counts.size,0)
  const rank=standings(snapshot.index,2)
  assert.deepEqual(snapshot.index.filter(r=>project.counts.has(r[0])).map(r=>rank.place(r[2])),[2,2])
})
test('absent or conflicting project data cannot supply account counts',()=>{
  const counts=changes=>primaryProjects({...snapshot,...changes}).get('org/example')?.counts
  assert.equal(counts({tracking:undefined}),undefined)
  assert.equal(counts({tracking:[...snapshot.tracking,['org/example','fork','complete']]}),undefined)
  assert.equal(counts({breakdown:undefined}),null)
  assert.equal(counts({breakdown:{projects:[]}}),null)
  assert.equal(counts({histories:undefined}).size,2)
  for(const rows of [[[1,1]],[[1,2],[1,3]],[[4,1],[1,2]],[[1,6],[3,1]],[[1,0],[3,1]]])
    assert.equal(counts({breakdown:{projects:[[repo,rows]]}}),null)
  assert.equal(counts({breakdown:{projects:[...snapshot.breakdown.projects,[repo,[[1,3],[3,1]]]]}}),null)
})
