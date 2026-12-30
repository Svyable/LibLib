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
 await page.goto(base+'/lookup/?q=eq_mul_of_superadditive')
 const comparison=page.locator('#routes a[href="../declarations/compare.html?q=eq_mul_of_superadditive"]')
 await comparison.waitFor();assert.match(await comparison.innerText(),/Compare declaration names/);await comparison.click()
 await page.waitForURL(base+'/declarations/compare.html?q=eq_mul_of_superadditive')
 await page.locator('#fixture-status').filter({hasText:'2 selected source headers'}).waitFor()
 assert.equal(await page.locator('.fixture-card').count(),2)
 assert.match(await page.locator('.fixture-card').first().innerText(),/one_lt : 1 < r/)
 assert.match(await page.locator('.fixture-card').last().innerText(),/∃ᶠ r in atTop/)
 assert.match(await page.locator('.fixture-card').first().getByRole('link',{name:'Pinned source ↗'}).getAttribute('href'),/9924a353.*#L14-L16$/)
 assert.match(await page.locator('.fixture-card').last().getByRole('link',{name:'Pinned source ↗'}).getAttribute('href'),/6b1a33c1.*#L114-L116$/)
 await page.locator('.fixture-card summary').first().click()
 assert.match(await page.locator('.fixture-card').first().innerText(),/import ForMathlib.Compatibility02.Lemmas/)
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
 let requests=0;
 await page.route(/^https:\/\/api\.gigalean\.org\/api\/v1\/typesearch\?/,r=>{requests++;return r.fulfill({status:403,headers:{'Access-Control-Allow-Origin':'*'},body:'unavailable'})});
 assert.equal(requests,0);
 await page.getByRole('button',{name:'Compare live with GigaLean'}).click()
 await page.locator('#live-status').filter({hasText:'Live coverage unknown'}).waitFor()
 assert.equal(requests,1);assert.equal(await page.locator('.live-card').count(),0);assert.equal(await page.locator('.fixture-card').count(),2)
 if(width===390){
  // Synthetic provider interception exercises live comparison and exact-header protocol, not live data.
  const fixture=await (await page.request.get(base+'/declarations/compare-fixture.json')).json()
  const hits=fixture.rows.map(r=>({name:r.name,repo:r.repo,head_sha:r.commit,path:r.path,line:r.line,kind:r.kind,type_sig:r.header,lean_toolchain:r.leanToolchain,decl_id:r.repo+':mock',source:'gigalean_decls',pinned:true,is_private:false,snapshot_id:'synthetic-compare'}))
  await page.unroute(/^https:\/\/api\.gigalean\.org\/api\/v1\/typesearch\?/)
  await page.route(/^https:\/\/api\.gigalean\.org\/api\/v1\/typesearch\?/,r=>r.fulfill({json:{snapshot_id:'synthetic-compare',hits,count:2,index_stats:{built_at_utc:fixture.observedAt}},headers:{'Access-Control-Allow-Origin':'*'}}))
  await page.route(/^https:\/\/api\.gigalean\.org\/api\/v1\/decl\?/,r=>{const h=hits.find(x=>x.decl_id===new URL(r.request().url()).searchParams.get('decl_id'));return r.fulfill({json:{...h,ok:true,header_status:'complete',source_header:h.type_sig,elaborated_type:null},headers:{'Access-Control-Allow-Origin':'*'}})})
  await page.getByRole('button',{name:'Compare live with GigaLean'}).click()
  await page.locator('#live-status').filter({hasText:'2 exact pinned source matches'}).waitFor()
  assert.equal(await page.locator('.live-card').count(),2);assert.match(await page.locator('#live-results').innerText(),/2 distinct repositories/)
  await page.locator('.live-card').first().getByRole('button',{name:'Inspect exact header'}).click()
  await page.locator('.compare-detail').filter({hasText:'Complete provider source header'}).waitFor()
  assert.match(await page.locator('.compare-detail').first().innerText(),/one_lt : 1 < r/)
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
 }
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
