// SPDX-License-Identifier: 0BSD
import test from 'node:test';
import assert from 'node:assert/strict';
import {planActivity} from './contribution-event-scope.mjs';
const MEL='matheconlib/matheconlib',math='leanprover-community/mathlib4',phys='leanprover-community/physlib',fc='google-deepmind/formal-conjectures',chem='FormalChem/FormalChem',cs='leanprover/cslib';
const reg={libraries:[cs,'x/other',chem,fc,phys,math,MEL,'MATHECONLIB/MATHECONLIB'].map(repo=>({repo}))};
const opts={initialSince:'2026-12-30T00:00:00Z',at:'2026-12-30T12:00:00Z',maxRepos:6,maxRequests:120};
const checkpoint=(repo,complete=false,time='2026-12-30T10:00:00Z')=>({repository:{slug:repo,id:1},runs:[{at:time,complete}],watermark:complete?time:null});
test('priority inventory only; normalize duplicate slugs',()=>{const p=planActivity(reg,[],opts);assert.equal(p.tracked,7);assert.equal(p.totalRequestCap,120);assert.deepEqual(p.plans.map(r=>r.repoSlug),[MEL,math,phys,fc,chem,cs])});
test('partial scope rotates without pretending complete',()=>{let p=planActivity(reg,[checkpoint(MEL)],{...opts,maxRepos:1,maxRequests:20});assert.equal(p.plans[0].repoSlug,math);assert.equal(p.visited,1);assert.equal(p.plans[0].priorWatermark,null)});
test('revisit least recent attempted after first sweep, including partial',()=>{let c=[MEL,math,phys,fc,chem,cs,'x/other'].map((s,i)=>checkpoint(s,i!==0,'2026-12-30T10:00:0'+i+'Z'));let p=planActivity(reg,c,{...opts,maxRepos:2,maxRequests:40});assert.deepEqual(p.plans.map(x=>x.repoSlug),[MEL,math]);assert.equal(p.plans[0].priorWatermark,null);assert.equal(p.plans[1].priorWatermark,c[1].watermark)});
test('request cap and invalid watermark fail closed',()=>{assert.equal(planActivity(reg,[],{...opts,maxRequests:19}).plans.length,0);assert.throws(()=>planActivity(reg,[{...checkpoint(MEL),watermark:opts.at}],opts),/watermark/)});
