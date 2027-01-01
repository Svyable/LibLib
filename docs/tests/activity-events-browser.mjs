// SPDX-License-Identifier: 0BSD
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const base='http://127.0.0.1:4173/';
const d={at:'2026-12-30T00:00:00Z',primary:100,complete:1,sources:1,index:[[129682319,'Svyable',1,1,0,0]],directory:[]};
const sv={id:129682319,login:'Svyable',main:1,fork:1,world:[],credit:0,merges:[['2026-12-29','matheconlib/matheconlib',2000,false],['2026-12-25','Svyable/matheconlib',1,true]],contributions:[]};
const browser=await chromium.launch();
try{for(const width of [320,390,1280]){
 const p=await browser.newPage({viewport:{width,height:900}});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/profiles/index.json',r=>r.fulfill({json:d}));
 await p.route('**/profiles/svyable.json',r=>r.fulfill({json:sv}));
 await p.goto(base+'profiles/?id=129682319');
 await p.waitForSelector('#observed-activity article');
 assert.equal(await p.innerText('h1'),'Svyable');
 assert.match(await p.innerText('#observed-activity'),/Partial observation/);
 assert.match(await p.innerText('#observed-activity'),/Unknown \(none\)/);
 assert.equal(await p.locator('#plot button:enabled').count(),1);
 await p.selectOption('select[aria-label="Observed activity type"]','PR review');
 assert.equal(await p.locator('#observed-activity section').first().locator('article').count(),4);
 assert.match(await p.innerText('#observed-activity section:first-of-type'),/Work author: kajitetsuya/);
 assert.equal(await p.locator('#observed-activity section').first().locator('a[href="https://github.com/matheconlib/matheconlib/pull/1748#pullrequestreview-6530265461"]').count(),1);
 await p.selectOption('select[aria-label="Observed activity type"]','Issue closed');
 assert.match(await p.innerText('#observed-activity'),/outside scope is unknown/);
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'profile overflow '+width);
 await p.getByRole('link',{name:'Contribution graph',exact:true}).click();
 await p.waitForSelector('#subject option[value="gh:129682319"]',{state:'attached'});
 assert.equal(await p.inputValue('#subject'),'gh:129682319');
 assert.equal(await p.inputValue('#lane'),'');
 await p.goto(base+'contribution-graph/?login=zianyan233');
 await p.waitForSelector('#subject option[value="gh:98733450"]',{state:'attached'});
 assert.equal(await p.inputValue('#subject'),'gh:98733450');
 await p.goto(base+'contribution-graph/?id=999999999999');
 await p.getByText('Requested account is outside this bounded graph; no relationships inferred.').waitFor();
 assert.equal(await p.locator('.graph-hub').count(),0);
 assert.deepEqual(errors,[]);
 console.log('Activity profile, actor filters, graph deep routes and mobile fit passed',width);
 await p.close();
}}finally{await browser.close()}
