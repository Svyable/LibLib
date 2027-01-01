// SPDX-License-Identifier: 0BSD
import {chromium} from 'playwright';
import assert from 'node:assert/strict';

import {readFileSync,mkdirSync} from 'node:fs';
mkdirSync('artifacts',{recursive:true});
import {gunzipSync} from 'node:zlib';
const read=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url)));
const registry=read('registry.json').libraries;
const tracked=registry.map(l=>l.repo.toLowerCase());
const sources=new Map(read('search/projects.json').map(([repo,head])=>[repo.toLowerCase(),head]));
const projectCount=new Set([...sources.keys(),...tracked]).size.toLocaleString('en-US');
const inventoryHead=l=>sources.get(l.repo.toLowerCase());
const sample=registry.find(l=>l.intakeProbe?.leanPath && inventoryHead(l) && inventoryHead(l)!==l.head);
assert.ok(sample,'Exercise a sampled Lean path at a different revision from the GigaLean inventory');
const declared=read('search/declarations.json');
const native=read('search/native-declarations.json');
const totalDeclarations=declared.count+native.count;
const graph=native.projects.find(p=>p.repo==='Appozai/Graph-Pebbling');
const graphPayload=JSON.parse(gunzipSync(readFileSync(new URL('../search/'+graph.file,import.meta.url))));
const graphNames=new Map();for(const r of graphPayload.rows)graphNames.set(r[0],(graphNames.get(r[0])||0)+1);
const graphRow=graphPayload.rows.find(r=>r[1]==='theorem'&&graphNames.get(r[0])===1);
const graphURL='https://github.com/'+graph.repo+'/blob/'+graph.head+'/'+graphPayload.paths[graphRow[2]].split('/').map(encodeURIComponent).join('/')+'#L'+graphRow[3];
const cancer=native.projects.find(p=>p.repo==='Svyable/CancerLib');
const cancerPayload=JSON.parse(gunzipSync(readFileSync(new URL('../search/'+cancer.file,import.meta.url))));
const cancerRow=cancerPayload.rows.find(r=>r[1]==='theorem'&&cancerPayload.rows.filter(x=>x[0]===r[0]).length===1);
const cancerURL='https://github.com/'+cancer.repo+'/blob/'+cancer.head+'/'+cancerPayload.paths[cancerRow[2]].split('/').map(encodeURIComponent).join('/')+'#L'+cancerRow[3];
const fc=declared.projects.find(p=>p.id==='fc');
const fcPayload=JSON.parse(gunzipSync(readFileSync(new URL('../search/'+fc.file,import.meta.url))));
const multiplicity=new Map();
for(const r of fcPayload.rows)multiplicity.set(r[0],(multiplicity.get(r[0])||0)+1);
const fcRow=fcPayload.rows.find(r=>r[1]==='theorem'&&multiplicity.get(r[0])===1);
const fcURL='https://github.com/'+fc.repo+'/blob/'+fc.head+'/'+
  fcPayload.paths[fcRow[2]].split('/').map(encodeURIComponent).join('/')+'#L'+fcRow[3];
const rh=declared.projects.find(p=>p.id==='rh');
const rhPayload=JSON.parse(gunzipSync(readFileSync(new URL('../search/'+rh.file,import.meta.url))));
const rhMultiplicity=new Map();
for(const r of rhPayload.rows)rhMultiplicity.set(r[0],(rhMultiplicity.get(r[0])||0)+1);
const rhRow=rhPayload.rows.find(r=>r[1]==='theorem'&&rhMultiplicity.get(r[0])===1);
const rhURL='https://github.com/'+rh.repo+'/blob/'+rh.head+'/'+
  rhPayload.paths[rhRow[2]].split('/').map(encodeURIComponent).join('/')+'#L'+rhRow[3];
async function checkLivingHero(page,reduced,width){
  const intro=page.locator('.living-hero-intro');
  assert.ok(await page.locator('.living-lib-mark').isVisible());
  const mark=page.locator('.living-lib-mark'),book=page.locator('.lib-library-motif');
  assert.ok(await book.isVisible());
  assert.equal(await book.getAttribute('aria-hidden'),'true');
  for(const svg of [mark,book]){assert.equal(await svg.locator('path').count(),2);assert.equal(await svg.locator('rect,ellipse,circle,polygon,line,text').count(),0)}
  const pathData=svg=>svg.locator('path').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('d')));
  assert.deepEqual(await pathData(mark),await pathData(book));
  assert.equal(await page.locator('.living-lib-mark').getAttribute('aria-hidden'),'true');
  const motion=()=>page.locator('.library-motion').evaluateAll(nodes=>nodes.map(n=>{
    const s=getComputedStyle(n);return [s.animationName,s.animationPlayState];
  }));
  const start=await intro.boundingBox(),state=await motion();
  assert.equal(state.length,2,'Both leaning-spine motion elements are present');
  if(reduced){
    assert.ok(state.every(([name])=>name==='none'),'Reduced motion disables illustrative spine animation');
    assert.equal(await page.locator('.lib-motion-toggle').isVisible(),false);
  }else{
    assert.deepEqual(state.map(([name])=>name).sort(),['lib-spine-breathe','lib-spine-breathe']);
    assert.ok(state.every(([,play])=>play==='running'));
    await page.locator('#finderForm button[type=submit]').focus();
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'pause-lib-motion','Pause control follows search in keyboard order');
    await page.keyboard.press('Space');
    assert.equal(await page.getByLabel('Pause motion').isChecked(),true);
    assert.ok((await motion()).every(([,play])=>play==='paused'),'Pause all animations');
    await page.keyboard.press('Space');
    assert.equal(await page.getByLabel('Pause motion').isChecked(),false);
    assert.ok((await motion()).every(([,play])=>play==='running'),'Resume animations');
  }
  await page.waitForTimeout(700);
  const end=await intro.boundingBox();
  for(const key of ['x','y','width','height'])assert.ok(Math.abs(start[key]-end[key])<=1,'Hero geometry shifted: '+key);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Hero overflow at '+width);
  await intro.screenshot({path:'artifacts/liblib-hero-'+width+'-'+(reduced?'reduced':'normal')+'.png'});
}
const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?
  {executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{});
const root=process.env.FINDER_TEST_URL||'http://127.0.0.1:4173/';
try {
  for(const width of [1440,390,320]){
    const page=await browser.newPage({viewport:{width,height:900}});
    page.setDefaultTimeout(15000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const get=s=>page.locator(s);
    const fits=async()=>{
      const size=await page.evaluate(()=>document.documentElement.scrollWidth);
      assert.ok(size<=width,'Horizontal overflow '+size+' at '+width+' for '+page.url());
    };
    const ready=async text=>get('#status').filter({hasText:text}).waitFor();
    const open=async query=>page.goto(root+'search/'+query);
    const first=get('#rows a.title').first();

    await page.goto(root);
    await checkLivingHero(page,false,width);
    await page.keyboard.press('/');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'finderQuery');
    await get('#finderQuery').fill('MEL');
    await get('#suggestion-0').waitFor();
    assert.equal(await get('#suggestion-0 b').textContent(),'MathEconLib');
    await fits();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await get('#detail h2').filter({hasText:'MathEconLib'}).waitFor();
    await fits();
    assert.equal(await get('#detail a').filter({hasText:'Files & contributors'}).getAttribute('href'),'../finder/?repo=matheconlib%2Fmatheconlib');
    await get('#detail a').filter({hasText:'Find declarations'}).click();
    await ready('4,379 declaration locations');
    await get('#q').fill('mul_sup_inf_eq');
    await ready(/^1 declaration/);
    assert.match(await first.getAttribute('href'),/6795adb2db3a7ee7295d4c6481c13b06a95d4527\/MathEconLib\/Auction\/Affiliation\/Basic\.lean#L86$/);
    await get('#kind').selectOption('theorem');
    await ready(/^1 declaration/);
    await fits();
    await page.reload();
    await ready(/^1 declaration/);
    assert.equal(await get('#kind').inputValue(),'theorem');
    await get('#jump a').filter({hasText:'Palomar'}).click();
    await ready(/^34 registered/);
    await get('#examples a').first().click();
    await ready(/^1 registered/);
    assert.match(await first.textContent(),/Erdős 460/);
    assert.match(await first.getAttribute('href'),/^https:\/\/palomar-registry\.org\/entry\?id=.+&version=\d+$/);
    await fits();

    await open('?tab=modules&repo=leanprover-community%2Fmathlib4&q=HahnBanach');
    await ready(/^2 modules/);
    assert.match(await first.getAttribute('href'),/366308a354b211e62779aa11011c3f9021ec3d88\/Mathlib\/.*HahnBanach\.lean$/);
    await fits();
    await get('#examples a').filter({hasText:'Tau Ceti'}).click();
    await ready(/^4 modules/);
    assert.match(await first.textContent(),/^TauCeti\./);
    await fits();
    await get('#tabs a[data-tab=projects]').click();
    await ready(projectCount+' projects');
    assert.equal(await first.textContent(),'Mathlib');
    await get('#rows .star').first().click();
    await get('#only').selectOption('saved');
    await ready(/^1 projects?/);
    await page.reload();
    await ready(/^1 projects?/);
    assert.equal(await first.textContent(),'Mathlib');
    await get('#reset').click();
    await get('#sort').selectOption('files');
    assert.equal(await first.textContent(),'square-packing-proofs');
    await get('#next').click();
    assert.match(page.url(),/page=2/);
    await get('#reset').click();
    await get('#q').fill('analysis');
    await get('#q').press('Enter');
    assert.equal(await get('#rows .sub').first().textContent(),'teorth/analysis');
    await first.click();
    await get('#detail h2').filter({hasText:'analysis'}).waitFor();
    await get('#scopeNote a[href="#method"]').click();
    await get('#method').waitFor({state:'visible'});
    await fits();
    await page.goBack();
    await page.goBack();
    await get('#detail h2').filter({hasText:'Explore by library'}).waitFor();

    await open('?only=tracked&repo='+encodeURIComponent(sample.repo));
    await ready(tracked.length.toLocaleString('en-US')+' projects');
    assert.equal(await page.getByRole('link',{name:'Libraries',exact:true}).getAttribute('href'),'../libraries/');
    assert.equal(await get('#rows .tag').filter({hasText:/^Tracked$/}).count(),20);
    const detailLink=text=>get('#detail a').filter({hasText:text}).getAttribute('href');
    assert.equal(await detailLink('LibLib tree'),sample.source);
    assert.equal(await detailLink('GigaLean tree'),'https://github.com/'+sample.repo+'/tree/'+inventoryHead(sample));
    const path=sample.intakeProbe.leanPath.split('/').map(encodeURIComponent).join('/');
    assert.equal(await detailLink('Sample Lean file'),'https://github.com/'+sample.repo+'/blob/'+sample.head+'/'+path);
    assert.ok((await get('#detail').textContent()).includes('LibLib counted '+
      sample.intakeProbe.leanFiles.toLocaleString('en-US')+' Lean files at '+sample.head.slice(0,8)));
    assert.equal(await detailLink('PR history'),'../?library='+sample.id+'&role=primary#leaderboards');
    await fits();

    const extra=['contributorProbe','gigaIntakeProbe','growthProbe'];
    const sampled=registry.filter(lib=>lib.intakeProbe||extra.some(key=>lib[key]));
    for(const key of extra){
      const lib=registry.find(l=>l[key] && inventoryHead(l)!==l.head)||registry.find(l=>l[key]);
      if(!lib)continue;
      const probe=lib[key];
      await open('?only=sampled&repo='+encodeURIComponent(lib.repo));
      await ready(sampled.length.toLocaleString('en-US')+' projects');
      const url=lib.repo+'/'+lib.head+'/'+probe.leanPath.split('/').map(encodeURIComponent).join('/');
      assert.equal(await detailLink('Raw Lean'),'https://raw.githubusercontent.com/'+url);
      assert.equal(await detailLink('Sample Lean file'),'https://github.com/'+url.replace(lib.repo+'/',lib.repo+'/blob/'));
      assert.ok(!(await get('#detail').textContent()).includes('LibLib counted —'));
      await fits();
    }

    await open('?tab=declarations&repo='+encodeURIComponent(fc.repo));
    await ready(fc.count.toLocaleString('en-US')+' declaration locations');
    assert.match(await get('#scopeNote').textContent(),/31 \/ 31 exact repository pins/);
    await get('#q').fill(fcRow[0]);
    await get('#kind').selectOption('theorem');
    await first.filter({hasText:fcRow[0]}).waitFor();
    assert.equal(await first.getAttribute('href'),fcURL);
    await fits();

    await open('?tab=declarations&repo='+encodeURIComponent(rh.repo));
    await ready(rh.count.toLocaleString('en-US')+' declaration locations');
    await get('#q').fill(rhRow[0]);
    await get('#kind').selectOption('theorem');
    await first.filter({hasText:rhRow[0]}).waitFor();
    assert.equal(await first.getAttribute('href'),rhURL);
    await fits();

    await open('?tab=declarations&repo=lexifina%2Flean-us-law');
    await ready('3,677,434 declaration locations');
    assert.equal(await get('#scope option[value="lexifina/lean-us-law"]').count(),1);
    assert.match(await first.getAttribute('href'),/9f8e368526c7a6db4af7a6f9f699249053ca071f\/Godel\/Kernel\/Meta\.lean#L12$/);
    await get('#kind').selectOption('theorem');
    await ready('118,831 declaration locations');
    await fits();
    await get('#q').fill('Gödel.mem_procOf');
    await ready(/^1 declaration/);
    assert.equal(await first.textContent(),'Godel.mem_procOf');
    await fits();
    await open('?tab=declarations&repo=lexifina%2Flean-us-law&page=183872');
    await ready('3,677,434 declaration locations');
    assert.equal(await get('#rows a.title').count(),14);
    assert.equal(await get('#pages').textContent(),'183,872 / 183,872');
    await fits();

    await open('?tab=declarations&repo='+encodeURIComponent(cancer.repo));
    await ready(cancer.count.toLocaleString('en-US')+' declaration locations');
    assert.match(await get('#scopeNote').textContent(),/Native supplement:.*lexical source-header locations/);
    assert.match(await get('#scopeNote').textContent(),/31 \/ 31 exact repository pins/);
    assert.equal(await get('#scope option[value="Svyable/CancerLib"]').count(),1);
    await get('#q').fill(cancerRow[0]);
    await get('#kind').selectOption('theorem');
    await first.filter({hasText:cancerRow[0]}).waitFor();
    assert.equal(await first.getAttribute('href'),cancerURL);
    assert.match(await get('#rows article').first().textContent(),/Source header/);
    await fits();

    await open('?tab=declarations&repo='+encodeURIComponent(graph.repo));
    await ready(graph.count.toLocaleString('en-US')+' declaration locations');
    assert.match(await get('#scopeNote').textContent(),/Repeated byte-identical source paths: 910 locations/);
    assert.equal(await get('#scope option[value="Appozai/Graph-Pebbling"]').count(),1);
    await get('#q').fill(graphRow[0]);
    await get('#kind').selectOption('theorem');
    await first.filter({hasText:graphRow[0]}).waitFor();
    assert.equal(await first.getAttribute('href'),graphURL);
    assert.match(await get('#rows article').first().textContent(),/Source header/);
    await fits();

    if(width===1440){
      const last=Math.ceil(totalDeclarations/20);
      assert.ok(last>15001,'The expanded cohort exercises the former pagination ceiling');
      await open('?tab=declarations&page='+last);
      await ready(totalDeclarations.toLocaleString('en-US')+' declaration locations');
      assert.equal(await get('#pages').textContent(),last.toLocaleString('en-US')+' / '+last.toLocaleString('en-US'));
      assert.equal(await get('#rows a.title').count(),totalDeclarations-(last-1)*20);
      await page.reload();
      await ready(totalDeclarations.toLocaleString('en-US')+' declaration locations');
      assert.equal(await get('#pages').textContent(),last.toLocaleString('en-US')+' / '+last.toLocaleString('en-US'));
      await fits();
      await open('?tab=modules&repo=unindexed%2Funindexed');
      await ready('no local modules index');
      assert.equal(await first.count(),0);
      await page.route('**/decls/mel.bin*',route=>route.fulfill({status:503}));
      await open('?tab=declarations&repo=matheconlib%2Fmatheconlib');
      await ready('Index unavailable');
      assert.equal(await first.count(),0);
      await get('#tabs a[data-tab=projects]').click();
      await ready(projectCount+' projects');
    }
    assert.deepEqual(errors,[]);
    console.log(width,'Lean Search keyboard, shortcuts, pinned sources, filters, saved projects and history OK');
    await page.close();
  }
  for(const width of [390,1440]){
    const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
    await page.goto(root);
    await checkLivingHero(page,true,width);
    await page.close();
  }
}finally{await browser.close()}
