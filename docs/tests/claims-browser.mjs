// SPDX-License-Identifier: 0BSD
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
const base='http://127.0.0.1:4173/'
// Reuse actual generated profile fixtures from the normal verification step.
// Pull requests outside that step's scope build no profiles: they start on the claim itself.
const hasProfiles=existsSync('docs/profiles/index.json')
// Exercise the complete-catalog join using exact historical source pins in a synthetic
// valid catalog shape; actual provider traversal has its separate test.
const rows=JSON.parse(readFileSync('docs/registrations/registrations.json','utf8')).entries
const ids=new Set(['PALOMAR-2026-12-08-000043','PALOMAR-2026-12-11-000027','PALOMAR-2026-12-08-000076'])
const entries=rows.filter(r=>ids.has(r.id)).map(r=>({...r,trust:'unknown',abbreviated:true,sourceOmitted:false,theoremNames:[],arxiv:[],msc:[]}))
assert.equal(entries.length,3)
const catalog={schemaVersion:1,coverage:'complete',status:'current',revision:1,release:'a'.repeat(64),reportedTotals:{results:entries.length,projects:entries.length},pages:1,fetchedAt:'2026-12-30T00:00:00Z',lastAttempt:'2026-12-30T00:00:00Z',entries}
const browser=await chromium.launch()
try{
  for(const width of [320,390,1280]){
    const page=await browser.newPage({viewport:{width,height:900}})
    page.setDefaultTimeout(15000)
    const errors=[],outbound=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',req=>{if(!req.url().startsWith(base))outbound.push(req.url())})
    const fits=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow at '+width+' '+page.url())
    const open=path=>page.goto(base+path)
    const count=async(sel,n)=>{await page.waitForFunction(([sel,n])=>document.querySelectorAll(sel).length===n,[sel,n])}
    if(hasProfiles){
      await open('profiles/?id=129682319&tab=claims')
      await page.locator('#content a[href*="claim=threshold"]').click()
    }else await open('claims/?problem=erdos-514&claim=threshold')
    await count('.selected .proof',2)
    assert.equal(await page.locator('.choices a').count(),8)
    assert.equal(await page.locator('.selected dt').count(),10)
    assert.match(await page.innerText('#detail'),/3\s+registrations/)
    await fits()
    await page.locator('.selected a[href*="declarations/"]').first().click()
    await page.locator('#claimMatches article a').first().waitFor()
    assert.match(await page.innerText('#claimMatches'),/least size of a fixed family/)
    await fits()
    await open('registrations/')
    await page.fill('#search','514')
    await count('#projects a[href*="claims/?problem=erdos-514"]',3)
    await page.route('**/registrations/catalog.json',r=>r.fulfill({status:503,body:'offline'}))
    await open('search/?tab=palomar&q=Erdos+514')
    await count('#rows a[href*="claims/?problem=erdos-514"]',3)
    await page.unroute('**/registrations/catalog.json')
    await page.route('**/registrations/catalog.json',r=>r.fulfill({json:{...catalog,entries:entries.map((x,i)=>i===0?{...x,source:null,sourceOmitted:true}:x)}}))
    await open('search/?tab=palomar&q=Erdos+514')
    await count('#rows a[href*="claims/?problem=erdos-514"]',2)
    await page.unroute('**/registrations/catalog.json')
    await page.route('**/registrations/catalog.json',r=>r.fulfill({json:catalog}))
    await open('search/?tab=palomar&q=Erdos+514')
    await count('#rows a[href*="claims/?problem=erdos-514"]',3)
    await open('search/?tab=palomar&q='+encodeURIComponent(entries[0].id))
    await count('#rows a[href*="claims/?problem=erdos-514"]',1)
    await open('search/?tab=palomar&q=Erdos+514')
    await count('#rows a[href*="claims/?problem=erdos-514"]',3)
    await page.locator('#rows a[href*="claims/?problem=erdos-514"]').first().click()
    await page.locator('.choices').waitFor()
    await page.selectOption('#collection','negative')
    await page.fill('#query','fixed finite prefixes')
    await page.getByText('Fixed finite prefixes cannot prove divergence',{exact:true}).waitFor()
    assert.equal(await page.locator('.selected').count(),0)
    await page.fill('#query','L260')
    await page.getByText('Read refutation ↗').waitFor()
    await fits()
    await open('claims/?collection=theory&problem=L21')
    await page.locator('#detail a[href*="problem=L20"]').click()
    await page.locator('#detail a[href*="problem=L21"]').waitFor()
    await open('claims/?problem=blackwell-compression&claim=deterministic')
    await page.getByText('Proof dependencies · 4 recorded calls').click()
    await count('.edge',4)
    await fits()
    await page.locator('.use a[href$="#L56"]').click({trial:true})
    await page.locator('.use a[href*="claim=garbling"]').click()
    assert.match(await page.innerText('.selected'),/MathEconLib.Decision/)
    await fits()
    await page.route('**/claims/erdos.json',r=>r.fulfill({status:503,body:'offline'}))
    await open('claims/?problem=erdos-514')
    await page.locator('#warning').filter({hasText:'unavailable'}).waitFor()
    assert.equal(await page.locator('.choices a').count(),8)
    assert.deepEqual(errors,[])
    assert.deepEqual(outbound,[])
    console.log('Claim links, source boundaries, dependencies and search passed',width)
    await page.close()
  }
}finally{await browser.close()}
