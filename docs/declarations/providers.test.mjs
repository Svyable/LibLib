// SPDX-License-Identifier: 0BSD
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {externalLinks} from "./providers.mjs";
const html=readFileSync(new URL("./providers.html",import.meta.url),"utf8");
const search=readFileSync(new URL("../search/index.html",import.meta.url),"utf8");
test("gateway preserves distinct provider evidence, explicit limitations and existing search entry",()=>{
 for(const id of ["papers","traces","archive","discovery","works","provider-form","provider-status","provider-consent"])assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(search,/href="\.\.\/declarations\/providers\.html">Evidence sources/);
 assert.match(html,/2,000 archived rows · 898 with nonempty premise annotations/);
 assert.match(html,/Live LeanDojo-v2 unavailable/);
 assert.match(html,/1,102 rows without a nonempty premise annotation are not evidence of no dependencies/);
 for(const id of ["trace-archive","trace-viewer","trace-native"])assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(html,/Raw trace · definition simplification/);
 assert.match(html,/Viewer trace · definition unfold/);
 assert.match(html,/one relationship, two occurrences/);
 assert.match(html,/Source lines 134, 136/);
 assert.match(html,/Unproven/);assert.match(html,/Exact ref/);
 assert.match(html,/HTTP 530 probe/);assert.match(html,/no independent kernel replay/i);
 assert.match(html,/2 provider observations · 1 DOI/);
 assert.match(html,/1 DataCite observation · 1 DOI/);
 assert.match(html,/Nothing is sent by LibLib/);
});
test("user-operated bounded provider links have exact origins, no automatic query and validation",()=>{
 assert.throws(()=>externalLinks("loogle","Nat.add_comm",false));
 assert.throws(()=>externalLinks("leanexplore","",true));
 const l=externalLinks("loogle",'Nat.add_comm,"synthetic"',true);
 assert.equal(l.length,1);assert.equal(new URL(l[0].href).origin,"https://loogle.lean-lang.org");
 assert.equal(new URL(l[0].href).searchParams.get("q"),'Nat.add_comm,"synthetic"');
 const e=externalLinks("leanexplore","a synthetic public example",true);
 assert.equal(e.length,2);assert.equal(new URL(e[0].href).pathname,"/api/v2/search");assert.equal(new URL(e[0].href).searchParams.get("limit"),"5");
 assert.equal(new URL(e[1].href).search,"");
});
