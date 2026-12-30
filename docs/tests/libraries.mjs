// SPDX-License-Identifier: 0BSD
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const browser=await chromium.launch()
const url='http://127.0.0.1:4173/libraries/'
try {
  for (const width of [390,1280,320]) {
    const p=await browser.newPage({viewport:{width,height:860}})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    const fits=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await p.goto(url)
    await p.waitForSelector('article')
    assert.equal(await p.locator('h2').first().textContent(),'Mathlib')
    assert.equal(await p.locator('#systems button').count(),10)
    await fits()
    await p.fill('#q','Yoneda')
    await p.locator('#systems button').filter({hasText:'Agda'}).click()
    assert.ok(p.url().includes('system=Agda'))
    const cube=p.locator('article').filter({hasText:'Cubical Agda'}).first()
    assert.match(await cube.locator('.filename').getAttribute('href'),/\/blob\/[a-f0-9]{40}\/.*Yoneda/)
    await cube.locator('.source button').click()
    await p.fill('#path','Categories/Yoneda.agda')
    assert.ok(await p.locator('#files a').count())
    await fits()
    await p.click('#close')
    await p.click('#reset')
    await p.selectOption('#view','new')
    const count=await p.textContent('#count')
    assert.ok(parseInt(count,10)>=105)
    await p.click('#next')
    assert.equal(new URL(p.url()).searchParams.get('page'),'2')
    await p.reload()
    await p.waitForSelector('article')
    assert.match(await p.textContent('#page'),/^13–24/)
    await fits()
    await p.goto(url+'?q=mathcomp&system=Rocq')
    await p.waitForSelector('article')
    await p.locator('article').first().locator('summary').click()
    assert.ok(await p.locator('article').first().locator('a[href*="/released/packages/"]').count()>1)
    await fits()
    await p.fill('#q','no_such_project_99999')
    assert.equal(await p.locator('article').count(),0)
    assert.ok(await p.isDisabled('#next'))
    await p.click('#reset')
    await p.click('#method summary')
    await fits()
    assert.deepEqual(errors,[])
    await p.close()
  }
  console.log('Formal library search, sources and pagination passed at 390, 1280 and 320px')
} finally {
  await browser.close()
}
