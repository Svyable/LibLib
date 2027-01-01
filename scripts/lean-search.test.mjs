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
const modules=read('search/catalog').modules, declarationBundle=read('search/declarations'),
  decls=declarationBundle.projects;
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

test('expanded declaration cohort preserves existing receipts and binds every new source pin',()=>{
  assert.deepEqual(declarationBundle.coverage,{providerProjects:31,providerRows:4367585,
    indexedProjects:31,indexedInputRows:4367585});
  assert.deepEqual(decls.slice(0,10).map(p=>[p.id,p.count,p.sha256]),[
    ['mathlib',238351,'25ae23c1c9f5df7b6751765e405ea58bf8d0c48e8eb18a898de343f904e1a420'],
    ['physlib',28118,'75d80aa13c40a1b155a82b47c249e07a25a797ed6e5aea94862c948e84405237'],
    ['mel',4379,'af701218f7def71b1ad90762a7a0cd90942237aa83c7f8432da2590792f626c1'],
    ['fc',14462,'e975818203e3c816c3b5276740888cccde417130cc5b2ba3998cf87d86a28332'],
    ['equational',14473,'80a7ce4b7bfe55cdcab27b3b40497fc392065182b7279f8c751705f148b77680'],
    ['tensorlean',11917,'910ca432bdd77ea3428ae502e7a3c40c2637056ee2370eccf12c29652cec497a'],
    ['pnt',8934,'f99cb74af155b38e84ba7f524c87e83745a9f06ebdb23760426e5610186cefb5'],
    ['tau',29608,'fc94e3318477e01dd7eb65ada6b1aa2b05dc01626d5aca1861b9ac34023e3901'],
    ['qeclean',2903,'b293cc05a5b1adb3f32cc9c969c2e863e83fa92e57d01b1548d88500c9f6f778'],
    ['quantuminfo',2314,'3e978c30bc6536a601cab74de9b5e90137ea5cc53b80c681b7a75784566421a3']
  ]);
  const expected=[
    ['google-deepmind/formal-conjectures','599cfdfc8758de33186b134b3da34563305b7e9c',14462],
    ['teorth/equational_theories','3cd33898195c4ac283b3e6fa98619110da1d7f72',14473],
    ['TensorLean/TensorLean','2f70cfcd6bdf9ef804e23318dd339e2d5136addd',11917],
    ['AlexKontorovich/PrimeNumberTheoremAnd','471f10c8164d59ed782680c5cd5d884e632e43c9',8934],
    ['TauCetiProject/TauCetiRoadmap','f5d7192e22afd03119a99cb3df07bdd00febb89b',29608],
    ['QECLean/QECLean','47876ae4e0e204e850ae30993d12a3c22c6e4511',2903],
    ['Timeroot/Lean-QuantumInfo','56e83a9288a3c616285038748e273b3c0e1a36bf',2314]
  ];
  assert.deepEqual(decls.slice(3,10).map(p=>[p.repo,p.head,p.inputCount]),expected);
  assert.deepEqual(decls.slice(10,30).map(p=>[p.repo,p.head,p.inputCount]),[
    ['opencompl/lean-mlir','b8c4a771319a044854a4bbb49b8821381ef86ff8',50529],
    ['ethereum/EthLib','7e7d0b9cbde480c8803e66105ac00db44158208f',42777],
    ['chainreactors/vulnology','5aaa33bf76b3eaeca3f837f0a5a1cbb79ea7f5ee',35832],
    ['kim-em/exotic-s4','b25fcaac56529a4e400c359288e4dd34d2f8a077',33667],
    ['Verified-zkEVM/VCVio','258e173ccae3e1bca659f69e4bd9a4b5cd7787f0',28574],
    ['leanprover-community/riemann-hypothesis','a00e38b8deff48295e52b93edf48168fa7529ce9',24505],
    ['Verified-zkEVM/ArkLib','30b8a9bbe53b192bede1b8e1a2940512073ffa4b',23717],
    ['lean-dojo/TorchLean','9231d5792134706d66f8837a0330413ef36b4d4f',22239],
    ['leanprover/con-leche','e43b32ccf03c6528d4cb4802bbd9f340377692e4',16938],
    ['ricfulop/fuzzy-null-cone-gravity','1dcaa9a66d27dddeccf051bb9dc58b0efc1e0bbb',16120],
    ['Verilean/sparkle','d572f1c82f7793d07c037e976622464e40782517',13564],
    ['Verified-zkEVM/clean','f8b5502aa4d96a9c06a0e8ae1261e869ecc3fb6f',7467],
    ['cedar-policy/cedar-spec','7e39b9363271d6adc71780a793a41dc762c9cd3f',4522],
    ['ImperialCollegeLondon/FLT','9b206551518fab091d7c5170fece4e0f414646cc',3029],
    ['fpvandoorn/carleson','cda88b755539ed32a86b5af7de69cd04f80750e0',2816],
    ['mo271/FormalBook','7df264a4d5e57f9036acdf85f7a2702b3ad82a06',2520],
    ['mit-zardini-lab/leanncd','6aa907970b5a133527ce37142153bd8286736c94',2441],
    ['leanprover-community/batteries','647da92a5d4481809bf0f1d3fbe6165a219efbe2',2319],
    ['teorth/pfr','33488bffbe72da5f8939701e89d1ccc0d6954ce6',1009],
    ['YaelDillies/cam-combi','844be46b115ffc0b8a72bec5e0423cf5397ee67a',107]
  ]);
  for(const p of decls.slice(3,30)){
    const payload=load(p);
    assert.equal(payload.rows.length,p.count);
    const multiplicity=new Map();
    for(const row of payload.rows)multiplicity.set(row[0],(multiplicity.get(row[0])||0)+1);
    const row=payload.rows.find(r=>r[1]==='theorem'&&multiplicity.get(r[0])===1)||
      payload.rows.find(r=>multiplicity.get(r[0])===1);
    assert.ok(row,p.repo);
    const found=search([[p,payload]],'declarations',row[0],row[1],0,20).rows[0];
    assert.deepEqual([found.title,found.head,found.path,found.line],
      [row[0],p.head,payload.paths[row[2]],row[3]]);
    assert.ok(sourceUrl(found.repo,found.head,found.path,found.line).includes('/blob/'+p.head+'/'));
  }
});

test('complete law is one project rather than 148 projects',()=>{
  const law=decls.find(p=>p.id==='law');
  assert.equal(decls.length,31);assert.equal(law.partitions.length,148);
  assert.equal(law.partitions.reduce((n,p)=>n+p.count,0),3677434);
  assert.equal(declarationBundle.count,4367585);
});
