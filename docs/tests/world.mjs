// SPDX-License-Identifier: 0BSD
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch()
try{
  for(const width of [390,1280]){
    const p=await browser.newPage({viewport:{width,height:900}})
    p.setDefaultTimeout(10000)
    await p.goto('http://127.0.0.1:4173/credit/world.html')
    await p.waitForSelector('#rows .panel')
    assert.equal(await p.locator('#rows .panel').count(),18)
    await p.click('#next')
    await p.selectOption('#field','Research integrity')
    await p.fill('#query','Svyable')
    await p.waitForSelector('#rows .panel')
    await p.click('#focus')
    assert.match(await p.innerText('#rows'),/FraudLib/)
    await p.getByText('Head approvals',{exact:true}).click()
    await p.waitForSelector('#rows a[href*="pullrequestreview"]')
    await p.getByRole('button',{name:'X citations'}).click()
    await p.waitForSelector('#rows a[href^="https://x.com/"]')
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await p.goto('http://127.0.0.1:4173/credit/world.html#post/959197539894374400')
    await p.waitForSelector('#rows a[href="http://127.0.0.1:4173/credit/#work/visitor"]')
    assert.equal(await p.locator('#rows .panel').count(),1)
    await p.goto('http://127.0.0.1:4173/credit/world.html#account/129682319')
    await p.waitForSelector('#rows a[href="http://127.0.0.1:4173/credit/#person/gh-129682319"]')
    assert.equal(await p.locator('#rows .panel').count(),1)
    await p.close()
  }
}finally{await browser.close()}
