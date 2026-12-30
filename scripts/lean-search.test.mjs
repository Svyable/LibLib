// SPDX-License-Identifier: 0BSD
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {major,score,orderRepos,fold} from '../docs/search/order.mjs';
import {directory,selectProjects,sourceProbe,sourceUrl} from '../docs/search/catalog.mjs';
import {signals,consumers} from '../docs/search/quick.mjs';
import {search} from '../docs/search/search.mjs';
import {pickerTargets} from './lean-search-breadth.mjs';
const read=name=>JSON.parse(readFileSync('docs/'+name+'.json'));
const index=read('search/projects');
const registry=read('registry');
const projects=directory(index,registry);
const modules=read('search/catalog').modules, decls=read('search/declarations').projects;
const load=p=>JSON.parse(gunzipSync(readFileSync('docs/search/'+p.file)));
const first=opts=>selectProjects(projects,opts)[0].repo;
test('bounded signals, missing observations and single-topic concentration',()=>{
  assert.equal(score(4095,[4095],0),13);
  assert.equal(score(18_000_000,[18_000_000]),13);
  assert.equal(score(1,[1]),1+1/16);
  assert.equal(score(null,[],105),-1);
  assert.equal(score(4095,Array(12).fill(16),31),34);
  assert.equal(score(1e7,Array(50).fill(1000),500),34);
  assert.ok(score(1024,[512,512],3)>score(18_000_000,[18_000_000]));
  assert.equal(projects.find(p=>p.repo==='math-yiluo/Langlands-lib').rank,13);
});
test('default order, exact matches and aliases agree across selectors',()=>{
  assert.equal(first({}),major[0][0]);
  assert.deepEqual(new Set(selectProjects(projects).slice(0,7).map(p=>p.repo)),new Set(major.map(p=>p[0])));
  for(const [q,i] of [['MEL',2],['mathlib',0],['Tau Ceti',3],['TauCeti',3],['Physlib',1],['Formal Conjectures',4]]){
    assert.equal(first({q}),major[i][0]);
    assert.equal(orderRepos(major.map(p=>p[0]),q)[0],major[i][0]);
  }
  for(const sort of ['','balanced'])assert.equal(first({q:'analysis',sort}),'teorth/analysis');
  assert.equal(first({q:'Langlands-lib'}),'math-yiluo/Langlands-lib');
  assert.equal(fold('Erdős_460'),'erdos 460');
});
test('catalog membership, raw size and saved filters are independent of ranking',()=>{
  assert.equal(index.length,7440);
  const keys=registry.libraries.map(l=>l.repo.toLowerCase());
  const union=new Set([...index.map(r=>r[0].toLowerCase()),...keys]);
  assert.equal(new Set(keys).size,keys.length);
  assert.equal(projects.length,union.size);
  assert.deepEqual(new Set(projects.map(p=>p.id)),union);
  const tracked=selectProjects(projects,{only:'tracked'});
  assert.equal(tracked.length,keys.length);
  assert.deepEqual(new Set(tracked.map(p=>p.id)),new Set(keys));
  assert.deepEqual(modules.filter(m=>!tracked.some(p=>p.repo===m.repo)),[]);
  for(const p of tracked.filter(p=>p.tracked.identitySource)){
    assert.match(p.tracked.head,/^[a-f0-9]{40}$/);
    assert.equal(p.tracked.source,'https://github.com/'+p.repo+'/tree/'+p.tracked.head);
    assert.equal(p.tracked.identitySource,'https://api.github.com/repos/'+p.repo);
    assert.equal(p.tracked.visibility,'public');
    assert.equal(p.tracked.role,p.tracked.fork?'fork':'primary');
  }
  assert.equal(selectProjects(projects,{only:'palomar'}).length,3355);
  assert.equal(selectProjects(projects,{sort:'files'})[0].files,991884);
  assert.equal(selectProjects(projects,{sort:'reuse'})[0].usage,99);
  assert.equal(first({only:'saved',saved:new Set(['svyable/500'])}),'Svyable/500');
  assert.equal(selectProjects(projects,{only:'saved'}).length,0);
  assert.throws(()=>directory([...index,index[0]],read('registry')),/Repeated/);
});
test('overlapping lock and registry projects appear once with the tracked spelling',()=>{
  const feed=(...repos)=>({libraries:repos.map(repo=>({repo}))});
  assert.deepEqual(pickerTargets(feed('Alice/P','Bob/Q'),feed('alice/p','Alice/R')),['Alice/P','Bob/Q','Alice/R']);
  const targets=pickerTargets(registry,read('locks/discovery'));
  assert.deepEqual(read('search/breadth').libraries.map(r=>r.repo),targets);
});
test('picker coverage matches the GigaLean inventory independently of registry revisions',()=>{
  const breadth=read('search/breadth');
  assert.equal(breadth.source.revision,read('search/catalog').source.revision);
  const inventory=new Map(index.map(row=>[row[0].toLowerCase(),row]));
  const expectedSignals={};
  for(const {repo,status,head,files,domains} of breadth.libraries){
    const key=repo.toLowerCase(),row=inventory.get(key);
    if(status==='missing')assert.equal(row,undefined,repo);
    else{
      assert.deepEqual([repo,head,files,domains,status==='truncated'],row?.slice(0,5),repo);
      expectedSignals[key]=[files,Object.values(domains),consumers[key]||0];
    }
  }
  assert.deepEqual(signals,expectedSignals,'Regenerate search/quick.mjs when the tracked registry changes');
});
test('all registered file observations resolve under the correct revision',()=>{
  const groups=['intakeProbe','contributorProbe','gigaIntakeProbe','growthProbe'];
  const samples=selectProjects(projects,{only:'sampled'});
  const expected=registry.libraries.filter(lib=>groups.some(key=>lib[key]?.leanPath));
  assert.deepEqual(new Set(samples.map(p=>p.tracked.repo)),new Set(expected.map(r=>r.repo)));
  for(const p of samples){
    const lib=p.tracked;
    const probe=lib[groups.find(key=>lib[key])];
    assert.equal(p.sample,probe);
    assert.ok(p.text.includes(fold(probe.leanPath)));
    assert.equal(sourceUrl(lib.repo,lib.head,p.sample.leanPath),
      'https://github.com/'+lib.repo+'/blob/'+lib.head+'/'+probe.leanPath.split('/').map(encodeURIComponent).join('/'));
  }
  assert.equal(first({only:'sampled',q:'Metatheory/Lambda/Confluence.lean'}),'Arthur742Ramos/Metatheory');
  const lib=expected[0], probe=sourceProbe(lib);
  assert.equal(sourceProbe({...lib,head:'main'}),null);
  for(const patch of [{leanPath:'../old.lean'},{leanPath:'X/lakefile.lean'},{leanPath:'A\\B.lean'},
    {leanPath:'A//B.lean'},{leanPath:'bad.txt'},{blob:'missing'}])
    assert.equal(sourceProbe({...lib,intakeProbe:{...probe,...patch}}),null);
  assert.equal(sourceProbe({...lib,gigaIntakeProbe:probe}),null);
});
test('links respect source host, pin and path boundaries',()=>{
  assert.equal(sourceUrl('gitlab.com:org/project','a'.repeat(40)),'https://gitlab.com/org/project/-/tree/'+'a'.repeat(40));
  assert.equal(sourceUrl('a/b','c'.repeat(64)),'https://github.com/a/b');
  assert.throws(()=>sourceUrl('a/..'));
  assert.throws(()=>sourceUrl('a/b','f'.repeat(40),'../x.lean'));
  assert.ok(sourceUrl('a/b','f'.repeat(40),'A/β #.lean',4).endsWith('A/%CE%B2%20%23.lean#L4'));
});
test('all four featured module examples resolve under their project pins',()=>{
  assert.equal(modules.reduce((n,p)=>n+p.count,0),265649);
  const examples=['HahnBanach','EulerLagrange','WinnersCurse','LatticeTopology'];
  for(const [i,q] of examples.entries()){
    const p=modules[i], data=[[p,{rows:load(p)}]];
    const s=search(data,'modules',q,'',0,20);
    assert.deepEqual(s.count,[2,3,1,4][i]);
    assert.equal(s.rows[0].head,p.head);
    assert.equal(search(data,'modules',s.rows[0].path,'',0,1).rows[0].title,s.rows[0].title);
  }
});
test('declarations use their own pin, exact names first, kind and paging work',()=>{
  const cases=[['map_add',506],['euler_lagrange_varGradient',69],['mul_sup_inf_eq',86]];
  for (const [i,[q,line]] of cases.entries()){
    const p=decls[i],data=[[p,load(p)]];
    assert.notEqual(p.head,modules[i].head);
    const {rows,types}=search(data,'declarations',q,'',0,20);
    assert.equal(rows[0].line,line);
    assert.equal(rows[0].head,p.head);
    assert.ok(types.includes('theorem'));
    assert.equal(search(data,'declarations',q,'no-such-kind',0,1).count,0);
    if(!i){
      assert.equal(rows[0].title,'map_add');
      assert.deepEqual(search(data,'declarations',q,'',1,10).rows,rows.slice(10,20));
    }
  }
});
