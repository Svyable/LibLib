// SPDX-License-Identifier: 0BSD
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright';
import {runLookupTests} from './lookup.mjs';
import {runImpactTests} from './impact.mjs';
import {runSurgeTests} from './surge-browser.mjs';
import {collectRepo,summarize,snapshotArtifacts} from '../../scripts/ingest.mjs';
const read=n=>JSON.parse(readFileSync(new URL('../'+n,import.meta.url),'utf8'));
const base='http://127.0.0.1:4173';
const browser=await chromium.launch({headless:true});
const count=async(p,id,n)=>{await p.waitForFunction(([id,n])=>document.getElementById(id)?.textContent===String(n),[id,n]);};
try{
 const fallbackReg=read('registry.json'),fallbackSummary=read('leaderboard.json'),fallbackDiscovery=read('recon/reservoir-cohort-500.json'),agda=read('recon/agda-cohort.json'),rocq=read('recon/rocq-cohort.json'),lean=read('recon/lean-source-cohort.json'),continuation=read('recon/lean-source-batch2.json'),registrations=read('registrations/registrations.json');
 const repoKey=s=>s.toLowerCase().replace(/^https:\/\/github\.com\//,'').replace(/\/$/,'');
 const regKeys=new Set(fallbackReg.libraries.map(l=>repoKey(l.repo)));
 const discovery=new Set([...fallbackDiscovery.libraries,...agda.libraries,...rocq.libraries,...lean.libraries,...continuation.libraries,...registrations.entries.map(e=>({repo:e.source.repository}))].map(l=>repoKey(l.repo||l.full_name||l.repository)).filter(k=>!regKeys.has(k)));
 const matches=async n=>p.waitForFunction(n=>document.getElementById('filterStatus').textContent.startsWith(n+' matching'),n);
 const untrackedKind=kind=>continuation.libraries.filter(l=>l.candidateKind===kind&&!regKeys.has(repoKey(l.repo))).length;
 const palSources=new Set(registrations.entries.map(e=>repoKey(e.source.repository)));
 const palTracked=[...palSources].filter(k=>regKeys.has(k)).length;
 const states=new Map(fallbackSummary.coverage.map(c=>[c.library,c.status]));
 const f={complete:0,partial:0,unavailable:0,notRecorded:0};for(const l of fallbackReg.libraries){const st=states.get(l.id);f[["complete","partial","unavailable"].includes(st)?st:"notRecorded"]++;}
 // The explicit asset version is its git blob hash prefix. A stale version
 // would allow browsers to reuse old JavaScript after a Pages deployment.
 const asset=readFileSync(new URL('../galaxy.js',import.meta.url));
 const version=createHash('sha1').update('blob '+asset.length+'\0').update(asset).digest('hex').slice(0,12);
 const adapterBytes=readFileSync(new URL('../discovery-feeds.mjs',import.meta.url));
 const adapterVersion=createHash('sha1').update('blob '+adapterBytes.length+'\0').update(adapterBytes).digest('hex').slice(0,12);
 assert(asset.toString().includes('discovery-feeds.mjs?v='+adapterVersion),'Refresh adapter hash to avoid stale cached source filters');
 const p=await browser.newPage({viewport:{width:1280,height:900}});await p.goto(base+'/');
 assert.equal(await p.locator('script[src^="./galaxy.js"]').getAttribute('src'),'./galaxy.js?v='+version,'Refresh the galaxy.js version in index.html when its content changes');
 await count(p,'coverageTracked',fallbackReg.libraries.length);await count(p,'coverageComplete',f.complete);await count(p,'coveragePartial',f.partial);await count(p,'coverageUnavailable',f.unavailable);await count(p,'coverageNotRecorded',f.notRecorded);await count(p,'coverageDiscovery',discovery.size);
 assert.equal(await p.locator('#crawlCount').textContent(),String(fallbackReg.libraries.length));assert.match(await p.locator('#crawlCount').locator('..').textContent(),/Tracked repositories/);
 await p.locator('#search').fill('agda/cubical');await p.waitForFunction(()=>document.getElementById('cards').textContent.includes('Agda package-index'));
 await p.locator('#cards').getByRole('button',{name:'cubical',exact:true}).click();
 assert.ok(await p.getByRole('link',{name:'Agda package-index source ↗'}).first().count());assert.ok(await p.getByText('Index-reported license (not audited): unknown',{exact:false}).first().count());
 await p.locator('#search').fill('');
 const failure=await browser.newPage();await failure.route('**/agda-cohort.json',r=>r.fulfill({status:503,body:'unavailable'}));await failure.goto(base+'/');await failure.waitForFunction(()=>document.getElementById('dataStatus').textContent.includes('Agda discovery unavailable'));await count(failure,'coverageDiscovery','—');await count(failure,'libCount','—');await count(failure,'coverageTracked',fallbackReg.libraries.length);assert.match(await failure.locator('#lineageStatus').textContent(),/partial discovery feeds/);await failure.close();
 await p.locator('#search').fill('coq-community/graph-theory');await p.waitForFunction(()=>document.getElementById('cards').textContent.includes('Rocq OPAM'));
 await p.locator('#cards').getByRole('button',{name:'graph-theory',exact:true}).click();assert.ok(await p.getByRole('link',{name:'Rocq OPAM source ↗'}).first().count());await p.locator('#search').fill('');
 const rocqFailure=await browser.newPage();await rocqFailure.route('**/rocq-cohort.json',r=>r.fulfill({status:503,body:'unavailable'}));await rocqFailure.goto(base+'/');await rocqFailure.waitForFunction(()=>document.getElementById('dataStatus').textContent.includes('Rocq OPAM discovery unavailable'));await count(rocqFailure,'coverageDiscovery','—');await count(rocqFailure,'libCount','—');await count(rocqFailure,'coverageTracked',fallbackReg.libraries.length);assert.match(await rocqFailure.locator('#lineageStatus').textContent(),/partial discovery feeds/);await rocqFailure.close();
 for(const [old,canonical,name] of [['certichain/ceramist','verse-lab/ceramist','ceramist'],['clarus/coq-hello-world','coq-io/hello-world','coq-hello-world'],['clarus/coq-opam-website','coq-io/opam-website','coq-opam-website']]){
  await p.locator('#search').fill(canonical);await p.waitForFunction(n=>document.getElementById('cards').textContent.includes(n),name);await p.locator('#cards').getByRole('button',{name,exact:true}).click();assert.equal(await p.getByRole('link',{name:'Observed canonical repository ↗'}).first().getAttribute('href'),'https://github.com/'+canonical);assert.ok(await p.getByText('Historical index name: '+old,{exact:true}).first().count());
 }
 await p.locator('#search').fill('rocq-community/graph-theory');await p.locator('#cards').getByRole('button',{name:'graph-theory',exact:true}).click();assert.equal(await p.getByRole('link',{name:'Observed canonical repository ↗'}).first().getAttribute('href'),'https://github.com/rocq-community/graph-theory');
 await p.locator('#search').fill('coq-io/evaluate');await p.locator('#cards').getByRole('button',{name:'io-evaluate',exact:true}).click();assert.ok(await p.getByText(/Observed visibility: public · archived: yes/).first().count());assert.ok(await p.getByText('GitHub-reported license classifier (not audited): unknown',{exact:true}).first().count());assert.ok(await p.getByText(/Observation window \(UTC\): 2026-12-29T03:51:40Z/).first().count());
 await p.locator('#search').fill('certichain/ceramist');await p.locator('#cards').getByRole('button',{name:'ceramist',exact:true}).click();assert.ok(await p.getByText('GitHub-reported license classifier (not audited): GPL-3.0',{exact:true}).first().count());
 await p.locator('#search').fill('');
 const identityFailure=await browser.newPage();await identityFailure.route('**/identity-observations.json',r=>r.fulfill({status:503,body:'unavailable'}));await identityFailure.goto(base+'/');await identityFailure.waitForFunction(()=>document.getElementById('dataStatus').textContent.includes('Identity observations unavailable'));await count(identityFailure,'libCount',fallbackReg.libraries.length+discovery.size);await identityFailure.close();

 // Discovery source filter is independent of tracked history and source receipts.
 await p.selectOption('#sourceFilter','GigaLean');await p.waitForFunction(()=>document.getElementById('filterStatus').textContent.startsWith('571 matching'));
 const sample=lean.libraries.find(l=>!regKeys.has(repoKey(l.repo))&&!l.githubRepositoryId&&l.sources.some(s=>s.source==='gigalean'));
 await p.locator('#search').fill(sample.repo);await p.locator('#cards').getByRole('button',{name:sample.repo.split('/')[1],exact:true}).click();
 assert.ok(await p.getByText(/Live repository identity observation unavailable/).first().count());
 assert.ok(await p.getByRole('link',{name:'GigaLean source ↗'}).first().count());
 await p.locator('#search').fill('fictionet-sdk');await p.locator('#cards').getByRole('button',{name:'fictionet-sdk',exact:true}).click();
 assert.ok(await p.getByRole('link',{name:'GigaLean source ↗'}).first().count());assert.ok(await p.getByRole('link',{name:'Reservoir source ↗'}).first().count());
 assert.ok(await p.getByText(/GitHub ID: 1398378063/).first().count());
 await p.locator('#search').fill('');await p.selectOption('#domain','Lean · Unknown Lean source');await matches(untrackedKind('unknown-lean-source'));
 await p.selectOption('#domain','Lean · Package or dependency candidate');await matches(untrackedKind('package-or-dependency-candidate'));
 await p.selectOption('#domain','');await p.selectOption('#sourceFilter','Direct source');await p.waitForFunction(()=>document.getElementById('filterStatus').textContent.startsWith('1 matching'));
 await p.locator('#cards').getByRole('button',{name:'sets-of-uniqueness',exact:true}).click();
 assert.ok(await p.getByText(/72 Lean files in the non-truncated source tree \(including 32 BorelDet port files\)/).first().count());
 assert.ok(await p.getByText(/GitHub ID: 1515850928/).first().count());
 assert.equal(await p.getByRole('link',{name:'Exact source revision ↗',exact:true}).first().getAttribute('href'),'https://github.com/peterburton1728/sets-of-uniqueness/commit/762cddb5aaeb65099762cb79339ad09fcd1a2565');
 assert.equal(await p.getByRole('link',{name:'Source attribution NOTICE ↗',exact:true}).first().getAttribute('href'),'https://github.com/peterburton1728/sets-of-uniqueness/blob/762cddb5aaeb65099762cb79339ad09fcd1a2565/NOTICE');
 assert.ok(await p.getByText(/build and proof audits not assessed/).first().count());
 await p.locator('#search').fill('');await p.selectOption('#sourceFilter','Mathlib downstream');await p.waitForFunction(()=>document.getElementById('filterStatus').textContent.startsWith('2 matching'));
 await p.selectOption('#sourceFilter','Palomar');await p.waitForFunction(()=>document.getElementById('filterStatus').textContent.startsWith('25 matching'));
 await p.selectOption('#catalogStatus','discovered');await matches(palSources.size-palTracked);
 await p.locator('#search').fill('svyable/erdos-514-ii-palomar');await p.locator('#cards').getByRole('button',{name:'erdos-514-ii-palomar',exact:true}).click();
 assert.ok(await p.getByText(/Only public repository ID observed/).first().count());
 await p.locator('#search').fill('');await p.selectOption('#catalogStatus','tracked');await matches(palTracked);
 await p.locator('#search').fill('svyable/500');await p.locator('#cards').getByRole('button',{name:'Proof Atlas (500)',exact:true}).click();
 assert.ok(await p.getByText(/3 distinct registered result ID\(s\) · 3 exact observed version/).first().count());
 assert.equal(await p.getByRole('link',{name:/Original source .* ↗/}).count(),3);
 assert.ok(await p.getByText(/Observed public GitHub repository ID: 1494411170/).count());
 assert.ok(await p.getByText(/Crawl coverage:/).count());
 await p.locator('#reset').click();await count(p,'coverageTracked',fallbackReg.libraries.length);await count(p,'libCount',regKeys.size+discovery.size);await count(p,'coverageDiscovery',discovery.size);
 for(const [path,label] of [['lean-source-cohort.json','Lean source cohort'],['lean-source-batch2.json','Lean source continuation'],['registrations.json','Palomar']]){
  const failed=await browser.newPage();await failed.route('**/'+path,r=>r.fulfill({status:503,body:'unavailable'}));await failed.goto(base+'/');
  await failed.waitForFunction(label=>document.getElementById('dataStatus').textContent.includes(label+' discovery unavailable'),label);
  await count(failed,'coverageDiscovery','—');await count(failed,'libCount','—');await count(failed,'coverageTracked',fallbackReg.libraries.length);await failed.close();
 }
 const sourceMobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await sourceMobile.goto(base+'/');await count(sourceMobile,'libCount',regKeys.size+discovery.size);
 await sourceMobile.selectOption('#sourceFilter','Palomar');await sourceMobile.selectOption('#catalogView','cards');await sourceMobile.locator('#search').fill('svyable/500');await sourceMobile.locator('#cards').getByRole('button',{name:'Proof Atlas (500)',exact:true}).click();
 assert.ok(await sourceMobile.locator('#catalogDetail').getByText(/3 distinct registered result ID/).count());
 await sourceMobile.locator('#search').fill('');await sourceMobile.selectOption('#sourceFilter','Direct source');await sourceMobile.locator('#cards').getByRole('button',{name:'sets-of-uniqueness',exact:true}).click();assert.ok(await sourceMobile.locator('#catalogDetail').getByRole('link',{name:'Source attribution NOTICE ↗',exact:true}).count());assert.ok(await sourceMobile.locator('#catalogDetail').getByText(/not verified by LibLib/).count());
 assert.ok(await sourceMobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await sourceMobile.close();
 for(const v of [{width:1280,height:900},{width:390,height:844}]){
  const rp=await browser.newPage({viewport:v});await rp.goto(base+'/');
  await rp.getByRole('link',{name:'Registrations',exact:true}).click();await rp.waitForURL(base+'/registrations/');
  await count(rp,'visible','25 of 25 observed source projects');
  assert.match(await rp.locator('#coverage').textContent(),/34unique registered IDs observed.*34exact version records observed.*25original source repositories/s);
  assert.equal(await rp.locator('#coverage .metric').filter({hasText:'currently tracked for PR history'}).locator('strong').textContent(),String(palTracked));
  await rp.locator('#search').fill('svyable/500');
  assert.equal(await rp.getByRole('link',{name:'PR history →',exact:true}).getAttribute('href'),'../?library=proof-atlas#leaderboards');
  await rp.locator('#search').fill('PALOMAR-2026-12-25-000244');await count(rp,'visible','1 of 25 observed source projects');
  assert.equal(await rp.getByRole('link',{name:'PALOMAR-2026-12-25-000244 v1',exact:true}).getAttribute('href'),'https://data.palomar-registry.org/entries/PALOMAR-2026-12-25-000244-v1.json');
  assert.equal(await rp.getByRole('link',{name:'Exact source 51f09fd8',exact:true}).getAttribute('href'),'https://github.com/RBarish-UTokyo/Wang-Rectangle-Simply-Connected-Region-Tiling-Complexity/commit/51f09fd8df783bfd1afd2a43a8fe0cf8db8535eb');
  assert.ok(await rp.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await rp.close();
 }
 console.log('LIBLIB_SOURCE_FEEDS_PASS',regKeys.size+discovery.size,'entries, separate filters and provenance, 34 exact registered results, desktop/mobile entrypoint and failure controls');
 // A compact snapshot generated by the same ingest collector/summarizer, using synthetic API pages.
 const observedAt='2026-12-29T02:00:00Z', priorAt='2026-12-28T01:00:00Z';
 const reg={schemaVersion:1,libraries:['a','b','c','d'].map(x=>({id:x,name:x.toUpperCase(),repo:'test/'+x,branch:'main',domain:'Fixture',links:[]}))};
 const aRaw={number:1,merged_at:'2026-12-28T00:00:00Z',updated_at:'2026-12-28T00:00:00Z',user:{login:'Alice',id:1},base:{ref:'main'}};
 const bRaw={...aRaw,user:{login:'Bob',id:2}};
 const a=await collectRepo({lib:reg.libraries[0],observedAt,readPage:async()=>[aRaw]});
 const prior=await collectRepo({lib:reg.libraries[1],observedAt:priorAt,readPage:async()=>[bRaw]});
 const b=await collectRepo({lib:reg.libraries[1],observedAt,prior:prior.records,previous:prior.coverage,readPage:async()=>{throw Error('fixture API unavailable')}});
 const c=await collectRepo({lib:reg.libraries[2],observedAt,readPage:async()=>{throw Error('fixture API unavailable')}});
 assert.deepEqual([a.coverage.status,b.coverage.status,c.coverage.status],['complete','partial','unavailable']);
 const artifacts=snapshotArtifacts(reg,[...a.records,...b.records],[a.coverage,b.coverage,c.coverage],observedAt),compact=artifacts.summary;
 const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await mobile.route('**/registry.json',r=>r.fulfill({json:reg}));
 await mobile.route('**/leaderboard.json*',r=>r.fulfill({json:compact}));
 await mobile.route('**/reservoir-cohort-500.json',r=>r.fulfill({json:{schemaVersion:1,libraries:[{repo:'some/discovery'}]}}));
 await mobile.route('**/agda-cohort.json',r=>r.fulfill({json:{schemaVersion:1,libraries:[]}}));
 await mobile.route('**/rocq-cohort.json',r=>r.fulfill({json:{schemaVersion:1,libraries:[]}}));
  await mobile.route('**/lean-source-cohort.json',r=>r.fulfill({json:{schemaVersion:1,kind:"lean-source-metadata-pilot",libraries:[]}}));
  await mobile.route('**/lean-source-batch2.json',r=>r.fulfill({json:{schemaVersion:1,kind:"lean-source-metadata-continuation",libraries:[]}}));
  await mobile.route('**/registrations.json',r=>r.fulfill({json:{schemaVersion:1,entries:[]}}));
 await mobile.route(base+'/history.json*',r=>r.fulfill({json:artifacts.history}));await mobile.route('**/receipts.json',r=>r.fulfill({json:artifacts.snapshot}));
 await mobile.goto(base+'/');await count(mobile,'coverageTracked',4);await count(mobile,'coverageComplete',1);await count(mobile,'coveragePartial',1);await count(mobile,'coverageUnavailable',1);await count(mobile,'coverageNotRecorded',1);await count(mobile,'coverageDiscovery',1);
 await count(mobile,'coverageLastComplete',new Date(observedAt).toISOString());
 await mobile.route('**/registrations.json',r=>r.fulfill({json:registrations}));
 await mobile.getByRole('button',{name:'Contribution history for A',exact:true}).click();await mobile.waitForFunction(()=>document.querySelector('#historyContent svg'));assert.match(await mobile.locator('#historyContent').textContent(),/Dated merges.*1.*Leaderboard total/s);await mobile.getByRole('checkbox',{name:/Default branch/}).uncheck();assert.equal(await mobile.locator('#historyContent [data-series="2"]').evaluate(e=>e.style.visibility),'hidden');await mobile.selectOption('#historyPartition','evidence');assert.equal(await mobile.locator('#historyContent path[data-series]').count(),3);assert.ok(await mobile.getByRole('checkbox',{name:/Native merges/}).count());await mobile.keyboard.press('Escape');assert.ok(await mobile.getByRole('button',{name:'Contribution history for A',exact:true}).evaluate(e=>document.activeElement===e));
 await mobile.getByRole('button',{name:'Contribution history for Alice',exact:true}).click();await mobile.waitForFunction(()=>document.querySelector('#historyContent svg'));assert.ok(await mobile.locator('#historyContent').getByText(/Total 1/).count());await mobile.selectOption('#historyPartition','evidence');assert.ok(await mobile.getByRole('checkbox',{name:/Canonical history/}).count());await mobile.getByLabel('Independent published registry author name').selectOption('Sven Hardy Benson');await mobile.waitForFunction(()=>document.querySelector('.history-registry')?.textContent.includes('8 registered result IDs'));assert.match(await mobile.locator('.history-registry').textContent(),/No verified registry-to-GitHub contributor account link/);await mobile.getByRole('button',{name:'Close contribution history'}).click();
 await mobile.selectOption('#period','30');await mobile.waitForFunction(()=>document.querySelector('#userBoard button[aria-label="Contribution history for Alice"]'));await mobile.getByRole('button',{name:'Contribution history for Alice',exact:true}).click();await mobile.waitForFunction(()=>document.querySelector('#historyContent svg'));assert.match(await mobile.locator('#historySubtitle').textContent(),/Last 30 days/);await mobile.getByRole('button',{name:'Close contribution history'}).click();await mobile.selectOption('#period','all');

 await mobile.goto(base+'/?author=Alice&period=30&role=primary&keep=1#leaderboards');await mobile.waitForFunction(()=>document.querySelector('#historyDialog[open] #historyContent svg'));assert.match(mobile.url(),/author=id%3A1/);assert.match(mobile.url(),/keep=1/);assert.equal(await mobile.locator('#historyShare').getAttribute('href'),mobile.url());await mobile.reload();await mobile.waitForFunction(()=>document.querySelector('#historyDialog[open] #historyContent svg'));assert.match(await mobile.locator('#historyTitle').textContent(),/Alice/);await mobile.keyboard.press('Escape');await mobile.waitForFunction(()=>!new URL(location.href).searchParams.has('author'));assert.match(mobile.url(),/keep=1/);
 await mobile.selectOption('#catalogView','directory');await mobile.selectOption('#coverageFilter','not-recorded');await mobile.waitForFunction(()=>document.getElementById('cards').textContent.includes('not-recorded'));assert.match(await mobile.locator('#cards').textContent(),/D.*not-recorded/s);
 assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 // Real checked attention seed, independent of deterministic simulated merge receipts.
 const attentionReg={schemaVersion:1,libraries:[fallbackReg.libraries.find(l=>l.id==='mathlib')]};
 const attentionResult=await collectRepo({lib:attentionReg.libraries[0],observedAt,readPage:async()=>[{...aRaw,user:{login:'Svyable',id:129682319}}]});
 const attentionArtifacts=snapshotArtifacts(attentionReg,attentionResult.records,[attentionResult.coverage],observedAt);
 for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
  const attention=await browser.newPage({viewport});
  await attention.route('**/registry.json',r=>r.fulfill({json:attentionReg}));
  await attention.route('**/leaderboard.json*',r=>r.fulfill({json:attentionArtifacts.summary}));
  await attention.route(base+'/history.json*',r=>r.fulfill({json:attentionArtifacts.history}));
  await attention.route('**/receipts.json',r=>r.fulfill({json:attentionArtifacts.snapshot}));
  for(const path of ['reservoir-cohort-500.json','agda-cohort.json','rocq-cohort.json','lean-source-cohort.json'])await attention.route('**/'+path,r=>r.fulfill({json:{schemaVersion:1,libraries:[],kind:'lean-source-metadata-pilot'}}));
  await attention.route('**/lean-source-batch2.json',r=>r.fulfill({json:{schemaVersion:1,kind:'lean-source-metadata-continuation',libraries:[]}}));
  await attention.route('**/registrations.json',r=>r.fulfill({json:{schemaVersion:1,entries:[]}}));
  // social/signals.json is generated by the offline assembler from the actual checked day.
  await attention.goto(base+'/?repo=leanprover-community%2Fmathlib4#leaderboards');
  await attention.waitForFunction(()=>document.querySelector('#socialHistory [data-attention-point="stars"]'));
  const social=attention.locator('#socialHistory');
  assert.match(await social.textContent(),/24\/59 tracked repos measured.*11\/11 selected accounts measured/s);
  assert.match(await social.textContent(),/Stars: 4,939.*Forks: 2,156/s);
  assert.equal(await social.locator('[data-attention-point]').count(),2);
  assert.equal(await social.locator('[data-attention-series]').count(),0);
  assert.ok(await social.getByRole('slider',{name:'Explore daily attention observations'}).isDisabled());
  const extra=attention.locator('#extendedEvidence'),stars=extra.locator('[data-lane="star-history"]');
  await attention.waitForFunction(()=>document.querySelector('[data-lane="star-history"] [data-extra-point="creations"]'));
  assert.match(await stars.textContent(),/2,465 returned creations in 413 observed daily buckets/);
  assert.equal(await stars.locator('[data-extra-point="creations"]').count(),413);
  await stars.getByLabel('Reported star creation chart measure').selectOption('cumulative');
  assert.equal(await stars.locator('[data-extra-point="cumulative"]').count(),413);
  await attention.waitForFunction(()=>document.querySelector('[data-lane="badges"]')?.textContent.includes('kim-em'));
  assert.match(await extra.locator('[data-lane="badges"]').textContent(),/GitHub contributor association \(observed\)/);
  await attention.waitForFunction(()=>document.querySelector('[data-lane="change-volume"]')?.textContent.includes('No sampled change-detail'));
  assert.match(await extra.locator('[data-lane="change-volume"]').textContent(),/no zero inferred/);
  await attention.keyboard.press('Escape');
  await attention.goto(base+'/?author=id%3A129682319#leaderboards');
  await attention.waitForFunction(()=>document.querySelector('#socialHistory [data-attention-point="followers"]'));
  assert.match(await social.textContent(),/Followers: 6.*Following: 32/s);
  assert.equal(await social.locator('[data-attention-point]').count(),2);
  assert.equal(await social.locator('[data-attention-series]').count(),0);
  await attention.waitForFunction(()=>document.querySelector('[data-lane="badges"]')?.textContent.includes('Project-listed Core contributor'));
  const roles=extra.locator('[data-lane="badges"]');
  assert.match(await roles.textContent(),/GitHub collaborator \(observed\)/);
  assert.match(await roles.textContent(),/Project-listed Core contributor/);
  assert.match(await roles.textContent(),/Submitted nonblocking comment review/);
  assert.match(await roles.textContent(),/No GitHub association reported on this record/);
  await attention.waitForFunction(()=>document.querySelector('[data-lane="badges"]')?.textContent.includes('5 sampled draft clients, 12 explicit invocations'));
  assert.match(await roles.textContent(),/Svyable → bocowgill: 5 sampled draft clients, 12 explicit invocations.*0 landed clients at observation/s);
  assert.equal(await extra.locator('[data-lane="star-history"]').count(),0);
  await attention.waitForFunction(()=>document.querySelector('[data-lane="change-volume"]')?.textContent.includes('PR commit occurrences: 28'));
  const output=extra.locator('[data-lane="change-volume"]');
  assert.match(await output.textContent(),/11 matched of 27 sample receipts/);
  assert.match(await output.textContent(),/PR commit occurrences: 28/);
  assert.match(await output.textContent(),/Definitions: unknown/);
  assert.match(await output.textContent(),/Separate receipt-publication PR/);
  assert.equal(await output.locator('[data-extra-series="prReportedCommits"]').count(),1);
  assert.ok(await attention.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.getElementById('historyDialog').scrollWidth<=document.getElementById('historyDialog').clientWidth+1));
  await attention.close();
 }
 console.log('LIBLIB_ATTENTION_SEED_PASS actual repository and account point, no fabricated path, mobile and desktop');
 console.log('LIBLIB_EXTENDED_EVIDENCE_PASS 413 provider buckets/daily-cumulative switch, scoped public roles, exact PR/audit sample and unknown controls, desktop and mobile');
 // Simulated deployment skew: stale initial leaderboard and new history.
 const updatedRecords=[...a.records,...b.records,{...a.records[0],id:'test/a#99',url:'https://github.com/test/a/pull/99',mergedAt:'2026-12-29T00:30:00Z'}];
 const updated=snapshotArtifacts(reg,updatedRecords,[a.coverage,b.coverage,c.coverage],'2026-12-29T03:00:00Z');
 for(const persistent of [false,true]){
  const skew=await browser.newPage({viewport:{width:390,height:844}});let leaders=0,histories=0,rawFetch=0;
  await skew.route('**/registry.json',r=>r.fulfill({json:reg}));
  await skew.route('**/leaderboard.json*',r=>{leaders++;return r.fulfill({json:new URL(r.request().url()).searchParams.has('refresh')&&!persistent?updated.summary:compact})});
  await skew.route(base+'/history.json*',r=>{histories++;return r.fulfill({json:updated.history})});
  await skew.route('**/receipts.json',r=>{rawFetch++;return r.fulfill({json:artifacts.snapshot})});
  await skew.route('**/reservoir-cohort-500.json',r=>r.fulfill({json:{schemaVersion:1,libraries:[]}}));await skew.route('**/agda-cohort.json',r=>r.fulfill({json:{schemaVersion:1,libraries:[]}}));await skew.route('**/rocq-cohort.json',r=>r.fulfill({json:{schemaVersion:1,libraries:[]}}));
  await skew.route('**/lean-source-cohort.json',r=>r.fulfill({json:{schemaVersion:1,kind:"lean-source-metadata-pilot",libraries:[]}}));
  await skew.route('**/lean-source-batch2.json',r=>r.fulfill({json:{schemaVersion:1,kind:"lean-source-metadata-continuation",libraries:[]}}));
  await skew.route('**/registrations.json',r=>r.fulfill({json:{schemaVersion:1,entries:[]}}));
  await skew.goto(base+'/?author=id%3A1&role=primary&period=all#leaderboards');
  if(persistent){await skew.waitForFunction(()=>document.getElementById('historyContent').textContent.includes('Try again after deployment settles'));assert.equal(await skew.locator('#historyContent svg').count(),0)}
  else{await skew.waitForFunction(()=>document.querySelector('#historyContent svg'));assert.match(await skew.locator('#historyContent').textContent(),/Leaderboard total/);assert.match(await skew.locator('#historyContent').textContent(),/2026-12-29T03:00:00Z/);assert.ok(await skew.getByRole('checkbox',{name:/Total 2/}).count());assert.equal(await skew.locator('#historyResolution').inputValue(),'day');assert.match(await skew.locator('#historyContent path[data-series="1"]').getAttribute('d'),/ H .* V /);let slider=skew.getByRole('slider',{name:'Explore recorded observation dates'});assert.ok(await slider.isEnabled());await slider.press('Home');assert.match(await skew.locator('.history-readout').first().textContent(),/2026-12-28 UTC.*Total 1/s);await slider.press('End');assert.match(await skew.locator('.history-readout').first().textContent(),/2026-12-29 UTC.*Total 2/s);await skew.selectOption('#historyResolution','month');assert.ok(await skew.getByRole('slider',{name:'Explore recorded observation dates'}).isDisabled());await skew.selectOption('#historyResolution','day');assert.ok(await skew.getByRole('slider',{name:'Explore recorded observation dates'}).isEnabled())}
  assert.equal(leaders,2);assert.equal(histories,2);assert.equal(rawFetch,0);assert.match(skew.url(),/author=id%3A1/);await skew.keyboard.press('Escape');await skew.waitForFunction(()=>!document.getElementById('historyDialog').open);await skew.close();
 }
 console.log('LIBLIB_HISTORY_SNAPSHOT_REFRESH_PASS bounded pair refresh success, persistent mismatch refuses and no receipt fetch');
 // Deterministic multi-page snapshot: all three pagers have a middle and final page.
 const pagingReg={schemaVersion:1,libraries:Array.from({length:60},(_,i)=>{const n=String(i).padStart(2,'0');return {id:'lib'+n,name:'Library '+n,repo:'fixture/lib'+n,branch:'main',domain:'Fixture',links:[]}})};
 const pagingResults=await Promise.all(pagingReg.libraries.map((lib,i)=>collectRepo({lib,observedAt,readPage:async()=>[{...aRaw,user:{login:'Author'+String(i).padStart(2,'0'),id:100+i}}]})));
 const pagingRecords=pagingResults.flatMap(x=>x.records),pagingCoverage=pagingResults.map(x=>x.coverage);
 const pagingArtifacts=snapshotArtifacts(pagingReg,pagingRecords,pagingCoverage,observedAt),pagingSummary=pagingArtifacts.summary;
 for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
  const page=await browser.newPage({viewport});
  await page.route('**/registry.json',r=>r.fulfill({json:pagingReg}));
  await page.route('**/leaderboard.json*',r=>r.fulfill({json:pagingSummary}));await page.route(base+'/history.json*',r=>r.fulfill({json:pagingArtifacts.history}));
  await page.route('**/reservoir-cohort-500.json',r=>r.fulfill({json:{schemaVersion:1,libraries:[]}}));
  await page.route('**/agda-cohort.json',r=>r.fulfill({json:{schemaVersion:1,libraries:[]}}));
  await page.route('**/rocq-cohort.json',r=>r.fulfill({json:{schemaVersion:1,libraries:[]}}));
  await page.route('**/lean-source-cohort.json',r=>r.fulfill({json:{schemaVersion:1,kind:"lean-source-metadata-pilot",libraries:[]}}));
  await page.route('**/lean-source-batch2.json',r=>r.fulfill({json:{schemaVersion:1,kind:"lean-source-metadata-continuation",libraries:[]}}));
  await page.route('**/registrations.json',r=>r.fulfill({json:{schemaVersion:1,entries:[]}}));
  let releaseRaw,rawRequested;const rawReady=new Promise(resolve=>{rawRequested=resolve}),rawGate=new Promise(resolve=>{releaseRaw=resolve});
  await page.route('**/receipts.json',async r=>{rawRequested();await rawGate;await r.fulfill({json:{schemaVersion:1,observedAt,records:pagingRecords,coverage:pagingCoverage}})});
  await page.goto(base+'/');await count(page,'coverageTracked',60);
  await page.getByRole('button',{name:'Contribution history for Library 00',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#historyContent svg'));assert.ok(await page.locator('#historyContent path[data-series]').count()===4);await page.keyboard.press('Escape');assert.ok(await page.getByRole('button',{name:'Contribution history for Library 00',exact:true}).evaluate(e=>document.activeElement===e));
  await page.goto(base+'/?repo=fixture%2Flib00&role=primary&period=all#leaderboards');await page.waitForFunction(()=>document.querySelector('#historyDialog[open] #historyContent svg'));assert.match(page.url(),/library=lib00/);assert.match(await page.locator('#historyTitle').textContent(),/Library 00/);await page.keyboard.press('Escape');await page.waitForFunction(()=>!new URL(location.href).searchParams.has('library'));
  await page.getByRole('button',{name:'Contribution history for Library 00',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#historyDialog[open] #historyContent svg'));await page.goBack();await page.waitForFunction(()=>!document.getElementById('historyDialog').open);
  await page.selectOption('#catalogView','directory');
  const pager=(id,dir)=>page.locator('#'+id+' [data-page-direction="'+dir+'"]');
  const label=async(id,n)=>assert.match(await page.locator('#'+id+' span').textContent(),new RegExp('^Page '+n+' of 3'));
  const focused=async(id,dir)=>assert.ok(await pager(id,dir).evaluate(e=>document.activeElement===e&&!e.disabled),id+' should focus enabled '+dir);
  // Enter twice without artificially restoring focus between activations.
  for(const id of ['cardPages','pages-library','pages-user']){
   await label(id,1);
   await pager(id,'next').focus();await page.keyboard.press('Enter');
   await label(id,2);await focused(id,'next');
   await page.keyboard.press('Enter');await label(id,3);await focused(id,'previous');
   assert.ok(await pager(id,'next').isDisabled());
   await page.keyboard.press('Enter');await label(id,2);await focused(id,'previous');
   await page.keyboard.press('Enter');await label(id,1);await focused(id,'next');
   assert.ok(await pager(id,'previous').isDisabled());
  }
  // Activating one leaderboard must not move either of the others.
  await pager('pages-library','next').focus();await page.keyboard.press('Enter');
  await label('pages-library',2);await label('pages-user',1);await label('cardPages',1);await focused('pages-library','next');
  await pager('pages-user','next').focus();await page.keyboard.press('Enter');await label('pages-user',2);await label('pages-library',2);await focused('pages-user','next');
  await page.locator('#search').fill('Library 00');
  assert.ok(await page.locator('#search').evaluate(e=>document.activeElement===e));
  assert.match(await page.locator('#cardPages span').textContent(),/^Page 1 of 1/);
  assert.ok(await pager('cardPages','next').isDisabled());assert.ok(await pager('cardPages','previous').isDisabled());
  await page.locator('#search').fill('');
  await page.locator('#evidenceSearch').fill('Author00');
  assert.ok(await page.locator('#evidenceSearch').evaluate(e=>document.activeElement===e));
  assert.match(await page.locator('#pages-user span').textContent(),/^Page 1 of 1/);
  assert.equal(await page.locator('#pages-library').count(),0);
  await page.locator('#evidenceSearch').fill('');
  await page.getByRole('button',{name:'Load full receipt ledger'}).click();await rawReady;
  await page.locator('#search').focus();releaseRaw();
  await page.waitForFunction(()=>document.getElementById('ledger').textContent.includes('matching receipt(s)'));
  assert.ok(await page.locator('#search').evaluate(e=>document.activeElement===e),'async refresh must not steal focus');
  await label('cardPages',1);await label('pages-library',1);await label('pages-user',1);
  await page.close();
 }
 console.log('LIBLIB_PAGINATION_FOCUS_PASS desktop and narrow viewport; three pagers, both boundaries, filtering, async evidence refresh');
 // Version provenance is a directory companion, not a leaderboard input.
 for(const versionPage of [p,mobile]){
  const link=versionPage.getByRole('link',{name:'Versions',exact:true});
  assert.equal(await link.getAttribute('href'),'./versions/');
  await link.click();await versionPage.waitForURL(base+'/versions/');
  await versionPage.getByRole('heading',{name:'Version observatory',exact:true}).waitFor();
  assert.equal(await versionPage.locator('#records tr:visible').count(),15);
  await count(versionPage,'count','15 snapshots');
  const platform=versionPage.locator('#platform-picks');assert.match(await platform.textContent(),/154 common package names · 18 changed versions/);assert.match(await platform.textContent(),/Effective source revisions and patch state are unknown/);
  const coqeal=platform.locator('.comparison').filter({hasText:'coq-coqeal'});assert.match(await coqeal.textContent(),/1.1.3 → 2.0.0/);assert.equal(await coqeal.getByRole('link',{name:'rocq-community/coqeal'}).getAttribute('href'),'https://github.com/rocq-community/coqeal');
  const mismatch=versionPage.locator('.comparison').filter({hasText:'Tau Ceti × Mathlib'});
  assert.equal(await mismatch.count(),1);
  assert.match(await mismatch.textContent(),/Same declared toolchain selector/);
  assert.match(await mismatch.textContent(),/8 shared source\/subdirectory identities · 1 differing revisions/);
  assert.match(await mismatch.textContent(),/208461cbfb241b1a1c2bcb0b3f8e5d8f26a0d5a4.*00039a73925e2518a9ad449e39f3f84d8805f8d8/s);
  assert.equal(await mismatch.getByRole('link',{name:'Tau Ceti manifest',exact:true}).getAttribute('href'),'https://github.com/TauCetiProject/TauCeti/blob/14737300615988e4a23e528695ecfb9b40c5c189/lake-manifest.json');
  assert.equal(await mismatch.getByRole('link',{name:'Mathlib manifest',exact:true}).getAttribute('href'),'https://github.com/leanprover-community/mathlib4/blob/7afdd1c2b0348aa306e4f50d4c48e05b4b5ee5e6/lake-manifest.json');
  const releaseRow=versionPage.locator('#records tr').filter({has:versionPage.getByRole('link',{name:'FormalChem',exact:true})});
  assert.match(await releaseRow.textContent(),/Published latest observation v0.10.0.*matches registry source pin/s);
  assert.equal(await releaseRow.getByRole('link',{name:'v0.10.0',exact:true}).getAttribute('href'),'https://github.com/FormalChem/FormalChem/releases/tag/v0.10.0');
  await versionPage.locator('#filter').fill('4.36.0');await count(versionPage,'count','7 of 15 snapshots');
  assert.equal(await versionPage.locator('#records tr:visible').count(),7);
  await versionPage.locator('#filter').fill('no-such-version-or-repo');await count(versionPage,'count','0 of 15 snapshots');
  await versionPage.locator('#filter').fill('');await count(versionPage,'count','15 of 15 snapshots');
  assert.equal(await versionPage.locator('#records tr:visible').count(),15);
  assert.ok(await versionPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'version observatory should not overflow the page');
  if(versionPage===mobile)assert.ok(await versionPage.locator('.table-wrap').evaluate(e=>e.scrollWidth>e.clientWidth),'mobile version table scrolls within its own wrapper');
  await versionPage.getByRole('link',{name:'← LibLib directory',exact:true}).click();await versionPage.waitForURL(base+'/');
 }
 console.log('LIBLIB_VERSION_ENTRYPOINT_PASS desktop and narrow mobile; nav, static snapshot filter, release tag source, same-toolchain lock mismatch and scoped table overflow');
 // Source-observed builder relationships are a separate evidence route.
 for(const page of [p,mobile]){
  const builders=page.getByRole('link',{name:'Builders',exact:true});assert.equal(await builders.getAttribute('href'),'#builders');await builders.click();await page.waitForFunction(()=>location.hash==='#builders');assert.ok(await page.getByRole('heading',{name:'Contributor leaderboard',exact:true}).count());
  const label='Reuse evidence';
  const link=page.getByRole('link',{name:label,exact:true});
  assert.equal(await link.getAttribute('href'),'./reuse/');
  await link.click();await page.waitForURL(base+'/reuse/');
  await page.getByRole('heading',{name:'Reuse evidence',exact:true}).waitFor();
  await page.locator('.metrics').waitFor();
  assert.deepEqual(await page.locator('.metrics strong').allTextContents(),['5','12','1','0']);
  assert.deepEqual(await page.locator('.metrics span').allTextContents(),['Open draft clients','Distinct declaration uses','Observed account pairs','Merged clients']);
  assert.equal(await page.locator('.relation').count(),1);assert.equal(await page.locator('.status').filter({hasText:'Open draft'}).count(),5);
  assert.equal(await page.locator('.edges li').count(),12);assert.equal(await page.locator('.sourcelinks a').count(),36);
  assert.match(await page.locator('.relation').textContent(),/Svyable.*129682319.*bocowgill.*1121490/s);
  assert.equal(await page.locator('.relation').getByRole('link',{name:'Svyable',exact:true}).getAttribute('href'),'../?author=id%3A129682319&role=primary&period=all#leaderboards');
  assert.match(await page.locator('.hero').textContent(),/sampled MathEconLib clients.*draft and merged clients counted separately/s);
  assert.equal(await page.getByRole('link',{name:'MEL #1920',exact:true}).getAttribute('href'),'https://github.com/matheconlib/matheconlib/pull/1920');
  assert.equal(await page.getByRole('link',{name:'Proof invocation · 0b6ff707:L166',exact:true}).getAttribute('href'),'https://github.com/matheconlib/matheconlib/blob/0b6ff7073e498e75365acfdea4dd6e78e67e65fd/MathEconLibExamples/ComparativeStatics/Topkis.lean#L166');
  assert.equal(await page.locator('.controls li').count(),3);assert.match(await page.locator('.controls').textContent(),/no observed downstream invocation.*Not counted.*not an independent-author edge/s);
  assert.match(await page.locator('#evidence').textContent(),/No citation count or overall impact score is computed/);
  assert.equal(await page.getByRole('alert').count(),0);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'builder evidence must fit viewport');
  await page.getByRole('link',{name:'← LibLib Galaxy',exact:true}).click();await page.waitForURL(base+'/');
 }
 const noReuse=await browser.newPage({viewport:{width:390,height:844}});
 await noReuse.route('**/reuse/pilot.json',r=>r.fulfill({status:503,body:'unavailable'}));await noReuse.goto(base+'/reuse/');
 await noReuse.getByRole('alert').waitFor();assert.match(await noReuse.getByRole('alert').textContent(),/No counts are shown/);assert.equal(await noReuse.locator('.metrics').count(),0);await noReuse.close();
 console.log('LIBLIB_REUSE_ENTRYPOINT_PASS actual Builders contributor anchor; separate reuse page, stable profile links, exact sampled drafts, mobile and missing evidence refusal');
 await p.close();await mobile.close();console.log('LIBLIB_COVERAGE_ENTRYPOINT_PASS actual fallback desktop, native ingest fixture mobile, filter and latest timestamp');
 // Native two-spine identity: identical path geometry and keyboard-safe opacity motion.
 for(const [width,height,reduced] of [[320,640,true],[390,700,false],[1280,850,false]]){
  const brandPage=await browser.newPage({viewport:{width,height},reducedMotion:reduced?'reduce':'no-preference'});
  await brandPage.goto(base+'/');
  const mark=brandPage.locator('.living-lib-mark'),hero=brandPage.locator('.lib-library-motif');
  await mark.waitFor();await hero.waitFor();
  assert.equal(await mark.getAttribute('aria-hidden'),'true');
  assert.equal(await hero.getAttribute('aria-hidden'),'true');
  for(const svg of [mark,hero]){assert.equal(await svg.locator('path').count(),2);assert.equal(await svg.locator('rect,ellipse,circle,polygon,line,text').count(),0)}
  const pathData=svg=>svg.locator('path').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('d')));
  const geometry=await pathData(mark);assert.deepEqual(await pathData(hero),geometry);
  assert.ok(await brandPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const faviconResponse=await brandPage.request.get(base+'/mark.svg');
  assert.equal(faviconResponse.status(),200);const faviconText=await faviconResponse.text();
  assert.match(faviconText,/two leaning library spines/);assert.doesNotMatch(faviconText,/<(?:rect|ellipse|circle|polygon|line|text)\b/);
  assert.deepEqual([...faviconText.matchAll(/<path[^>]*\bd="([^"]+)"/g)].map(m=>m[1]),geometry);
  const pause=brandPage.locator('#pause-lib-motion'),tick=mark.locator('.lib-lean'),pages=hero.locator('.lib-lean');
  const style=async el=>el.evaluate(e=>({name:getComputedStyle(e).animationName,state:getComputedStyle(e).animationPlayState}));
  if(reduced){assert.equal((await style(tick)).name,'none');assert.equal((await style(pages)).name,'none');assert.equal(await pause.isVisible(),false)}
  else{
   assert.equal((await style(tick)).name,'lib-spine-breathe');assert.equal((await style(pages)).name,'lib-spine-breathe');
   await pause.focus();await pause.press('Space');assert.equal(await pause.isChecked(),true);
   assert.equal((await style(tick)).state,'paused');assert.equal((await style(pages)).state,'paused');
   await pause.press('Space');assert.equal(await pause.isChecked(),false);assert.equal((await style(tick)).state,'running');assert.equal((await style(pages)).state,'running');
  }
  await brandPage.locator('body').press('/');assert.equal(await brandPage.locator('#finderQuery').evaluate(e=>document.activeElement===e),true);
  await brandPage.close();
 }
 console.log('LIBLIB_TWO_SPINE_BRAND_PASS native marks, 320/390/1280, reduced motion, keyboard pause/resume and search focus');
 // The lookup identity assertions need docs/profiles/index.json, which is
 // generated only by the live-scoped profile step (it is not committed).
 // Like the sibling suites in the workflow step, run them when that
 // generated input exists; on other change scopes the lookup app renders
 // its designed unavailable state and there is no identity data to test.
 if(existsSync(new URL('../profiles/index.json',import.meta.url))){await runLookupTests(browser,base)}
 else console.log('LIBLIB_LOOKUP_DEFERRED profiles/index.json not generated for this change scope; lookup identity assertions run in the live scope');
 await runSurgeTests(browser,base);
 await runImpactTests(browser,base);
}finally{await browser.close()}

// The ordinary Pages browser gate also verifies the provider adapters and gateway.
execFileSync(process.execPath,['--test','scripts/recon/provider-lineage.test.mjs','scripts/recon/historical-dojo.test.mjs','scripts/recon/scholarly-pilot.test.mjs','docs/declarations/semantic-model.test.mjs','docs/declarations/software-heritage.test.mjs','docs/declarations/providers.test.mjs'],{stdio:'inherit'});
await import('./providers-browser.mjs');
