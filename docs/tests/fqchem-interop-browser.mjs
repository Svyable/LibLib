// SPDX-License-Identifier: 0BSD
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const root=process.env.FQCHEM_TEST_URL||'http://127.0.0.1:4173/';
const browser=await chromium.launch();
try{
 for(const width of [320,390,1280]){
  const page=await browser.newPage({viewport:{width,height:900}}),errors=[];
  page.on('pageerror',e=>{if(new URL(page.url()).pathname.endsWith('/bridges/fqchem/'))errors.push(e.message)});
  await page.goto(root+'bridges/',{waitUntil:'domcontentloaded'});
  await page.getByRole('link',{name:'FQChem theorem atlas interop →',exact:true}).click();
  await page.locator('#scope').filter({hasText:'10 selected source declarations'}).waitFor();
  assert.equal(await page.locator('#list a').count(),10);
  assert.equal(await page.locator('#targets .red-target').count(),2);
  assert.match(await page.locator('#coverage').innerText(),/1,801 direct \/ 172 via/);
  assert.match(await page.locator('#pins').innerText(),/paper coverage job skipped/);
  await page.locator('#q').fill('meanFailure');
  assert.equal(await page.locator('#list a').count(),1);assert.match(await page.locator('#detail').innerText(),/Through local definitions\/helpers/i);
  assert.equal(await page.locator('#detail .edge-list li').count(),4);
  await page.locator('#q').fill('');await page.locator('#boundary').selectOption('external');
  assert.equal(await page.locator('#list a').count(),1);assert.match(await page.locator('#detail').innerText(),/not an independently verified adoption receipt/);
  assert.ok(await page.getByRole('link',{name:'Original atlas target ↗'}).first().getAttribute('href').then(x=>x.includes('#paper/')));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow at '+width);
  assert.equal(errors.length,0,errors.join('\n'));
  await page.close();console.log('PASS '+width+'px FQChem source navigation, direct/via inspector, red claims and responsive layout');
 }
}finally{await browser.close()}
