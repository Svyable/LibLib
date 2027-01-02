// SPDX-License-Identifier: 0BSD
import assert from 'node:assert/strict';
export async function runImpactTests(browser,base){
  for(const width of [320,390,1280]){
    const p=await browser.newPage({viewport:{width,height:844}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
    // The test simulates tracked merges only; real adoption/review/reuse/integration ledgers are served unchanged.
    await p.route('**/profiles/svyable.json',r=>r.fulfill({json:{id:129682319,merges:[['2026-12-31','kent-tokyo/chematic',1,0],['2026-12-31','test/project',2,1]]}}));
    await p.goto(base+'/profiles/?id=129682319');
    await p.getByRole('link',{name:'Impact pilot',exact:true}).click();
    await p.waitForURL(/\/impact\/\?id=129682319/);await p.locator('#impact').waitFor({state:'visible'});
    assert.equal(await p.locator('.case').count(),4);
    assert.match(await p.locator('#metrics').textContent(),/Merged-PR integrations/);
    assert.match(await p.locator('#metrics').textContent(),/Manual-commit integrations/);
    assert.match(await p.locator('#metrics').textContent(),/12 source theorem headers · not ordinary PR merges/);
    const c=p.locator('[data-case="kent-tokyo/chematic#2674"]');
    assert.match(await c.textContent(),/2026-12-31 21:52:27 UTC/);assert.equal(await c.locator('.stage a').nth(3).getAttribute('href'),'https://github.com/kent-tokyo/chematic/commit/59e9718a53f6e4acaa7737adbb5d4ff2d2214456');assert.match(await c.textContent(),/commit actor: @claude/);
    assert.equal(await c.locator('.stage a').nth(0).getAttribute('href'),'https://github.com/kent-tokyo/chematic/pull/2668#pullrequestreview-6574216937');
    assert.match(await c.locator('.stage a').nth(2).getAttribute('href'),/9a4fa916b60829575e81635eeb160ee1e0e10b9d/);
    const stereo=p.locator('[data-case="kent-tokyo/chematic#2698"]');
    assert.match(await stereo.textContent(),/2027-01-02 11:49:21 UTC/);assert.equal(await stereo.locator('.stage a').nth(3).getAttribute('href'),'https://github.com/kent-tokyo/chematic/commit/3e707eeb4515b12be3ca1bda70a37a513916c288');
    await p.selectOption('#period','7');await p.selectOption('#repo','kent-tokyo/chematic');await p.selectOption('#group','week');await p.selectOption('#mode','cumulative');
    assert.equal(await p.locator('.case').count(),2);
    assert.equal(await p.locator('#chart-table tbody tr').count(),1);
    assert.match(await p.locator('#chart-scope').textContent(),/7-day bins.*within-period cumulative/);
    assert.match(p.url(),/repo=kent-tokyo%2Fchematic/);
    await p.reload();await p.locator('#impact').waitFor({state:'visible'});assert.equal(await p.locator('.case').count(),2);
    assert.equal(await p.locator('#mode').inputValue(),'cumulative');
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'impact route overflow');
    assert.deepEqual(errors,[]);await p.close();
  }
  const p=await browser.newPage({viewport:{width:390,height:844}});
  await p.route('**/profiles/svyable.json',r=>r.fulfill({status:503,body:'unavailable'}));await p.route('**/profiles/reviews.json',r=>r.fulfill({status:503,body:'unavailable'}));
  await p.goto(base+'/impact/?id=129682319');await p.locator('#impact').waitFor({state:'visible'});assert.match(await p.locator('#chart-scope').textContent(),/series unavailable/);assert.equal(await p.locator('#metrics strong').first().textContent(),'—');assert.equal(await p.locator('.case').count(),4);
  await p.route('**/impact/adoptions.json',r=>r.fulfill({status:503,body:'unavailable'}));await p.reload();await p.getByRole('alert').waitFor();assert.ok(await p.locator('#impact').isHidden());assert.match(await p.getByRole('alert').textContent(),/No counts are shown/);
  await p.goto(base+'/impact/?id=3');await p.getByRole('alert').waitFor();assert.match(await p.getByRole('alert').textContent(),/coverage is unknown/);await p.close();
  console.log('LIBLIB_IMPACT_ENTRYPOINT_PASS 320/390/1280; real adoption receipts, URL filters, scoped merge fixture and unavailable evidence');
}
