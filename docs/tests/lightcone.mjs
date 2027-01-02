// SPDX-License-Identifier: 0BSD
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.LIBLIB_TEST_BASE||'http://127.0.0.1:4173';
const browser=await chromium.launch({headless:true});
try{
 for(const [width,height] of [[320,640],[390,844],[1280,900]]){
  const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(base+'/lightcone/');
  await p.waitForFunction(()=>document.querySelector('#edgeCount').textContent==='59'&&!document.querySelector('#workspace').hidden);
  assert.equal(await p.locator('#bridgeCount').textContent(),'73');
  assert.equal(await p.locator('#originalCount').textContent(),'9');
  assert.equal(await p.locator('#l4Count').textContent(),'15');
  assert.equal(await p.locator('#l5Count').textContent(),'0');
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await p.locator('#q').fill('rate_spec');
  await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('2 matching relationships'));
  await p.locator('.candidate').filter({hasText:'rate_spec'}).first().click();
  assert.match(await p.locator('#details h3').first().textContent(),/rate_spec/);
  assert.equal(await p.locator('#graph .neighbor').count(),2);
  assert.match(await p.locator('#details .pin').first().textContent(),/[a-f0-9]{40}/);
  await p.locator('#zoomIn').click();assert.equal(await p.locator('#zoomValue').textContent(),'120%');
  await p.locator('#zoomOut').click();assert.equal(await p.locator('#zoomValue').textContent(),'100%');
  // Consumer selection and exact hash/URL survive a fresh document load.
  const neighbor=p.locator('#graph .neighbor').first();
  await neighbor.focus();await p.keyboard.press('Enter');
  assert.match(await p.locator('#details h3').first().textContent(),/rate_eq_bound_iff|plan_iff/);
  const saved=p.url(),symbol=await p.locator('#details h3').first().textContent();
  await p.goto(saved);await p.waitForFunction(s=>document.querySelector('#details h3')?.textContent===s,symbol);
  // Each evidence disclosure remains keyboard-operable and shows exact provenance.
  const receipt=p.locator('.evidence-card').first();
  await receipt.locator('summary').focus();await p.keyboard.press('Space');
  assert.ok(await receipt.evaluate(n=>n.open));
  assert.ok(await receipt.locator('a[href]').count()>=1);
  // MIT p-curvature is an associated family with challenge-level checks, not L4.
  await p.locator('#q').fill('p-curvature');await p.locator('#evidence').selectOption('bridge');
  await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('2 matching relationships'));
  assert.ok(await p.locator('#graph .neighbor.bridge').count()>=1);
  await p.locator('.evidence-card summary').first().click();
  assert.match(await p.locator('.evidence-card').first().textContent(),/may include indirect uses/);
  assert.match(await p.locator('.evidence-card').first().textContent(),/8\/8 checks passed/);
  await p.locator('#q').fill('');await p.locator('#evidence').selectOption('adoption');
  await p.waitForFunction(()=>!document.querySelector('#empty').hidden);
  assert.match(await p.locator('#status').textContent(),/0 matching relationships/);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.deepEqual(errors,[]);
  console.log(width+'px Lean Lightcone real route, exact counts, selection, source, zoom, keyboard, GLn and empty adoption gate PASS');
  await p.close();
 }
}finally{await browser.close()}
