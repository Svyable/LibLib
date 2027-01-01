// SPDX-License-Identifier: 0BSD
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const root=process.env.FRESH_TEST_URL||'http://127.0.0.1:4173/';
const browser=await chromium.launch();
try {
  for(const width of [320,390,1280]){
    const page=await browser.newPage({viewport:{width,height:900}});
    const errors=[];
    page.on('pageerror',e=>{if(new URL(page.url()).pathname.endsWith('/census/fresh/'))errors.push(e.message)});
    await page.goto(root+'census/',{waitUntil:'domcontentloaded'});
    assert.equal(await page.getByRole('link',{name:'Fresh Lean & Impact →',exact:true}).getAttribute('href'),'fresh/');
    await page.getByRole('link',{name:'Fresh Lean & Impact →',exact:true}).click();
    await page.locator('#status').filter({hasText:'Audited pilot only'}).waitFor();
    assert.equal(new URL(page.url()).pathname,'/census/fresh/');
    assert.equal(await page.locator('#freshRepo .rank,#freshPeople .rank').count(),0);
    assert.equal(await page.locator('#freshRepo .empty,#freshPeople .empty').count(),2);
    assert.match(await page.locator('#impactRepo').innerText(),/matheconlib\/matheconlib/);
    assert.match(await page.locator('#impactPeople').innerText(),/Svyable/);
    assert.equal(await page.locator('#impactRepo .rank,#impactPeople .rank').count(),2);
    assert.equal(await page.locator('#coverage .coverage').count(),10);
    assert.equal(await page.locator('#branches .coverage').count(),4);
    assert.match(await page.locator('#status').innerText(),/3 adapted receipts separate · 6 original impact edges withheld/);
    assert.equal(await page.locator('#impactRepo .stat').filter({hasText:'Original verified edges'}).locator('strong').textContent(),'9');
    assert.equal(await page.locator('#impactPeople .stat').filter({hasText:'Original verified edges'}).locator('strong').textContent(),'3');
    assert.equal(await page.locator('#impactRepo .stat').filter({hasText:'Merged consumers'}).locator('strong').textContent(),'0');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Fresh page overflow at '+width);
    await page.locator('#impactRepo summary').press('Enter');
    assert.equal(await page.locator('#impactRepo details').getAttribute('open'),'');
    assert.ok((await page.locator('#impactRepo details a').count())>=18);
    assert.equal(errors.length,0,errors.join('\n'));
    await page.goto(root+'census/surge/',{waitUntil:'domcontentloaded'});
    assert.equal(await page.getByRole('link',{name:'Fresh Lean & Impact',exact:true}).getAttribute('href'),'../fresh/');
    await page.getByRole('link',{name:'Fresh Lean & Impact',exact:true}).click();
    await page.locator('#status').filter({hasText:'Audited pilot only'}).waitFor();
    assert.equal(new URL(page.url()).pathname,'/census/fresh/');
    console.log('PASS '+width+'px census and surge links, four boards, exact scopes, keyboard and layout');
    await page.close();
  }
}finally{await browser.close()}
