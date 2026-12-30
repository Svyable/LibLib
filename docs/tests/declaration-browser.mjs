// SPDX-License-Identifier: 0BSD
import {chromium} from 'playwright';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {response,detail,file}=JSON.parse(readFileSync('docs/tests/declaration-fixture.json','utf8'));
const base='http://127.0.0.1:4173/',browser=await chromium.launch();
const d={at:'2026-12-30T00:00:00Z',primary:100,complete:1,sources:1,index:[[129682319,'Svyable',1,0,0,0]],directory:[]};
const sv={id:129682319,login:'Svyable',main:1,fork:0,world:[],credit:0,merges:[['2026-12-29','matheconlib/matheconlib',2000,false]],contributions:[]};
try{for(const width of [320,390,1280]){
 const p=await browser.newPage({viewport:{width,height:900}}),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(10000);
 let calls=[];
 await p.route('**/profiles/index.json',r=>r.fulfill({json:d}));await p.route('**/profiles/svyable.json',r=>r.fulfill({json:sv}));
 await p.route('https://api.gigalean.org/**',r=>{
   const u=new URL(r.request().url());calls.push(u);let data;
   if(u.pathname==='/api/v1/typesearch')data=response;
   if(u.pathname==='/api/v1/decl')data=detail;
   if(u.pathname==='/api/v1/decls')data=u.searchParams.has('cursor')?{...file,truncated:false,next_cursor:null}:file;
   return r.fulfill({json:data,headers:{'Access-Control-Allow-Origin':'*'}});
 });
 await p.goto(base+'profiles/?id=129682319');await p.getByRole('link',{name:'Explore a documented declaration'}).click();
 await p.waitForFunction(()=>document.getElementById('q')?.value==='"poisson_variance_eq"');assert.equal(await p.inputValue('#q'),'"poisson_variance_eq"');assert.equal(await p.inputValue('#repo'),'matheconlib/matheconlib');assert.equal(calls.length,0);
 await p.getByRole('button',{name:'Search GigaLean'}).click();await p.getByRole('button',{name:'Inspect exact header'}).waitFor();
 assert.equal(calls[0].searchParams.get('include_upstream'),'false');
 await p.getByRole('button',{name:'Inspect exact header'}).click();await p.locator('#header pre').waitFor();
 assert.match(await p.innerText('#header'),/Elaborated type unavailable/);
 await p.getByText('Historical source observation; this search pin differs.').waitFor();
 assert.match(await p.innerText('#reuse'),/#1451/);
 assert.equal(await p.locator('#receipt a[href$="#L94"]').count(),1);
 await p.getByRole('button',{name:'Browse same-pin module headers'}).click();await p.getByRole('button',{name:'Next module headers'}).click();await p.getByRole('button',{name:'Restart module headers'}).waitFor();
 assert.equal(calls.at(-1).searchParams.get('cursor'),'fixture-next');const overflow=await p.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,offenders:[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,10).map(e=>[e.tagName,e.id,e.className,e.getBoundingClientRect().width])}));assert(overflow.scroll<=overflow.width,'overflow '+JSON.stringify(overflow));
 await p.unroute('https://api.gigalean.org/**');await p.route('https://api.gigalean.org/**',r=>r.fulfill({status:429,body:'{}',headers:{'Access-Control-Allow-Origin':'*'}}));await p.getByRole('button',{name:'Search GigaLean'}).click();await p.getByText('Provider rate limit; please wait and retry. No live results inferred.').waitFor();assert.equal(await p.locator('#results article').count(),0);assert.deepEqual(errors,[]);
 console.log('Profile entry, exact header, cursor, source links, partial/error and responsive passed '+width);await p.close();
}}finally{await browser.close()}
