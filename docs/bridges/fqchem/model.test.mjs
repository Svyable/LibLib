// SPDX-License-Identifier: 0BSD
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {validate,parseGraph,parseLiterature,reviewLabel,classifyEdge,nodeURL,atlasURL} from './model.mjs';
const d=JSON.parse(await readFile(new URL('./snapshot.json',import.meta.url)));
const copy=()=>JSON.parse(JSON.stringify(d));
test('exact sample, separate corpus and source links',()=>{
 validate(d);assert.equal(d.nodes.length,10);assert.equal(d.edges.length,10);assert.equal(d.targets.length,2);
 assert.equal(d.corpus.uniqueMappedDeclarations,2199);assert.equal(d.corpus.library.nodes+d.corpus.integration.nodes,2207);
 const n=d.nodes.find(n=>n.id==='library-1311');assert.match(nodeURL(n),/a4e0da36f74e29b52dd3681a57dc1938bb3d0b36\/FQChem\/.*#L77$/);
 assert.equal(atlasURL(n),'https://fqchem.matterlab.ca/#'+n.module+'/'+n.name);
});
test('direct, via, imported prerequisite and paper review never imply adoption',()=>{
 const direct=classifyEdge(d.edges.find(e=>e.from==='library-1184'),d.nodes);
 const via=classifyEdge(d.edges.find(e=>e.kind==='via'),d.nodes);
 const imported=classifyEdge(d.edges.find(e=>e.from==='library-0'),d.nodes);
 assert.equal(direct.label,'Direct constant reference');
 assert.equal(via.label,'Through local definitions/helpers');
 assert.equal(imported.boundary,'External prerequisite');
 assert.ok([direct,via,imported].every(e=>e.independentAdoption===false));
 assert.match(reviewLabel('source-note'),/Citation only/);assert.match(reviewLabel('specialization'),/not independent review/);
});
test('bad source revision/blob, fabricated edge, paper ID and promotion all rejected',()=>{
 for(const mutate of [
  x=>x.provider.sourceRevision='b'.repeat(40),x=>x.provider.files.library.blob='b'.repeat(40),
  x=>x.nodes[0].source.blob='b'.repeat(40),x=>x.nodes[0].source.revision='b'.repeat(40),
  x=>x.nodes[0].rank=1,x=>x.edges[0].kind='module-import',
  x=>x.edges[0].from='unknown',x=>x.edges.push({...x.edges[0]}),
  x=>x.nodes[0].papers=['https://doi.org/absent'],x=>x.targets[0].proofStatus='verified',
  x=>x.targets[0].kind='paper-result',x=>x.provider.paperCoverageJob.status='success'
 ]){const x=copy();mutate(x);assert.throws(()=>validate(x));}
});
test('JSON wrapper parsing is not donor code execution',()=>{
 const n={name:'Test.t',module:'Test',url:'../../Test.lean#L1',private:false,external:false,deps:[]};
 assert.equal(parseGraph('addTheoremGraph('+JSON.stringify([n])+');')[0].name,'Test.t');
 assert.throws(()=>parseGraph('addTheoremGraph('+JSON.stringify([n])+');alert(1)'));
 assert.throws(()=>parseGraph('addTheoremGraph('+JSON.stringify([{...n,deps:[[1,'via']]}])+');'));
 assert.throws(()=>parseGraph('addTheoremGraph('+JSON.stringify([{...n,deps:[[0,'module-import']]}])+');'));
 assert.throws(()=>parseLiterature('const atlasLiterature = {};'));
});
