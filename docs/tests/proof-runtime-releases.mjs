// SPDX-License-Identifier: 0BSD
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const browser=await chromium.launch()
try {
 for(const width of [320,390,1280]){
  const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'})
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  await page.goto('http://127.0.0.1:4173/reuse/releases/')
  await page.waitForSelector('#records > article')
  assert.equal(await page.locator('#records > article').count(),3)
  assert.match(await page.locator('#wave-recovery').innerText(),/No kernel audit\/replay claimed/)
  assert.match(await page.locator('#commons-graph').innerText(),/4 named standard-only audits/)
  assert.match(await page.locator('#energy-storage').innerText(),/8 named standard-only audits/)
  assert.match(await page.locator('#energy-storage').innerText(),/deployment completed before/)
  await page.locator('#energy-storage summary').click()
  assert.equal(await page.locator('#energy-storage details[open]').count(),1)
  assert.ok(await page.locator('#energy-storage details a').count()>=6)
  assert.match(await page.locator('.notice').innerText(),/Not a release certification/)
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  assert.deepEqual(errors,[])
  await page.close()
 }
 console.log('PASS proof-runtime pilot at 320/390/1280')
} finally { await browser.close() }
