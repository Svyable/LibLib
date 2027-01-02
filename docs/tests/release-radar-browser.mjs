// SPDX-License-Identifier: 0BSD
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const root=process.env.RADAR_TEST_URL||'http://127.0.0.1:4173/';
const seed=JSON.parse(await readFile(new URL('../radar/snapshot.json',import.meta.url),'utf8'));
const remote='https://raw.githubusercontent.com/Svyable/LibLib/radar-observations/docs/radar/live.json';
const browser=await chromium.launch(process.env.RADAR_CHROMIUM?{executablePath:process.env.RADAR_CHROMIUM}:{});
try{
 for(const width of [320,390,1280]){
  const page=await browser.newPage({viewport:{width,height:900}});
  const errors=[];page.on('pageerror',e=>{if(new URL(page.url()).pathname.endsWith('/radar/'))errors.push(e.message)});
  await page.route(remote,r=>r.fulfill({status:404,body:'not initialized'}));
  await page.goto(root,{waitUntil:'domcontentloaded'});
  const nav=page.getByRole('link',{name:'Release radar →',exact:true});
  assert.equal(await nav.getAttribute('href'),'./radar/');await nav.click();
  await page.locator('#origin').filter({hasText:'No live poll receipt observed'}).waitFor();
  assert.match(await page.locator('#origin').innerText(),/Frozen fallback/);
  assert.equal(await page.locator('#sources article').count(),8);
  assert.match(await page.locator('#sources').innerText(),/Svyable\/erdos-693/);
  assert.match(await page.locator('#sources').innerText(),/Svyable\/erdos-714/);
  assert.equal(await page.getByRole('link',{name:/CONTENTS.md/}).getAttribute('href'),'https://github.com/openai/math/blob/a2bbc6fd79ca59f967fa6599169d1e688ca75185/CONTENTS.md');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow at '+width);
  // Realistic synthetic live-poll receipt (not an external poll). Exact blob pins preserved.
  const live=JSON.parse(JSON.stringify(seed)),at=new Date().toISOString();
  live.observedAt=at;live.poll={kind:'github-rest',attemptedAt:at,requests:20,blocked:null};
  live.sources.forEach(r=>{r.lastAttempt=at;r.lastChecked=at;r.lastHeadObserved=at});
  await page.unroute(remote);await page.route(remote,r=>r.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(live)}));
  await page.reload({waitUntil:'domcontentloaded'});await page.locator('#origin').filter({hasText:'Public API poll recorded'}).waitFor();
  assert.match(await page.locator('#origin').innerText(),/Public radar data branch/);
  assert.equal(await page.locator('#sources article .pill.warn').count(),0);
  // A malicious or invalid remote snapshot must fall back to the pinned seed.
  live.sources[0].rank=1;
  await page.unroute(remote);await page.route(remote,r=>r.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(live)}));
  await page.reload({waitUntil:'domcontentloaded'});await page.locator('#origin').filter({hasText:'Frozen fallback'}).waitFor();
  assert.equal(errors.length,0,errors.join('\n'));
  await page.close();console.log('PASS '+width+'px dashboard link, pinned fallback, live poll receipt, malformed response & responsive layout');
 }
}finally{await browser.close()}
