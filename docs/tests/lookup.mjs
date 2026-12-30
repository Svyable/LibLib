// SPDX-License-Identifier: 0BSD
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
export async function runLookupTests(browser,base){
for(const width of [320,390,1280]){
 const page=await browser.newPage({viewport:{width,height:900}})
 const errors=[];page.on('pageerror',error=>errors.push(error.message))
 await page.goto(base+'/')
 const entry=page.getByRole('link',{name:'Universal lookup',exact:true})
 assert.equal(await entry.getAttribute('href'),'./lookup/')
 await entry.click();await page.waitForURL(base+'/lookup/')
 await page.locator('#status').filter({hasText:'14 selected headers'}).waitFor()
 await page.goto(base+'/lookup/?Svyable')
 await page.getByRole('link',{name:'Open contributor profile'}).waitFor()
 assert.ok((await page.getByRole('link',{name:'Open contributor profile'}).getAttribute('href')).includes('129682319'))
 await page.locator('#status').filter({hasText:'14 selected headers'}).waitFor()
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
 await page.locator('#q').fill('exists_bottomMass_cutoff')
 await page.getByRole('button',{name:'Find',exact:true}).click()
 await page.locator('#status').filter({hasText:'Multiple exact-name source receipts'}).waitFor()
 assert.equal(await page.locator('.receipt').count(),3)
 assert.equal(await page.locator('.receipt .resolution').count(),2)
 assert.ok((await page.locator('#matches').innerText()).includes('Private helper · not exported'))
 assert.ok((await page.locator('#matches').innerText()).includes('matheconlib/matheconlib #774'))
 assert.ok((await page.locator('#matches').innerText()).includes('Svyable/matheconlib #367'))
 const hrefs=await page.getByRole('link',{name:'Pinned source ↗'}).evaluateAll(a=>a.map(x=>x.href))
 assert.ok(hrefs.some(x=>x.includes('67b3ff7b9d7663f47fced1db6f9bc2abebaed975')))
 assert.ok(hrefs.some(x=>x.includes('b0ed71c7acbc7b74c57f9998509357d8e6f3b4fe')))
 await page.getByText('Exact receipt identifiers').first().click()
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
 assert.ok(page.url().endsWith('?q=exists_bottomMass_cutoff'))
 await page.goto(base+'/lookup/?q=absent_demo_zzzz')
 await page.locator('#status').filter({hasText:'No matching source header'}).waitFor()
 assert.equal(await page.locator('.receipt').count(),0)
 assert.deepEqual(errors,[])
 console.log(width+'px: bare URL, direct profile, exact collision/history/private replacement, detail expansion and bounded no-match pass')
 await page.close()
}
 const failed=await browser.newPage({viewport:{width:390,height:844}})
 await failed.route('**/lookup/pending.json',r=>r.fulfill({status:503,body:'unavailable'}))
 await failed.goto(base+'/lookup/?q=exists_bottomMass_cutoff')
 await failed.locator('#status').filter({hasText:'Pending snapshot unavailable'}).waitFor()
 assert.equal(await failed.locator('.receipt').count(),0)
 assert.ok(await failed.getByRole('link',{name:'Search declarations'}).count())
 await failed.close()
 console.log('LIBLIB_LOOKUP_ENTRYPOINT_PASS home nav, 320/390/1280, historical/private source receipts and unavailable-snapshot refusal')
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const browser=await chromium.launch({headless:true})
 try{await runLookupTests(browser,process.env.BASE_URL||'http://127.0.0.1:4178')}
 finally{await browser.close()}
}
