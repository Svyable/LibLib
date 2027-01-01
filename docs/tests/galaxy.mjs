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
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    data=fixture({landed:true});await page.reload();await card.waitFor();
    assert.equal(await card.locator('.primary strong').textContent(),'1');
    assert.match(await card.textContent(),/#2 of 3/);
    await page.locator('#mode').selectOption('forks');
    await page.locator('[data-repo="fixture/mathfinlib-fork"]').waitFor();
    assert.equal(await page.locator('[data-repo="fixture/mathfinlib-fork"] .fork strong').textContent(),'1');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await page.close();
  }
  console.log('Galaxy first accepted landing, draft/fork segregation, ranks, filters and responsive views pass at 320/390/1280');
}finally{await browser.close()}
