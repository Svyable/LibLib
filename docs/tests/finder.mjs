// SPDX-License-Identifier: 0BSD
import './libraries.mjs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const data=JSON.parse(readFileSync('docs/finder/index.json','utf8'))
const base='http://127.0.0.1:4173/finder/'
const browser=await chromium.launch()
try{
  for(const width of [390,1280]){
    const p=await browser.newPage({viewport:{width,height:900}})
    p.setDefaultTimeout(30000)
    const errors=[]
    p.on('pageerror',err=>errors.push(err.message))
    const fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await p.goto(base)
    await p.waitForSelector('.item')
    await fits()
    await p.goto(base+'?q=MEL')
    await p.waitForSelector('#list .item a')
    assert.equal(await p.locator('#list .item a').first().textContent(),'matheconlib/matheconlib')
    await p.click('#examples a:text-is("Proof Atlas")')
    await p.waitForSelector('#matches .file')
    await p.fill('#path','Wronskian')
    await p.waitForSelector('#matches a[href*="Wronskian"]')
    await fits()
    await p.goto(base+'?mode=paths&q=mathlib4%20compact')
    await p.waitForSelector('#list .file a[href*="/blob/"]')
    await fits()
    await p.goto(base+'?repo=leanprover-community%2Fmathlib4')
    await p.waitForSelector('#matches .file')
    assert.equal(await p.locator('#focus a:text-is("Lean Search")').getAttribute('href'),'../search/?repo=leanprover-community%2Fmathlib4')
    await p.locator('#focus summary').click()
    await p.waitForSelector('#focus a[href*="profiles/?id="]')
    await fits()
    if(width===1280){
      const candidate=data.repos.find(r=>!r.local&&!r.bundled&&r.sha&&r.parts.length&&r.files>10&&r.files<50&&r.lang==='lean4')
      assert(candidate)
      await p.goto(base+'?repo='+encodeURIComponent(candidate.repo))
      await p.click('#focus .go')
      await p.waitForSelector('#matches .file')
      console.log('Pinned remote shard',candidate.repo)
    }
    assert.deepEqual(errors,[])
    await p.close()
  }
}finally{await browser.close()}
