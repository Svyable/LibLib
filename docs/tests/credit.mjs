// SPDX-License-Identifier: 0BSD
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch()
try{
  for(const width of [390,1280]){
    const page=await browser.newPage({viewport:{width,height:900}})
    page.setDefaultTimeout(6000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto('http://127.0.0.1:4173/credit/#work/logrank')
    await page.waitForSelector('#trail h3')
    assert.match(await page.innerText('#trail'),/omitted count/)
    assert.equal(await page.locator('#board button').count(),37)
    await page.selectOption('#platform','X')
    assert.equal(await page.locator('#board button').count(),13)
    await page.click('[data-id="x-microbiomdigest"]')
    await page.waitForSelector('#card a[href$="person/x-microbiomdigest"]')
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await page.fill('#url','https://twitter.com/example/status/1234?s=1')
    await page.fill('#note','A source to check')
    await page.click('form button')
    assert.match(await page.innerText('#draft'),/x.com\/example\/status\/1234/)
    await page.selectOption('#picker','bins')
    await page.waitForSelector('#trail a[href*="TheQuantumMage"]')
    await page.locator('#trail button').filter({hasText:'Clarify how'}).click()
    await page.waitForSelector('#trail a[href$="/pull/23841"]')
    await page.selectOption('#review','yes')
    assert.match(await page.innerText('#card'),/No indexed/)
    assert.deepEqual(errors,[])
    await page.close()
  }
} finally {await browser.close()}
