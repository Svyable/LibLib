// SPDX-License-Identifier: 0BSD
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolveFormalPaper,resolveSyntheticDojo,normalizeDojoTactic,pinKey} from './provider-lineage.mjs';
const data=JSON.parse(readFileSync(new URL('./provider-lineage-pilot.json',import.meta.url)));
const clone=x=>JSON.parse(JSON.stringify(x));
const p=data.paper;
// Synthetic unit fixture, not a substitute for the recorded real pin readback.
const docs=new Map();
const put=(pin,content)=>docs.set(pinKey(pin),{sha:pin.blob,content});
put(p.manifest,['id: "'+p.sourceURL+'"',...p.authors.map(a=>'- "'+a+'"'),'- "'+p.formalizer+'"','license: "'+p.sourceLicense+'"','license: "'+p.formalizationLicense+'"','author_endorsement: "not-contacted"','status: "agent-reviewed"','sorry_count: 0',...p.report.axioms.map(a=>'- "'+a+'"')].join('\n'));
put(p.notes,p.sourceURL);
put(p.lock,JSON.stringify({packages:[{name:'PaperLib',url:'https://github.com/'+p.premise.repo+'.git',rev:p.premise.revision}]}));
put(p.toolchain,p.version+'\n');
function syntheticDecl(d,invoke){
 const rows=Array(d.end+30).fill('');
 rows[d.line-1]='theorem '+d.name.split('.').at(-1)+' (a : Nat) : a = a';
 rows[d.end-1]=':= by';
 if(invoke)rows[invoke.line-1]='    '+invoke.text+' (by omega)';
 return rows.join('\n');
}
put(p.declaration,syntheticDecl(p.declaration,p.invocation));
put(p.premise,syntheticDecl(p.premise));
const read=x=>docs.get(pinKey(x));
test('project one pinned source occurrence, no proof/adoption promotion',()=>{
 const v=resolveFormalPaper(data,read);
 assert.equal(v.nodes.length,2);
 assert.equal(v.edge.relation,'source-use');
 assert.equal(v.edge.independentAdoption,false);
 assert.equal(v.kernelReplay,'not-observed');
 assert.equal(v.proofStatus,'publisher-reported');
});
test('paper ID/version not title, actor and proof statuses fail closed',()=>{
 for(const mutate of [
  x=>{x.paper.id='arXiv:2407.14091v2';x.paper.sourceURL='https://arxiv.org/abs/2407.14091v2'},
  x=>{x.paper.authors=['Unrelated Person','Yi Zhang']},
  x=>{x.paper.invocation.independentAdoption=true},
  x=>{x.paper.report.independentReplay='fresh'},
  x=>{x.paper.report.scope='declaration'},
  x=>{x.paper.report.axioms.push('privateAssumption')},
  x=>{x.paper.version='leanprover/lean4:v4.37.1'}
 ]){const x=clone(data);mutate(x);assert.throws(()=>resolveFormalPaper(x,read))}
});
test('same source changed lock or missing source blocks evidence',()=>{
 const changed={...read(p.lock),content:JSON.stringify({packages:[{name:'PaperLib',url:'https://github.com/'+p.premise.repo,rev:'0'.repeat(40)}]})};
 assert.throws(()=>resolveFormalPaper(data,x=>pinKey(x)===pinKey(p.lock)?changed:read(x)),/Donor lock/);
 assert.throws(()=>resolveFormalPaper(data,x=>pinKey(x)===pinKey(p.lock)?{...changed,sha:'1'.repeat(40)}:read(x)),/changed blob/);
 assert.throws(()=>resolveFormalPaper(data,x=>pinKey(x)===pinKey(p.premise)?null:read(x)),/Missing source/);
});
test('synthetic annotated occurrence is not a closed-term dependency',()=>{
 const v=resolveSyntheticDojo(data);
 assert.equal(v.observedRows,0);
 assert.equal(v.occurrences[0].kind,'elaborator-occurrence');
 assert.equal(v.occurrences[0].closure,'not-established');
 assert.equal(v.occurrences[0].sourcePin,'unresolved');
 const x=clone(data);x.dojo.dataset.observedRows=1;
 assert.throws(()=>resolveSyntheticDojo(x));
 assert.throws(()=>normalizeDojoTactic(['rw [<a>foo</a>]',[]]));
 assert.throws(()=>normalizeDojoTactic(['rw [<a>foo</a>]',[{full_name:'foo',def_path:'../bad.lean',def_pos:[1,0],def_end_pos:[1,4]}]]));
 assert.throws(()=>normalizeDojoTactic({kernelDependencies:['foo']}));
});
