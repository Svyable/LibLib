// SPDX-License-Identifier: 0BSD
import {chromium} from 'playwright';
import assert from 'node:assert/strict';

const browser = await chromium.launch();
const base = process.env.LOCK_TEST_URL || 'http://127.0.0.1:4173/locks/';
try {
  for (const width of [1440,390,320]) {
    const page = await browser.newPage({viewport:{width,height:920}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const get = s => page.locator(s);
    const read = s => get(s).textContent();
    async function fits() {
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        'Layout exceeds ' + width);
    }
    await page.goto(base);
    await get('#atlas').waitFor({state:'visible', timeout:10000});
    assert.equal(await read('#largest'),'22');
    assert.equal(await read('#minimum'),'34');
    assert.equal(await read('#total'),'4,710');
    assert.equal(await get('#members .names button').count(),23);
    assert.match(await read('#reason'),/exactly two maximum/);
    assert.match(await read('#pair h3'),/^1 revision conflict$/);
    assert.match(await read('#pair .issue'),/taucetiproject\/tauceti/);
    await fits();
    await get('#members .presets button').click();
    assert.match(await read('#pair .issue'),/formalchem\/chemlib/);
    await get('#agri').click();
    assert.match(await read('#anchorText'),/22 of 102/);
    assert.equal(await read('#pair h3'),'All shared pins agree');
    await get('.anchor summary').click();
    assert.equal(await get('#anchorProof .group').count(),22);
    await get('label:has(input[value=direct])').click();
    assert.equal(await read('#largest'),'27');
    assert.equal(await read('#minimum'),'29');
    assert.equal(await read('#total'),'3,240');
    await get('#planLink').click();
    assert.equal(await get('#members .group').count(),29);
    assert.equal(await get('#members button').count(),102);
    await fits();
    await get('#members button').nth(0).click();
    await get('#members button').nth(1).click();
    const url = await get('#share').getAttribute('href');
    const label = await read('#pair h3');
    await page.goto(base);
    await page.goto(url);
    await get('#atlas').waitFor({state:'visible'});
    assert.equal(await read('#pair h3'),label);
    assert.equal(await read('#minimum'),'29');
    await get('label:has(input[value=full])').click();
    await get('button[data-view=obstruction]').click();
    assert.equal(await get('#members button').count(),34);
    await get('button[data-view=cliques]').click();
    assert.equal(await get('#members .group').count(),22);
    await get('#matrix').click({position:{x:2,y:2}});
    assert.equal(await read('#pair h3'),'Same project');
    await get('#left').selectOption({label:'takayuki-koike-math/ueda-global-complete-intersections'});
    await fits();
    assert.deepEqual(errors,[]);
    await page.close();
    console.log('Passed Lock Atlas at width',width);
  }
  const invalid = await browser.newPage();
  await invalid.route('**/locks/plan.json', route => route.fulfill({json:{vertices:[]}}));
  await invalid.goto(base);
  await invalid.getByText(/Unable to verify the snapshot/).waitFor({timeout:10000});
  assert.equal(await invalid.locator('#atlas').isVisible(),false);
  console.log('Refused mismatched certificate');
} finally {
  await browser.close();
}
