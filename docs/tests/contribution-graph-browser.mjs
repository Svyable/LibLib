// SPDX-License-Identifier: 0BSD
import assert from "node:assert/strict";
import {chromium} from "playwright";
const base=process.env.LIBLIB_BROWSER_URL??"http://127.0.0.1:4173",browser=await chromium.launch({headless:true});
try{
for(const width of [320,390,1280]){
 const p=await browser.newPage({viewport:{width,height:850},isMobile:width<500,hasTouch:width<500});
 const errors=[];p.on("pageerror",e=>errors.push(e.message));
 await p.goto(base+"/contribution-graph/");
 await p.waitForFunction(()=>document.querySelector("#visible").textContent.includes("relationship receipts"));
 assert.equal(await p.locator(".profile-tile").count(),3);
 assert.match(await p.locator(".profile-tile").last().innerText(),/Activity unknown/);
 await p.selectOption("#subject","gh:98733450");
 await p.selectOption("#lane","");
 await p.selectOption("#relation","native-use");
 assert.match(await p.locator("#visible").innerText(),/^0 relationship receipts/);
 await p.selectOption("#relation","review-adoption");
 assert.equal(await p.locator(".relation-card").count(),1);
 await p.locator(".relation-card button").click();
 assert.match(await p.locator("#drawerBody").innerText(),/explicitly adopted review suggestion/);
 assert.equal(await p.locator('#drawerBody a[href*="pullrequestreview-6557932934"]').count(),1);
 await p.click("#closeDrawer");
 await p.selectOption("#subject","gh:1121490");await p.selectOption("#relation","pr-merged");
 await p.locator(".relation-card button").click();
 const detail=await p.locator("#drawerBody").innerText();
 assert.match(detail,/Event actor\s+Bo Cowgill/);assert.match(detail,/Work's author account\s+Tetsuya/);
 await p.click("#closeDrawer");
 await p.selectOption("#relation","fork-lineage");
 await p.locator(".relation-card button").click();
 assert.match(await p.locator("#drawerBody").innerText(),/Ahead \/ behind\s+0 \/ 3978/);
 await p.click("#closeDrawer");
 await p.focus("#reset");await p.keyboard.press("Enter");
 assert.match(await p.locator("#visible").innerText(),/^103 relationship receipts/);
 assert.equal(await p.evaluate(()=>document.activeElement.id),"reset");
 await p.selectOption("#relation","review-adoption");
 const node=p.locator("#graph .graph-node").first();await node.focus();await p.keyboard.press("Enter");
 assert.match(await p.locator("#focusState").innerText(),/Focused node/);
 await p.click("#clearFocus");
 assert.equal(await p.evaluate(()=>document.documentElement.clientWidth),width);
 assert((await p.evaluate(()=>document.documentElement.scrollWidth))<=width+1);
 assert.deepEqual(errors,[]);
 await p.close();console.log("PASS contribution hypergraph at "+width+"px");
}
}finally{await browser.close()}
