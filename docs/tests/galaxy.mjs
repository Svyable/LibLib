// SPDX-License-Identifier: 0BSD
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {fixture,id,finance} from '../../scripts/galaxy-fixture.mjs';
const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?
  {executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{})});
try{
  for(const width of [320,390,1280]){
    const page=await browser.newPage({viewport:{width,height:900}});let data=fixture({draft:true});
    const json=(route,body)=>route.fulfill({json:body});
    await page.route('**/profiles/index.json',route=>json(route,data.directory));
    await page.route('**/profiles/data/41.json',route=>json(route,{[id]:data.account}));
    await page.route('**/registry.json',route=>json(route,data.registry));
    await page.goto('http://127.0.0.1:4173/galaxy/?id=41&q=MathFinLib');
    const card=page.locator('[data-repo="'+finance+'"]');
    await card.waitFor();
    assert.equal(await card.locator('.primary strong').textContent(),'0');
    assert.match(await card.textContent(),/Unranked \(2 authors\)/);
    const star=page.locator('[data-star-repo="'+finance+'"]');
    await star.waitFor();assert.match(await star.getAttribute('class'),/zero/);
    await star.focus();await star.press('Enter');assert.equal(await page.locator('.star-metric strong').textContent(),'0');
    assert.equal(await star.getAttribute('aria-pressed'),'true');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    data=fixture({landed:true});await page.reload();await card.waitFor();
    assert.equal(await card.locator('.primary strong').textContent(),'1');
    assert.match(await card.textContent(),/#2 of 3/);
    await star.waitFor();assert.match(await star.getAttribute('class'),/landed/);
    await star.click();assert.equal(await page.locator('.star-metric strong').textContent(),'1');
    assert.match(await page.locator('.star-detail').textContent(),/#2 of 3/);
    assert.equal(await page.locator('.star-receipts a').getAttribute('href'),'https://github.com/'+finance+'/pull/9');
    await page.locator('#mode').selectOption('forks');
    await page.locator('[data-repo="fixture/mathfinlib-fork"]').waitFor();
    assert.equal(await page.locator('[data-repo="fixture/mathfinlib-fork"] .fork strong').textContent(),'1');
    assert.equal(await page.locator('#map-lane').inputValue(),'fork');
    const forkStar=page.locator('[data-star-repo="fixture/mathfinlib-fork"]');await forkStar.click();
    assert.match(await page.locator('.star-metric').textContent(),/1accepted fork merges/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await page.close();
  }
  console.log('Galaxy constellation: zero-to-landing, keyboard/click selection, source receipt, fork segregation, ranks and responsive 320/390/1280 pass');
}finally{await browser.close()}
