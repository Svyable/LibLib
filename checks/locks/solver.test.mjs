// SPDX-License-Identifier: 0BSD
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {keyOf,pins,graph,bounds,differences,twoChoices} from '../../docs/locks/solver.mjs';

const rows = ['tracked','discovery'].flatMap(name =>
  JSON.parse(fs.readFileSync('docs/locks/' + name + '.json')).libraries);
const ids = rows.map((_,i) => i);
const all = graph(rows);
const direct = graph(rows,true);

test('source aliases, subdirectories, internal contradictions and invalid inputs', () => {
  const p = {type:'git',url:'https://github.com/A/B.git/',rev:'0'.repeat(40),inherited:false};
  assert.equal(keyOf(p),'a/b');
  assert.equal(keyOf({...p,subDir:'Src'}),'a/b#Src');
  assert.notEqual(keyOf({...p,subDir:'Src'}),keyOf({...p,subDir:'src'}));
  assert.equal(pins({packages:[p,{...p,url:'https://github.com/a/b'}]}).size,1);
  assert.throws(() => pins({packages:[p,{...p,rev:'1'.repeat(40)}]}));
  for (const edit of [{type:'path'},{rev:'main'},{url:'https://example.org/a/b'},{inherited:null}])
    assert.throws(() => keyOf({...p,...edit}));
});

function verify(adj, ids, flag, result) {
  const {blocks,witness,exact} = result;
  const same = (group,b) => group.every(i => group.every(j => i === j || adj[i].has(j) === b));
  assert.equal(new Set(witness).size,witness.length);
  assert.ok(witness.every(i => ids.includes(i)) && same(witness,flag));
  assert.deepEqual(blocks.flat().sort((a,b) => a-b),ids);
  for (const g of blocks) assert.ok(same(g,!flag));
  if (exact) assert.equal(witness.length,blocks.length);
}

test('all 1,100 simple labelled graphs on zero through five vertices, both polarities', () => {
  let total = 0;
  for (let n = 0; n <= 5; n++) {
    const vertices = ids.slice(0,n);
    for (let mask = 0; mask < 2 ** (n*(n-1)/2); mask++) {
      const adj = vertices.map(() => new Set());
      let k = 0;
      for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) {
        if (mask & (1 << k)) { adj[i].add(j); adj[j].add(i); }
        k++;
      }
      for (const flag of [false,true]) {
        const r = bounds(adj,vertices,flag);
        verify(adj,vertices,flag,r);
        let opt = 0;
        for (let m = 0; m < (1 << n); m++) {
          const s = vertices.filter(i => m & (1 << i));
          if (s.every(i => s.every(j => i === j || adj[i].has(j) === flag))) opt = Math.max(opt,s.length);
        }
        assert.ok(r.witness.length <= opt && opt <= r.blocks.length);
        if (r.exact) assert.equal(r.witness.length,opt);
      }
      total++;
    }
  }
  assert.equal(total,1100);
});

test('five-cycle refuses to advertise a tight certificate', () => {
  const c5 = ids.slice(0,5).map(i => new Set([(i+1)%5,(i+4)%5]));
  for (const b of [false,true]) assert.equal(bounds(c5,ids.slice(0,5),b).exact,false);
});

test('observed all-Git manifests, hidden conflicts and complete anchored bounds', () => {
  assert.equal(rows.length,102);
  assert.equal(rows.flatMap(r => r.packages).length,957);
  assert.equal(rows.flatMap(r => r.packages).filter(p => p.inherited).length,779);
  assert.equal(all.edges.length,4710);
  assert.equal(direct.edges.length,3240);
  assert.ok(direct.edges.every(([i,j]) => all.adj[i].has(j)));
  for (const [g,alpha,chi] of [[all,22,34],[direct,27,29]]) {
    for (const [b,n] of [[false,alpha],[true,chi]]) {
      const result = bounds(g.adj,ids,b);
      verify(g.adj,ids,b,result);
      assert.ok(result.exact);
      assert.equal(result.witness.length,n);
    }
    for (const i of ids) {
      const possible = ids.filter(j => !g.adj[i].has(j));
      const r = bounds(g.adj,possible,false);
      verify(g.adj,possible,false,r);
      assert.ok(r.exact && r.witness.includes(i));
    }
  }
  const [x,y] = ['vlad902/dart-lean','kim-em/exotic-s4'].map(repo => all.table[all.vertices.indexOf(repo)]);
  assert.equal(x.get('leanprover-community/mathlib4'),y.get('leanprover-community/mathlib4'));
  assert.deepEqual(differences(x,y).map(d => d.key),['taucetiproject/tauceti']);
});

test('only two maximum sets on all pins, no such shortcut on direct pins', () => {
  const {fixed,alternatives} = twoChoices(all.adj,22);
  assert.deepEqual(fixed,[2,6,8,10,19,23,29,36,41,45,54,56,58,65,72,75,79,86,97,98,101]);
  assert.deepEqual(alternatives.map(i => all.vertices[i]),['FormalChem/FormalChem','Svyable/FormalChem']);
  assert.deepEqual(differences(...alternatives.map(i => all.table[i])).map(c => c.key),['formalchem/chemlib']);
  assert.equal(twoChoices(direct.adj,27),null);
  const group = bounds(direct.adj,ids,false).witness;
  const disjoint = group.flatMap(i => group.filter(j => i<j &&
    !Array.from(direct.table[i].keys()).some(k => direct.table[j].has(k))));
  assert.equal(disjoint.length,213);
});
