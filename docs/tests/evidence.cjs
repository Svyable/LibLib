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
assert.equal(expandedCatalog.size,1054);
assert.equal(filterCatalog(expandedCatalog,'','','tracked').length,59);
assert.equal(filterCatalog(expandedCatalog,'','','discovered').length,995);
assert.equal(fallback.discoveryOnly,995);
assert.deepEqual(filterCatalog(expandedCatalog,'','','tracked').map(x=>x.id),
  filterCatalog(originalCatalog,'','','tracked').map(x=>x.id));
assert.equal(pageRows(expandedRows,0).rows.length,24);
assert.equal(pageRows(expandedRows,999).pages,44);
assert.equal(pageRows(expandedRows,999).rows.length,22);
const tail=fallbackDiscovery.libraries.at(-1);
const tailResult=filterCatalog(expandedCatalog,tail.repo,'','discovered');
assert.equal(tailResult.length,1);
assert.equal(tailResult[0].source,tail.registrySource);
assert.equal(coverageOf(tailResult[0],new Map()),'not-crawled');
assert.equal(graphSubset(expandedRows,[],'',50).length,50);
assert.equal(graphSubset(filterCatalog(expandedCatalog,'','','discovered'),[],'',50).length,0);
// The ingestion/leaderboard input is unchanged: directory expansion cannot
// add a synthetic merge, user, or ranked discovery-only library.
const ranked=normalize(fallbackReg,fallbackSummary);
assert.equal(ranked.libs.size,59);
assert(!ranked.libs.has(tailResult[0].id));
const priorRank=counts(normalize(fallbackReg,fallbackSummary));
assert.deepEqual(counts(ranked),priorRank);
console.log('Actual 1,054-entry catalog: 59 tracked, 995 discovery, 44 directory pages, stable tracked order, new source search, bounded graph, unchanged leaderboard input passed.');
