// SPDX-License-Identifier: 0BSD
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const data=JSON.parse(readFileSync('docs/frontier/index.json','utf8'))
assert(data.projects.length>=15)
assert(data.paperIDs>1000 && data.targetCount>100 && data.observed.gap>0)
const browser=await chromium.launch()
try{
  for(const width of [390,1280]){
    const p=await browser.newPage({viewport:{width,height:900}})
    const errors=[]
    p.setDefaultTimeout(30000)
    p.on('pageerror',e=>errors.push(e.message))
    const fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+p.url())
    const tab=async k=>{
      await p.click('[data-tab="'+k+'"]')
      await p.waitForSelector('#list article')
    }
    await p.goto('http://127.0.0.1:4173/frontier/')
    await p.waitForSelector('#list article')
    assert.equal(await p.locator('#projects .project').count(),data.projects.length)
    await fits()
    await p.locator('#projects button').first().click()
    await p.waitForSelector('#list a[href*="/blob/"]')
    assert(await p.inputValue('#repo'))
    await tab('proposals')
    await p.waitForSelector('#list a[href*="/pull/"]')
    await fits()
    await tab('catalogs')
    await p.selectOption('#audit','yes')
    await p.waitForSelector('#list .caution')
    await fits()
    await tab('papers')
    if(data.paperCoverage){const c=data.paperCoverage;assert.equal(c.acceptedRows,data.paperCount);assert.equal(c.sourceRows,c.acceptedRows+c.quarantinedRows+c.identicalDuplicateRows);assert.equal(c.quarantinedRows,c.malformedRows+c.conflictingRows);const scope=await p.locator('#scope').textContent();assert(scope.includes('Imported '+c.acceptedRows.toLocaleString('en-US')+' of '+c.sourceRows.toLocaleString('en-US')+' source rows'));assert.equal(scope.includes('Partial paper coverage'),c.quarantinedRows>0)}
    await p.fill('#q','arxiv')
    await p.click('#form button[type=submit]')
    await p.waitForSelector('#list a[href^="https://arxiv.org/abs/"]')
    await fits()
    await tab('targets')
    await p.selectOption('#now','gap')
    await p.waitForSelector('#list a:text("Rechecked source")')
    await fits()
    const [download]=await Promise.all([p.waitForEvent('download'),p.click('#download')])
    const saved=JSON.parse(readFileSync(await download.path(),'utf8'))
    assert(saved.records.length===data.observed.gap&&saved.records.every(t=>t.observed==='gap'))
    await p.goto(saved.view)
    await p.reload()
    await p.waitForSelector('#list article')
    assert.equal(await p.inputValue('#now'),'gap')
    assert.deepEqual(errors,[])
    await p.close()
  }
}finally{await browser.close()}
