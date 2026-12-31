// SPDX-License-Identifier: 0BSD
// Run after starting the existing static docs test server on 127.0.0.1:4173.
import {chromium} from "playwright";
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
execFileSync(process.execPath,["--test","scripts/continuations.test.mjs"],{stdio:"inherit"});
const base="http://127.0.0.1:4173/",browser=await chromium.launch();
try{for(const width of [320,390,1280]){
 const page=await browser.newPage({viewport:{width,height:900}});const outgoing=[],errors=[];
 // Protect providers from test traffic: do not click prepared external links.
 await page.route("**/*",r=>{if(r.request().url().startsWith(base))return r.continue();outgoing.push(r.request().url());return r.abort()});
 await page.goto(base+"search/");
 await page.getByRole("link",{name:"Evidence sources",exact:true}).click();
 await page.getByRole("heading",{name:"Five ways to find the evidence."}).waitFor();
 page.on("pageerror",e=>errors.push(e.message));
 assert.equal(new URL(page.url()).pathname,"/declarations/providers.html");
 for(const id of ["papers","traces","archive","discovery","works"])assert.equal(await page.locator("#"+id).count(),1);
 for(const id of ["trace-archive","trace-viewer","trace-native"])assert.equal(await page.locator("#"+id).count(),1);
 assert.match(await page.locator("#trace-archive").textContent(),/2,000 archived rows · 898 with nonempty premise annotations/);
 assert.match(await page.locator("#trace-archive").textContent(),/Live LeanDojo-v2 unavailable/);
 assert.equal(await page.locator("#trace-native li").count(),1);
 assert.match(await page.locator("#trace-native li").textContent(),/Source lines 134, 136/);
 const query=page.locator("#provider-query"),consent=page.locator("#provider-consent"),links=page.locator("#provider-links"),go=page.getByRole("button",{name:"Prepare direct link"});
 await query.fill("Nat.add_comm");await go.click();assert.equal(await links.isHidden(),true);
 await consent.focus();await page.keyboard.press("Space");assert.equal(await consent.isChecked(),true);
 await go.click();assert.equal(await links.isVisible(),true);
 const a=links.getByRole("link",{name:"Open Loogle results ↗"});assert.equal(new URL(await a.getAttribute("href")).searchParams.get("q"),"Nat.add_comm");assert.equal(await a.getAttribute("rel"),"noopener noreferrer");
 await query.fill("Nat.mul_comm");assert.equal(await consent.isChecked(),false);assert.equal(await links.isHidden(),true);
 await page.locator("#provider-choice").selectOption("leanexplore");await consent.check();await go.click();
 const api=links.getByRole("link",{name:"Open LeanExplore API response ↗"});assert.equal(new URL(await api.getAttribute("href")).searchParams.get("limit"),"5");
 assert.match(await page.locator("#provider-status").textContent(),/No request was made/);
 assert.equal(await page.getByRole("heading",{name:"Declaration discovery"}).count(),1);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.deepEqual(outgoing,[]);assert.deepEqual(errors,[]);
 await page.getByRole("link",{name:"PR continuation & estate evidence"}).click();
 await page.getByText("12 dated source continuation pairs · 49 sampled PRs · 5 distinct matched source receipts",{exact:false}).waitFor();
 await page.locator("#query").fill("#2029");assert.match(await page.locator("#pair-count").textContent(),/1 of 12/);
 assert.equal(await page.locator("#pair-list").getByRole("link",{name:"matheconlib/matheconlib#2029",exact:true}).count(),1);
 await page.locator("#query").fill("no-such-pair");assert.match(await page.locator("#pair-count").textContent(),/0 of 12/);
 await page.locator("#cohort").selectOption("Svyable/desk");assert.equal(await page.locator("#estate-list article").count(),24);
 assert.match(await page.locator("#cohorts").textContent(),/No check returned: 24/);
 assert.equal(await page.locator("#receipt-physlib-3").getByRole("link",{name:"Svyable/physlib#3",exact:true}).count(),1);
 assert.match(await page.locator("#receipt-physlib-3").textContent(),/not fresh transitive/);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.route("**/continuations.json",r=>r.fulfill({status:200,contentType:"application/json",body:"{}"}));await page.reload();await page.getByText("PR continuation evidence unavailable. No counts or verification status inferred.",{exact:true}).waitFor();
 assert.equal(await page.locator("#pair-list article").count(),0);assert.deepEqual(outgoing,[]);assert.deepEqual(errors,[]);
 console.log("Gateway entry, consent, prepared links, no provider traffic, responsive width "+width+" passed");
 await page.close();
}}finally{await browser.close()}
