// SPDX-License-Identifier: 0BSD
import test from 'node:test';
import assert from 'node:assert/strict';
import {searchURL,normalizeHits,sourceLink,validateDetail,validateFile,syntaxStatus,reuseMatches,readAPI} from '../docs/declarations/model.mjs';
import {readFileSync} from 'node:fs';
const {response,detail,file}=JSON.parse(readFileSync('docs/tests/declaration-fixture.json','utf8'));
const h=response.hits[0],pin=h.head_sha;
test('query, filters, pin and no upstream',()=>{const u=searchURL({q:'|- _ = _',repo:h.repo,commit:pin,sorryFree:false});assert.equal(u.searchParams.get('commit_sha'),pin);assert.equal(u.searchParams.get('include_upstream'),'false');assert.equal(u.searchParams.get('sorry_free'),'false');assert.throws(()=>searchURL({q:'x',commit:'main'}))});
test('exact immutable source and fail closed for path traversal',()=>{assert.match(sourceLink(h),/#L94$/);assert.throws(()=>sourceLink({...h,path:'../bad.lean'}));assert.equal(normalizeHits({...response,hits:[h,{...h,head_sha:null},{...h,repo:'x/y'}]},{repo:h.repo}).omitted,2)});
test('detail refuses mismatched identity and incomplete header',()=>{assert.equal(validateDetail(detail,h).elaborated_type,null);assert.throws(()=>validateDetail({...detail,snapshot_id:'changed'},h));assert.throws(()=>validateDetail({...detail,header_status:'uncertain'},h))});
test('module cursor pin and honest status',()=>{assert.equal(validateFile(file,h).truncated,true);assert.throws(()=>validateFile({...file,head_sha:'a'.repeat(40)},h));assert.throws(()=>validateFile({...file,next_cursor:null},h));assert.equal(syntaxStatus({sorry_free:true,sorry_scan_scope:'unavailable'}),'Syntax scan unavailable');assert.match(syntaxStatus(h),/indexed syntax window/)});
test('provider rate and snapshot failures',async()=>{await assert.rejects(readAPI('https://api.gigalean.org/api/v1/decl',{fetcher:async()=>new Response('{}',{status:429})}),/rate limit/);await assert.rejects(readAPI('https://api.gigalean.org/api/v1/decl',{fetcher:async()=>new Response('{}',{status:409})}),/snapshot changed/)});
test('related same-name evidence remains historical when pin differs',()=>{let pilot=JSON.parse(readFileSync('docs/reuse/pilot.json','utf8'));const rows=reuseMatches(pilot,h);assert.equal(rows.length,1);assert.equal(rows[0].client.number,1451);assert.equal(rows[0].exactPin,false);assert.equal(reuseMatches(pilot,{...h,repo:'other/repo'}).length,0)});
