// SPDX-License-Identifier: 0BSD
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const base=process.env.REUSE_TEST_BASE??'http://127.0.0.1:4173/';
const browser=await chromium.launch();
try{
 for(const width of [320,390,1280]){
  const p=await browser.newPage({viewport:{width,height:900}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(base+'reuse/');
  await p.locator('#lifecycle-select').waitFor({state:'visible'});
  assert.equal(await p.locator('#lifecycle-select option').count(),12);
  assert.deepEqual(await p.locator('.life-counts strong').allTextContents(),['12','5','9','3']);
  const fits=async stage=>{
   const layout=await p.evaluate(()=>{
    const viewport=innerWidth,scroll=document.documentElement.scrollWidth;
    const offenders=scroll>viewport+1?[...document.querySelectorAll('body *')].map(el=>{
     const r=el.getBoundingClientRect();return {tag:el.tagName,id:el.id,cls:typeof el.className==='string'?el.className:'',left:Math.round(r.left),right:Math.round(r.right),scroll:el.scrollWidth,client:el.clientWidth};
    }).filter(x=>x.right>viewport+1||x.left < -1||x.scroll>x.client+1).slice(0,20):[];
    return {viewport,scroll,offenders};
   });
   assert(layout.scroll<=layout.viewport+1,'reuse layout overflow '+width+' '+stage+' '+JSON.stringify(layout));
  };
  const obs=p.locator('#lifecycle-observation');
  assert.match(await obs.innerText(),/rate_spec/);
  const checked=async()=>{
   assert.equal(await obs.locator('.life-observed').count(),5);
   assert.equal(await obs.locator('.life-unrecorded').count(),0);
   assert.match(await obs.innerText(),/unknownConstant/);
   assert.doesNotMatch(await obs.innerText(),/no such controlled result|proposed controlled test/i);
  };
  await checked();
  assert.match(await obs.innerText(),/unchanged proof/i);
  assert.deepEqual(await p.locator('.reach dd').allTextContents(),['6','1','1','1 edge']);
  assert.equal(await p.locator('.check.verified').count(),12);
  assert.equal(await obs.locator('a[href*="fc7e4a73a9dd62bdc288428a1b34b4f09dac63d3"]').count(),2);
  assert.equal(await obs.locator('a[href*="3501c71786d686dc28538a5cde6a891188fec414"]').count(),1);
  await fits('default');
  await p.locator('#lifecycle-select').selectOption({label:'#1704 → #1929 · shortfallSlack_le_iff'});
  assert.match(await obs.innerText(),/Provider merged at observation/);assert.match(await obs.innerText(),/Open draft at observation/);await checked();
  await fits('merged-donor');
  await p.locator('#lifecycle-select').selectOption({label:'#1130 → #1451 · poisson_variance_eq'});
  await checked();
  assert.match(await obs.innerText(),/Adapted example/i);
  await fits('adapted-example');
  await p.locator('#lifecycle-select').selectOption({label:'#1359 → #1920 · exists_least_monotone_maximizer_extension'});
  assert.match(await obs.innerText(),/Source pin differs/);
  await checked();
  assert.doesNotMatch(await obs.innerText(),/Adapted example/i);
  assert.deepEqual(await p.locator('.benchmark-bars .benchmark-row strong').allTextContents(),['14.7%','46.7%','60.0%','64.7%']);
  assert.match(await p.locator('.benchmark-panel').innerText(),/64.7%/);assert.match(await p.locator('.benchmark-panel').innerText(),/Advantage not established/);
  assert.equal(await p.locator('.benchmark-bars .benchmark-row').count(),4);
  assert.equal(await p.locator('.sourcelinks a').count(),36);assert.equal(await p.locator('.benchmark-links a').count(),5);
  assert.equal(await p.locator('.client').count(),5);assert.match(await p.locator('.metrics').innerText(),/0\s+Merged clients/);
  await fits('historical-pin');
  assert.deepEqual(errors,[]);await p.close();
 }
 // A stale but otherwise parseable receipt must degrade to the source-only view.
 const invalid=JSON.parse(readFileSync(new URL('./removal.json',import.meta.url)));
 invalid.rows.find(row=>row.client===2003).missing='Other.declaration';
 for(const response of [{status:503,body:'unavailable'},{json:invalid}]){
  const source=await browser.newPage({viewport:{width:390,height:900}});
  await source.route('**/reuse/removal.json',r=>r.fulfill(response));
  await source.goto(base+'reuse/');
  await source.locator('#lifecycle-select').waitFor({state:'visible'});
  assert.deepEqual(await source.locator('.life-counts strong').allTextContents(),['12','5','1','—']);
  assert.equal(await source.locator('#removals,.check.verified').count(),0);
  const obs=source.locator('#lifecycle-observation');
  assert.match(await obs.innerText(),/rate_spec/);
  assert.equal(await obs.locator('.life-observed').count(),3);
  assert.equal(await obs.locator('.life-unrecorded').count(),2);
  assert.match(await obs.innerText(),/Unchanged-consumer controlled baseline was not separately recorded/);
  assert.doesNotMatch(await obs.innerText(),/unknownConstant/);
  await source.locator('#lifecycle-select').selectOption({label:'#1704 → #1929 · shortfallSlack_le_iff'});
  assert.equal(await obs.locator('.life-unrecorded').count(),2);
  await source.close();
 }
 const broken=await browser.newPage();
 await broken.route('**/reuse/pilot.json',r=>r.fulfill({status:503,body:'unavailable'}));
 await broken.goto(base+'reuse/');await broken.locator('#evidence[role="alert"]').waitFor();
 assert.match(await broken.locator('#evidence').innerText(),/No counts are shown/);
 assert.equal(await broken.locator('#lifecycle-select').count(),0);await broken.close();
 console.log('LIBLIB_REUSE_LIFECYCLE_PASS 320/390/1280, verified original and adapted uses, missing and stale receipt fallback, benchmark, overflow and unavailable-data failure');
}finally{await browser.close()}
