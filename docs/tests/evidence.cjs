const assert=require('node:assert/strict');const {normalize,counts,safeURL}=require('../galaxy.js');const reg={"schemaVersion":1,"observedAt":"2027-01-20T10:00:00Z","libraries":[{"id":"a","name":"Alpha","domain":"Algebra","repo":"https://github.com/test/a","description":"Fixture library A","links":[{"target":"b","kind":"dependency","source":"https://github.com/test/a"}]},{"id":"b","name":"Beta","domain":"Physics","repo":"https://github.com/test/b","description":"Fixture library B","links":[]}]},rec={"schemaVersion":1,"observedAt":"2027-01-20T10:00:00Z","scope":"Test fixture only.","coverage":[{"library":"a","status":"complete"},{"library":"b","status":"partial"}],"records":[{"id":"1","library":"a","actor":"Alice","kind":"merge","status":"confirmed","url":"https://github.com/test/a/pull/1","mergedAt":"2027-01-01"},{"id":"dup","library":"a","actor":"Alice","kind":"merge","status":"confirmed","url":"https://github.com/test/a/pull/1","mergedAt":"2027-01-01"},{"id":"2","library":"b","actor":"alice","kind":"merge","status":"confirmed","url":"https://github.com/test/b/pull/2","mergedAt":"2026-03-01"},{"id":"3","library":"b","actor":"Bob","kind":"merge","status":"pending","url":"https://github.com/test/b/pull/3","mergedAt":"2027-01-03"},{"id":"4","library":"b","actor":"Bob","kind":"reuse","status":"confirmed","url":"https://github.com/test/b/pull/4"}]};const d=normalize(reg,rec);assert.equal(d.records.length,4);assert.equal(counts(d).users[0].merge,2);assert.equal(counts(d,'2027').users[0].merge,1);assert.equal(counts(d,'30').users[0].merge,1);assert.equal(counts(d,'all','reuse').users[0].name,'Bob');assert.equal(safeURL('javascript:alert(1)'),null);assert.equal(normalize(reg,{records:[]}).records.length,0);console.log('7 evidence controls passed');
const {catalog,pageRows,filterCatalog,graphSubset}=require('../galaxy.js');const active={libraries:Array.from({length:50},(_,i)=>({id:'R'+i,repo:'test/repo'+i,name:'Library '+i,domain:'Core',links:[]}))};const reservoir={libraries:[...Array.from({length:500},(_,i)=>({id:'reservoir--'+i,repo:'owner/package'+i,name:'Package '+i,domain:'Lean ecosystem',registrySource:'https://github.com/registry/blob/pin/'+i})),{repo:'TEST/REPO0',name:'Duplicate'}]};let c=catalog(active,reservoir);assert.equal(c.size,550);assert.equal(filterCatalog(c,'','', 'discovered').length,500);assert.equal(filterCatalog(c,'package499').length,1);assert.equal(filterCatalog(c,'package499')[0].source,'https://github.com/registry/blob/pin/499');assert.equal(pageRows(filterCatalog(c),0).rows.length,24);assert.equal(pageRows(filterCatalog(c),999).page,22);assert.equal(pageRows(filterCatalog(c),999).rows.length,22);assert.equal(graphSubset(filterCatalog(c),[],'',50).length,50);let choice=filterCatalog(c,'package499')[0].id;assert(graphSubset(filterCatalog(c),[],choice,50).some(x=>x.id===choice));assert.equal(graphSubset(filterCatalog(c,'','', 'discovered'),[],'',50).length,0);let large=catalog(active,{libraries:Array.from({length:950},(_,i)=>({repo:'owner/big'+i,name:'Big '+i}))});assert.equal(large.size,1000);assert.equal(pageRows(filterCatalog(large),100,25).rows.length,25);assert.equal(pageRows(filterCatalog(large),100,25).pages,40);console.log('550/1000 item search, distinct repositories, provenance, pagination, graph and active scope controls passed');
const {roleOf,sortCatalog,scopedEvidence,baseBucket}=require('../galaxy.js');const rr={libraries:[{id:'prim',repo:'zeta/base',name:'Alpha',domain:'Math',branch:'main'},{id:'fork',repo:'Svyable/fork',name:'Beta',domain:'Math',role:'fork',parentRepo:'zeta/base',branch:'main'}]};const cc=catalog(rr,{libraries:[{repo:'who/discovery'}]});const cv=new Map([['prim',{status:'complete'}],['fork',{status:'partial'}]]),mc=new Map([['prim',{count:4}],['fork',{count:9}]]);assert.equal(sortCatalog(cc,{status:'fork'})[0].id,'fork');assert.equal(sortCatalog(cc,{owner:'svyable'})[0].id,'fork');assert.equal(sortCatalog(cc,{coverageFilter:'not-crawled',coverage:cv}).length,1);assert.equal(sortCatalog(cc,{sort:'merges',coverage:cv,mergeCounts:mc})[0].id,'fork');assert.equal(sortCatalog(cc,{sort:'owner'})[0].id,'fork');assert.equal(sortCatalog(cc,{status:'primary'}).length,1);const dd=normalize(rr,{records:[{id:'a',library:'prim',actor:'A',kind:'merge',status:'confirmed',url:'https://github.com/zeta/base/pull/1',baseRef:'main'},{id:'b',library:'fork',actor:'A',kind:'merge',status:'confirmed',url:'https://github.com/Svyable/fork/pull/1',baseRef:'other'},{id:'c',library:'fork',actor:'B',kind:'merge',status:'confirmed',url:'https://github.com/Svyable/fork/pull/2'}]});assert.equal(counts(scopedEvidence(dd,'primary')).users[0].merge,1);const fx=counts(scopedEvidence(dd,'fork')).libraries[0];assert.equal(fx.merge,2);assert.equal(fx.otherBranchCount,1);assert.equal(fx.unknownBaseCount,1);assert.equal(fx.defaultCount,0);assert.equal(counts(scopedEvidence(dd,'primary')).libraries[0].defaultCount,1);console.log('Role/owner/coverage/sort/branch-split controls passed');
const {coverageFunnel,coverageOf}=require('../galaxy.js');
const fixture={libraries:[{id:'a',repo:'x/a',name:'A'},{id:'b',repo:'x/b',name:'B'},{id:'c',repo:'x/c',name:'C'},{id:'d',repo:'x/d',name:'D'}]};
const fc=catalog(fixture,{libraries:[{repo:'y/discovery'},{repo:'X/A'}]});
const fmap=new Map([['a',{status:'complete',lastCompleteAt:'2026-12-29T01:00:00Z'}],['b',{status:'partial',lastCompleteAt:'2026-12-29T01:30:00Z'}],['c',{status:'unavailable'}],['stale',{status:'complete',lastCompleteAt:'2027-01-01'}],['discovery:y/discovery',{status:'complete',lastCompleteAt:'2027-01-01'}]]);
assert.deepEqual(coverageFunnel(fc,fmap),{tracked:4,complete:1,partial:1,unavailable:1,notRecorded:1,discoveryOnly:1,latestCompleteAt:'2026-12-29T01:30:00Z'});
assert.equal(coverageOf(fc.get('d'),fmap),'not-recorded');
assert.equal(sortCatalog(fc,{coverageFilter:'not-recorded',coverage:fmap})[0].id,'d');
assert.equal(sortCatalog(fc,{coverageFilter:'unavailable',coverage:fmap})[0].id,'c');
assert.equal(coverageFunnel(fc,new Map()).notRecorded,4);
const fs=require('node:fs'),path=require('node:path');const read=n=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',n),'utf8'));
const fallbackReg=read('registry.json'),fallbackSummary=read('leaderboard.json'),fallbackDiscovery=read('recon/reservoir-cohort-500.json');
const fallback=coverageFunnel(catalog(fallbackReg,fallbackDiscovery),normalize(fallbackReg,fallbackSummary).coverage);
assert.equal(fallback.tracked,fallback.complete+fallback.partial+fallback.unavailable+fallback.notRecorded);
assert.equal(fallback.tracked,fallbackReg.libraries.length);
assert.equal(fallback.complete,fallbackSummary.coverage.filter(x=>x.status==='complete'&&fallbackReg.libraries.some(l=>l.id===x.library)).length);
console.log('Coverage partition, retained timestamp, missing vs unavailable, discovery and fallback controls passed');

const expandedCatalog=catalog(fallbackReg,fallbackDiscovery);
const originalCatalog=catalog(fallbackReg,{libraries:fallbackDiscovery.libraries.slice(0,500)});
const expandedRows=filterCatalog(expandedCatalog);
// Compute expectations from the distinct source names, independently of the
// catalog join. Moving a source to tracking must never duplicate its listing.
const trackedRepos=new Set(fallbackReg.libraries.map(l=>l.repo.toLowerCase()));
assert.equal(trackedRepos.size,fallbackReg.libraries.length);
const assertDirectory=(directory,...feeds)=>{
  const expected=new Set([...trackedRepos,...feeds.flatMap(f=>f.libraries.map(l=>l.repo.toLowerCase()))]);
  assert.equal(directory.size,expected.size);
  assert.deepEqual(new Set([...directory.values()].map(l=>l.repo.toLowerCase())),expected);
  assert.deepEqual(new Set(filterCatalog(directory,'','','tracked').map(l=>l.repo.toLowerCase())),trackedRepos);
  const discoveryOnly=expected.size-trackedRepos.size;
  assert.equal(filterCatalog(directory,'','','discovered').length,discoveryOnly);
  assert.equal(coverageFunnel(directory,normalize(fallbackReg,fallbackSummary).coverage).discoveryOnly,discoveryOnly);
  const page=pageRows(filterCatalog(directory),999);
  assert.equal(page.pages,Math.ceil(expected.size/24));
  assert.equal(page.rows.length,(expected.size-1)%24+1);
};
assert.equal(fallbackDiscovery.libraries.length,995);
assertDirectory(expandedCatalog,fallbackDiscovery);
assert.deepEqual(filterCatalog(expandedCatalog,'','','tracked').map(x=>x.id),
  filterCatalog(originalCatalog,'','','tracked').map(x=>x.id));
assert.equal(pageRows(expandedRows,0).rows.length,24);
const tail=fallbackDiscovery.libraries.findLast(l=>!trackedRepos.has(l.repo.toLowerCase()));
const tailResult=filterCatalog(expandedCatalog,tail.repo,'','discovered');
assert.equal(tailResult.length,1);
assert.equal(tailResult[0].source,tail.registrySource);
assert.equal(coverageOf(tailResult[0],new Map()),'not-crawled');
assert.equal(graphSubset(expandedRows,[],'',50).length,50);
assert.equal(graphSubset(filterCatalog(expandedCatalog,'','','discovered'),[],'',50).length,0);
// The ingestion/leaderboard input is unchanged: directory expansion cannot
// add a synthetic merge, user, or ranked discovery-only library.
const ranked=normalize(fallbackReg,fallbackSummary);
assert.equal(ranked.libs.size,trackedRepos.size);
assert(!ranked.libs.has(tailResult[0].id));
const priorRank=counts(normalize(fallbackReg,fallbackSummary));
assert.deepEqual(counts(ranked),priorRank);
console.log('Reservoir union, pagination, tracked order, search and graph scope passed',expandedCatalog.size,trackedRepos.size);

const agda=read('recon/agda-cohort.json');
assert.equal(agda.sourceRevision,'eb3694e1ae42525011a706de81b18910b103db37');
assert.equal(agda.libraries.length,22);assert.equal(agda.nonGitHub.length,1);
assert.equal(agda.libraries.flatMap(l=>l.metadata).length,23);
assert.equal(agda.libraries.filter(l=>l.metadata.length===2).length,1);
assert(agda.libraries.every(l=>l.license===null&&l.visibility==='unknown'&&l.githubRepositoryId===null&&l.metadata.every(m=>/^[a-f0-9]{40}$/.test(m.metadataBlob)&&m.source.includes(agda.sourceRevision))));
const combined=catalog(fallbackReg,fallbackDiscovery,agda);
assertDirectory(combined,fallbackDiscovery,agda);
assert.equal(filterCatalog(combined,'','Agda ecosystem','discovered').length,22);
const shared=catalog({libraries:[]},{libraries:[{repo:'AGDA/CUBICAL'}]},agda);
assert.equal(shared.size,22);assert.equal(shared.get('discovery:agda/cubical').discoverySources.length,2);
assert.equal(shared.get('discovery:agda/cubical').discoverySources[1].label,'Agda package-index');
assert.equal(catalog({libraries:[]},agda).get('discovery:agda/cubical').sourceLabel,'Agda package-index');
assert.equal(catalog({libraries:[{repo:'agda/cubical',id:'tracked'}]},agda).size,22);
console.log('Adjacent Agda source provenance and cross-feed dedup passed');

const rocq=read('recon/rocq-cohort.json');assert.equal(rocq.libraries.length,50);assert.equal(rocq.sourceRevision,'39ff49be3a18fbb4e1b482004f793b3d7c026a0d');assert.equal(rocq.selection.versionMetadataVerified,3739);assert.equal(rocq.selection.eligibleSourceSlugs,177);assert.equal(rocq.libraries.flatMap(l=>l.packages).length,64);assert.equal(rocq.libraries.flatMap(l=>l.metadata).length,231);
const rocqAllow=/^(?:MIT|BSD-[23]-Clause|ISC|Apache-2\.0|LGPL-[23](?:\.0|\.1)?-(?:only|or-later)|GPL-[23](?:\.0)?-(?:only|or-later)|MPL-2\.0|CC0-1\.0|CECILL-[BC])$/i;
assert(rocq.libraries.every(l=>l.visibility==='unknown'&&l.githubRepositoryId===null&&l.metadata.every(m=>/^[a-f0-9]{40}$/.test(m.metadataBlob)&&m.path.startsWith('released/packages/')&&m.licenseLabels.length&&m.licenseLabels.every(x=>rocqAllow.test(x)))));
assert(rocq.selection.explicitRestrictedSourceSlugs.includes('absint/compcert'));assert(!rocq.libraries.some(l=>rocq.selection.explicitRestrictedSourceSlugs.includes(l.repo)||rocq.selection.possibleRenamePairExcluded.includes(l.repo)));
const triple=catalog(fallbackReg,fallbackDiscovery,agda,rocq);
assertDirectory(triple,fallbackDiscovery,agda,rocq);
assert.equal(filterCatalog(triple,'','Rocq ecosystem','discovered').length,50);
assert.equal(catalog({libraries:[]},agda,rocq,{...rocq,libraries:[rocq.libraries[0]]}).size,72);
console.log('Rocq exact metadata, 3-feed identity and license boundary passed');

// Execute the standalone version/provenance validator through the existing cheap Node gate.
require("node:test").test("version observatory snapshots and reproducible static page", async () => { await import("../versions/validate.mjs"); });

const {applyIdentityOverlay,numericRepositoryId,repoLink}=require('../galaxy.js');const overlay=read('recon/identity-observations.json');assert.equal(overlay.observations.length,50);assert.equal(new Set(overlay.observations.map(o=>o.githubRepositoryId)).size,50);assert(overlay.observations.every(o=>o.visibility==='public'));assert.equal(overlay.observations.filter(o=>o.archived===true).length,3);assert.equal(overlay.observations.filter(o=>o.requested!==o.canonical.toLowerCase()).length,27);assert(overlay.observations.slice(0,25).every(o=>o.archived===false&&!o.observedBetweenUTC));assert(overlay.observations.slice(25).every(o=>o.githubLicenseMetadata===null&&o.fork===null&&o.githubNodeId===null));
const observed=applyIdentityOverlay(triple,overlay,fallbackDiscovery.extension.trackedIdentities);
assertDirectory(observed,fallbackDiscovery,agda,rocq);
for(const [old,canonical] of [['certichain/ceramist','verse-lab/ceramist'],['clarus/coq-hello-world','coq-io/hello-world'],['clarus/coq-opam-website','coq-io/opam-website']]){const l=observed.get('discovery:'+old);assert.equal(l.repo,old);assert.equal(repoLink(l),canonical);assert.equal(filterCatalog(observed,canonical).length,1);assert.equal(l.identityObservation.indexMetadataSource,l.discoverySources[0].source);}
assert.equal(observed.get('discovery:certichain/ceramist').identityObservation.githubLicenseMetadata.spdx_id,'GPL-3.0');assert.equal(observed.get('discovery:certikos/coqrel').identityObservation.githubLicenseMetadata.spdx_id,'NOASSERTION');assert.equal(observed.get('discovery:bollu/scev-coq').identityObservation.githubLicenseMetadata,null);assert.equal(repoLink(observed.get('discovery:coq-community/graph-theory')),'rocq-community/graph-theory');assert.equal(observed.get('discovery:clarus/io-evaluate').identityObservation.archived,true);assert.deepEqual(observed.get('discovery:certichain/ceramist').identityObservation.observedBetweenUTC,overlay.observedBetweenUTC);assert.deepEqual(observed.get('discovery:clarus/io-evaluate').identityObservation.observedBetweenUTC,overlay.observations[27].observedBetweenUTC);assert.notDeepEqual(observed.get('discovery:clarus/io-evaluate').identityObservation.observedBetweenUTC,overlay.observedBetweenUTC);
const synthetic=catalog({libraries:[{id:'main',repo:'known/main',githubRepositoryId:42}]},{libraries:[{repo:'old/alias',registrySource:'https://example.org/pin'},{repo:'unknown/other'},{repo:'unknown/twin'}]});const e={schemaVersion:1,observations:[{requested:'old/alias',canonical:'known/main',githubRepositoryId:'42',visibility:'public',sourceURL:'https://api.github.com/repos/known/main',indexMetadataSource:'https://example.org/pin'}]};const collapsed=applyIdentityOverlay(synthetic,e);assert.equal(collapsed.size,3);assert.equal(collapsed.get('main').identityAliases[0].repo,'old/alias');assert.equal(collapsed.get('main').repo,'known/main');assert.equal(applyIdentityOverlay(synthetic,{schemaVersion:1,observations:[{...e.observations[0],indexMetadataSource:'https://example.org/stale'}]}).size,4);assert.equal(applyIdentityOverlay(synthetic,{}).size,4);assert.equal(numericRepositoryId({sourceId:'R_kgDON_C_FQ'}),null);assert.equal(numericRepositoryId({sourceId:'MDEwOlJlcG9zaXRvcnk5Mzg1MjQ0Mzc='}),null);assert.equal(numericRepositoryId({githubRepositoryId:'0'}),null);assert.equal(numericRepositoryId({githubRepositoryId:'042'}),null);assert.equal(numericRepositoryId({githubRepositoryId:42}),'42');
console.log('50 identity observations, 27 canonical changes, 3 archived, unknown and stale evidence, stable numeric collision and stable tracked directory passed');

const opaqueCollision=catalog({libraries:[{id:'known',repo:'known/repo',githubRepositoryId:'938524437'}]},{libraries:[{repo:'opaque/new',sourceId:'R_kgDON_C_FQ'}]});assert.equal(applyIdentityOverlay(opaqueCollision,{}).size,2);
const sameOpaque=catalog({libraries:[]},{libraries:[{repo:'opaque/first',sourceId:'same-opaque-node'},{repo:'opaque/second',sourceId:'same-opaque-node'}]});assert.equal(applyIdentityOverlay(sameOpaque,{}).size,1);assert.equal(applyIdentityOverlay(sameOpaque,{}).get('discovery:opaque/first').identityAliases[0].repo,'opaque/second');
console.log('Opaque global IDs never decoded: exact opaque match only, positive canonical explicit numeric ID required');

const contradictoryOpaque=catalog({libraries:[]},{libraries:[{repo:'contradict/first',sourceId:'same-opaque',githubRepositoryId:'123'},{repo:'contradict/second',sourceId:'same-opaque',githubRepositoryId:'456'}]});assert.equal(applyIdentityOverlay(contradictoryOpaque,{}).size,2);

const {historySelection}=require('../galaxy.js');const sampleHistory={schemaVersion:1,historyStamp:'x',observedAt:'2027-01-02T00:00:00Z',entries:{'library:a':{all:{total:4,undated:1,points:[['2026-12',2,1,1,0,1,1],['2027-01',1,0,0,1,1,0]]}}}};
assert.deepEqual(historySelection(sampleHistory,'x',sampleHistory.observedAt,'library:a','all',4),{points:[['2026-12',2,1,1,0,1,1],['2027-01',3,1,1,1,2,1]],total:4,dated:3,undated:1});
assert(historySelection(sampleHistory,'stale',sampleHistory.observedAt,'library:a','all',4).error);assert(historySelection(sampleHistory,'x',sampleHistory.observedAt,'library:a','all',5).error);assert(historySelection(sampleHistory,'x',sampleHistory.observedAt,'library:missing','all',0).error);assert.equal(historySelection({...sampleHistory,entries:{empty:{all:{total:0,undated:0,points:[]}}}},'x',sampleHistory.observedAt,'empty','all',0).dated,0);assert(historySelection({...sampleHistory,entries:{'library:a':{all:{total:1,undated:0,points:[['2027-01',1,1,1,0,1,0]]}}}},'x',sampleHistory.observedAt,'library:a','all',1).error);
console.log('History dated and undated reconciliation, component partition, stale snapshot and empty control passed');

const {resolveHistoryRoute,historyURL}=require('../galaxy.js');const routeReg=catalog({libraries:[{id:'mel',repo:'matheconlib/matheconlib',name:'MEL'},{id:'fork',repo:'Svyable/fork',role:'fork',name:'Fork'}]},{libraries:[{repo:'unknown/discovery'}]});const routeSummary={users:[{actorKey:'id:129682319',actor:'Svyable'},{actorKey:'id:2',actor:'NewName'},{actorKey:'id:3',actor:'NewName'},{actorKey:'login:only-login',actor:'only-login'}]};
assert.equal(resolveHistoryRoute('?author=Svyable',routeReg,routeSummary).id,'id:129682319');assert.equal(resolveHistoryRoute('?author=id%3A2&role=fork&period=90',routeReg,routeSummary).name,'NewName');assert(resolveHistoryRoute('?author=NewName',routeReg,routeSummary).error.includes('Ambiguous'));assert(resolveHistoryRoute('?author=OldName',routeReg,routeSummary).error);assert(resolveHistoryRoute('?author=id%3A2&author=id%3A3',routeReg,routeSummary).error);assert.equal(resolveHistoryRoute('?repo=MATHECONLIB%2FMATHECONLIB',routeReg,routeSummary).id,'mel');assert.equal(resolveHistoryRoute('?library=fork',routeReg,routeSummary).role,'fork');assert(resolveHistoryRoute('?library=fork&role=primary',routeReg,routeSummary).error);assert(resolveHistoryRoute('?repo=unknown/discovery',routeReg,routeSummary).error.includes('Discovery-only'));assert(resolveHistoryRoute('?author=Svyable&period=bad',routeReg,routeSummary).error);assert(resolveHistoryRoute('?author=Svyable&library=mel',routeReg,routeSummary).error);
const deep=historyURL('https://svyable.github.io/LibLib/?foo=keep#explore',resolveHistoryRoute('?author=Svyable',routeReg,routeSummary));assert.equal(deep,'https://svyable.github.io/LibLib/?foo=keep&author=id%3A129682319&role=primary&period=all#leaderboards');assert.equal(historyURL(deep,null),'https://svyable.github.io/LibLib/?foo=keep#leaderboards');
console.log('Stable share routes, unique friendly login, ambiguity/unknown/role/discovery and unrelated query controls passed');

const {monthlyEndpoints,nearestHistoryPoint,registrationPoints}=require('../galaxy.js');const days=[['2026-12-01',1,1,0,0,1,0],['2026-12-15',4,3,1,0,4,0],['2027-01-02',6,3,2,1,5,1]];
assert.deepEqual(monthlyEndpoints(days),[days[1],days[2]]);assert.equal(monthlyEndpoints(days).at(-1)[1],days.at(-1)[1]);assert.equal(nearestHistoryPoint([10,20,50],25),1);assert.equal(nearestHistoryPoint([10,20,50],45),2);
const registration=read('registrations/registrations.json');assert.equal(registrationPoints(registration,{author:'Sven Hardy Benson'}).at(-1)[1],8);assert.equal(registrationPoints(registration,{repo:'google-deepmind/formal-conjectures'}).at(-1)[1],1);assert.equal(registrationPoints(registration,{repo:'Svyable/formal-conjectures'}).at(-1)[1],1);assert.deepEqual(registrationPoints(registration,{repo:'matheconlib/matheconlib'}),[]);assert.deepEqual(registrationPoints(registration,{author:'Svyable'}),[]);
console.log('Daily cumulative month endpoints, nearest exact date and independent bounded Palomar registry units passed');

const {attentionSeries}=require('../galaxy.js');const socialSeed=read('social/observations/2026-12-29.json'),socialSnapshot={schemaVersion:1,days:[socialSeed]};
const mathAttention=attentionSeries(socialSnapshot,{kind:'repo',key:'mathlib',repo:'leanprover-community/mathlib4'});
assert.equal(mathAttention.githubId,'365697493');assert.equal(mathAttention.known,1);assert.deepEqual(mathAttention.points[0].values,{stars:4939,forks:2156});
const svenAttention=attentionSeries(socialSnapshot,{kind:'user',key:'id:129682319'});assert.deepEqual(svenAttention.points[0].values,{followers:6,following:32});
assert(attentionSeries(socialSnapshot,{kind:'user',key:'login:Svyable'}).error);assert(attentionSeries(socialSnapshot,{kind:'repo',key:'mathlib',repo:'Svyable/mathlib4'}).error);
assert(attentionSeries(socialSnapshot,{kind:'repo',key:'teorth--analysis',repo:'teorth/analysis'}).error.includes('Missing is not zero'));
const mathSeedRow=socialSeed.rows.find(r=>r.key==='mathlib');const socialLater={...socialSeed,day:'2026-12-31',rows:[{...mathSeedRow,observedAt:'2026-12-31T00:00:00Z',metrics:{stars:4938,forks:2156}}]};
const declining=attentionSeries({schemaVersion:1,days:[socialSeed,socialLater]},{kind:'repo',key:'mathlib',repo:'leanprover-community/mathlib4'});
assert.deepEqual(declining.points.map(p=>p.values?.stars??null),[4939,null,4938]);assert.equal(declining.known,2);
assert(attentionSeries({schemaVersion:1,days:[socialSeed,socialSeed]},{kind:'repo',key:'mathlib',repo:'leanprover-community/mathlib4'}).error);
assert(attentionSeries({schemaVersion:1,days:[socialSeed,{...socialLater,rows:[{...socialLater.rows[0],githubId:'999'}]}]},{kind:'repo',key:'mathlib',repo:'leanprover-community/mathlib4'}).error);
console.log('Actual attention seed, stable account and repository IDs, one observation, declining series, null gap, duplicate and mismatched identity controls passed');
