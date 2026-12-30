// SPDX-License-Identifier: 0BSD
import assert from "node:assert/strict";
import {chromium} from "playwright";
const base=process.env.LIBLIB_BROWSER_URL??"http://127.0.0.1:4173";
const browser=await chromium.launch({headless:true});
try {
 for(const width of [320,390,1280]){
  const page=await browser.newPage({viewport:{width,height:850},isMobile:width<500,hasTouch:width<500});
  const errors=[],external=[];page.on("pageerror",e=>errors.push(e.message));page.on("request",r=>{if(!r.url().startsWith(base+"/"))external.push(r.url())});
  await page.goto(base+"/contributions/");
  await page.waitForFunction(()=>document.querySelector("#visible").textContent.includes("9 of 9"));
  assert.match(await page.locator("#syntheticNotice").innerText(),/Synthetic example only/);
  assert.equal(await page.locator(".contribution-card").count(),9);
  await page.selectOption("#evidence","kernel-replay");assert.equal(await page.locator(".contribution-card").count(),1);
  assert.equal(await page.locator(".contribution-card").getAttribute("data-id"),"formal-certificate");
  await page.selectOption("#resolution","cleared");assert.equal(await page.locator(".contribution-card").count(),0);
  await page.click("#reset");
  await page.fill("#search","local:teacher-e");assert.equal(await page.locator(".contribution-card").getAttribute("data-id"),"plain-language-guide");
  await page.focus("#reset");await page.keyboard.press("Enter");assert.equal(await page.locator(".contribution-card").count(),9);
  assert.equal(await page.evaluate(()=>document.activeElement.id),"reset");
  const a=page.locator('[data-id="field-discovery"]');
  await a.locator("summary").click();
  assert.match(await a.innerText(),/source review · supported · self/);
  assert.match(await a.innerText(),/independent supported/);
  assert.match(await a.innerText(),/Synthetic locator \(not clickable\)/);
  assert.equal(await a.locator('a[href*="example.invalid"]').count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.clientWidth),width);
  assert((await page.evaluate(()=>document.documentElement.scrollWidth))<=width+1);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  await page.close();console.log("PASS illustrative knowledge ledger at "+width+"px");
 }
}finally{await browser.close()}
