// SPDX-License-Identifier: 0BSD
import assert from 'node:assert/strict';
export async function runSurgeTests(browser,base){
 for(const width of [320,390,1200]){
  const page=await browser.newPage({viewport:{width,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/census/surge/');
  await page.locator('#dashboard').waitFor({state:'visible'});
  assert.equal(await page.locator('#share').innerText(),'29.48%');
  assert.equal(await page.locator('#blobs').innerText(),'10 distinct');
  assert.equal(await page.locator('#rows article').count(),10);
  assert.equal(await page.locator('#groups article').count(),3);
  await page.locator('#filter').selectOption('tracked');assert.equal(await page.locator('#rows article').count(),2);
  await page.locator('#filter').selectOption('all');await page.locator('#query').fill('mizar');
  assert.equal(await page.locator('#rows article').count(),1);
  await page.reload();await page.locator('#dashboard').waitFor({state:'visible'});
  assert.equal(await page.locator('#query').inputValue(),'mizar');assert.equal(await page.locator('#rows article').count(),1);
  await page.locator('#rows details summary').click();
  assert.match(await page.locator('#rows details').innerText(),/unknown/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.deepEqual(errors,[]);await page.close();
 }
 const missing=await browser.newPage();await missing.route('**/surge/cohort.json',r=>r.fulfill({status:503,body:'unavailable'}));
 await missing.goto(base+'/census/surge/');await missing.getByRole('alert').waitFor();
 assert.match(await missing.getByRole('alert').innerText(),/No evidence counts shown/);
 assert.ok(await missing.locator('#dashboard').isHidden());await missing.close();
 console.log('LIBLIB_SURGE_PASS exact cohort, cross-fork blobs, filter persistence, 320/390/1200 and missing-data refusal');
}
