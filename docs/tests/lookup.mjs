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
 for(const url of ['?Sven%20Hardy%20Benson','?q=Sven%20Hardy%20Benson']){
  await page.goto(base+'/lookup/'+url)
  await page.getByRole('link',{name:'Open contributor profile'}).waitFor()
  assert.equal(await page.getByRole('link',{name:'Open contributor profile'}).getAttribute('href'),'../profiles/?id=129682319')
  await page.locator('#status').filter({hasText:'Related source receipts'}).waitFor()
  assert.ok(await page.locator('#identityResults').getByText('Sven Hardy Benson',{exact:true}).count())
  const bo=page.locator('#matches .receipt').filter({hasText:'matheconlib/matheconlib #774'}).first()
  assert.match(await bo.innerText(),/PR author bocowgill/)
  assert.match(await bo.locator('.match-reasons').innerText(),/Source-file listed author name text match/)
  assert.ok(!(await bo.locator('.match-reasons').innerText()).includes('PR author account match'))
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
 }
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
 console.log(width+'px: bare and named full-name URLs, PR actor vs source-file credit, direct profile, exact declaration/history/private replacement, detail expansion and bounded no-match pass')
 await page.close()
}
 const identities=await browser.newPage({viewport:{width:390,height:844}})
 // Read the same generated directory used by the actual page, not a hard-coded sample.
 const response=await identities.request.get(base+'/profiles/index.json')
 assert.ok(response.ok())
 const directory=await response.json()
 const sample=directory.index.find(r=>{
  const h=r[1].toLowerCase()
  return !['svyable','bocowgill'].includes(h)&&directory.index.filter(a=>a[1].toLowerCase()===h).length===1&&
   !directory.directory.some(g=>g[0].toLowerCase()===h&&g[6]!==r[0])
 })
 assert.ok(sample)
 for(const [q,id] of [['Sven Benson',129682319],['@Svyable',129682319],['129682319',129682319],['bocowgill',1121490],[sample[1],sample[0]]]){
  await identities.goto(base+'/lookup/?q='+encodeURIComponent(q))
  const a=identities.getByRole('link',{name:'Open contributor profile'})
  await a.waitFor()
  assert.equal(await a.getAttribute('href'),'../profiles/?id='+id)
 }
 for(const q of ['000129682319','9007199254740992']){
  await identities.goto(base+'/lookup/?q='+q)
  await identities.locator('#identityStatus').filter({hasText:'Invalid numeric GitHub ID'}).waitFor()
  assert.equal(await identities.getByRole('link',{name:'Open contributor profile'}).count(),0)
 }
 await identities.goto(base+'/lookup/?q=absent_demo_zzzz')
 await identities.locator('#identityStatus').filter({hasText:'No exact identity match'}).waitFor()
 await identities.close()
 const ambiguous=await browser.newPage({viewport:{width:390,height:844}})
 // Explicitly synthetic interception to exercise an alias collision without publishing one.
 await ambiguous.route('**/profiles/index.json',r=>r.fulfill({json:{version:3,accounts:2,matched:0,index:[[1,'fixture-a'],[2,'fixture-b']],directory:[]}}))
 await ambiguous.route('**/profiles/name-aliases.json',r=>r.fulfill({json:{schema:1,entries:[1,2].map((id,i)=>({id,login:'fixture-'+(i?'b':'a'),name:'Synthetic collision witness',basis:'user-confirmed public display name',source:{label:'Test fixture',url:'https://github.com/fixture-'+(i?'b':'a')}}))}}))
 await ambiguous.goto(base+'/lookup/?q=Synthetic%20collision%20witness')
 await ambiguous.locator('#identityStatus').filter({hasText:'Multiple exact identity records'}).waitFor()
 assert.equal(await ambiguous.locator('.identity-card').count(),2)
 assert.equal(await ambiguous.getByRole('link',{name:'Open contributor profile'}).count(),0)
 await ambiguous.close()
 const missing=await browser.newPage({viewport:{width:390,height:844}})
 await missing.route('**/profiles/index.json',r=>r.fulfill({status:503,body:'unavailable'}))
 await missing.goto(base+'/lookup/?q=Sven%20Hardy%20Benson')
 await missing.locator('#identityStatus').filter({hasText:'Profile directory or public-name alias data unavailable'}).waitFor()
 await missing.locator('#status').filter({hasText:'Related source receipts'}).waitFor()
 assert.equal(await missing.getByRole('link',{name:'Open contributor profile'}).count(),0)
 assert.ok(await missing.getByRole('link',{name:'Search contributor profiles'}).count())
 await missing.close()
 console.log('LIBLIB_LOOKUP_IDENTITY_PASS generated profile index, explicit names, @handle, ID, Bo and additional observed account, synthetic ambiguity, malformed/unknown/unavailable controls')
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
