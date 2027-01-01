// SPDX-License-Identifier: 0BSD
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const path=process.env.PALOMAR_TEST_CATALOG;
if(!path)throw Error('Supply complete actual catalog for this test');
const snapshot=JSON.parse(await readFile(path,'utf8'));
assert.equal(snapshot.coverage,'complete');
assert.equal(snapshot.entries.length,snapshot.reportedTotals.results);
const base='http://127.0.0.1:4173/search/?tab=palomar';
const browser=await chromium.launch();
try{
  for(const width of [1280,390,320]){
    const p=await browser.newPage({viewport:{width,height:900}});
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/registrations/catalog.json',r=>r.fulfill({json:snapshot}));
    await p.goto(base);
    const status=p.locator('#status'),rows=p.locator('#rows .result'),note=p.locator('#scopeNote');
    await status.filter({hasText:snapshot.entries.length.toLocaleString('en-US')+' registered results in catalog'}).waitFor();
    assert.match(await note.textContent(),/Complete current-ID traversal/);
    assert.match(await note.textContent(),new RegExp('revision '+snapshot.revision));
    assert.equal(await rows.count(),Math.min(20,snapshot.entries.length));
    if(snapshot.entries.length>20){
      const first=await rows.first().locator('.title').textContent();
      await p.locator('#next').click();await p.waitForURL(/page=2/);
      await p.waitForFunction(first=>document.querySelector('#rows .title')?.textContent!==first,first);
    }
    const target=snapshot.entries.at(-1);
    await p.locator('#q').fill(target.id);
    await status.filter({hasText:'1 registered result in catalog'}).waitFor();
    assert.equal(await rows.first().locator('.title').getAttribute('href'),
      'https://palomar-registry.org/entry?id='+target.id+'&version='+target.version);
    assert.match(await rows.first().textContent(),/identity not verified/);
    await p.reload();await status.filter({hasText:'1 registered result in catalog'}).waitFor();
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'mobile overflow '+width);
    assert.deepEqual(errors,[]);
    await p.close();
  }
  const fallback=await browser.newPage();
  await fallback.route('**/registrations/catalog.json',r=>r.fulfill({status:503}));
  await fallback.goto(base);
  await fallback.locator('#status').filter({hasText:'34 registered results in historical sample'}).waitFor();
  assert.match(await fallback.locator('#scopeNote').textContent(),/not a registry-wide search/);
  await fallback.close();
  const stale=await browser.newPage();
  await stale.route('**/registrations/catalog.json',r=>r.fulfill({json:{...snapshot,status:'stale'}}));
  await stale.goto(base);
  await stale.locator('#scopeNote').filter({hasText:'Stale complete snapshot'}).waitFor();
  assert.match(await stale.locator('#scopeNote').textContent(),/latest refresh incomplete/);
  await stale.close();
  console.log('Palomar exact entry point: complete public catalog, exact ID permalink, 320/390/1280, pagination, stale and unavailable fallback passed.');
}finally{await browser.close()}
