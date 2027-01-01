// SPDX-License-Identifier: 0BSD
import test from "node:test";
import assert from "node:assert/strict";
import {collectActivity,projectActivity} from "./contribution-events.mjs";
const slug="fixture/repo",prefix="https://api.github.com/repos/"+slug,web="https://github.com/"+slug;
const a={id:1,login:"author",type:"User"},b={id:2,login:"closer",type:"User"},c={id:3,login:"reviewer",type:"User"};
const initial="2026-12-27T00:00:00.000Z",t1="2026-12-30T01:00:00.000Z",t2="2026-12-30T02:00:00.000Z",t3="2026-12-30T03:00:00.000Z",t4="2026-12-30T04:00:00.000Z";
const created="2026-12-28T01:00:00Z",updated="2026-12-29T01:00:00Z";
const C="f".repeat(40);
const issue={id:1005,number:5,state:"closed",html_url:web+"/issues/5",created_at:created,updated_at:updated,closed_at:updated,user:a};
const pr={id:1006,number:6,state:"closed",html_url:web+"/pull/6",created_at:created,updated_at:updated,closed_at:updated,user:a,pull_request:{merged_at:updated}};
const msg={id:2005,user:c,body:"Check premise",created_at:created,updated_at:updated,issue_url:prefix+"/issues/6",html_url:web+"/pull/6#issuecomment-2005"};
const inline={id:2006,user:c,body:"Test boundary",created_at:created,updated_at:updated,pull_request_url:prefix+"/pulls/6",html_url:web+"/pull/6#discussion_r2006",commit_id:C};
const rev={id:2007,user:c,body:"Review body",submitted_at:updated,state:"APPROVED",html_url:web+"/pull/6#pullrequestreview-2007",commit_id:C};
const lifecycle=(id,event,who=b)=>({id,event,actor:who,created_at:updated,url:prefix+"/issues/events/"+id,commit_id:event==="merged"?C:null});
function fake({commentBody=msg.body,reviewState=rev.state,actor=c,feedBody=commentBody,failPath="",capFeed=false,repoId=123,missingAuthor=false}={}){
 const m={...msg,body:commentBody,user:actor},feed={...m,body:feedBody};
 const i=missingAuthor?{...issue,user:null}:issue;
 const paths=new Map([
  ["", {id:repoId,full_name:slug,private:false}],
  ["/issues",[pr,i]],["/issues/comments",[feed]],["/pulls/comments",[inline]],
  ["/issues/5/events",[lifecycle(3001,"closed")]],["/issues/5/comments",[]],
  ["/issues/6/events",[lifecycle(3002,"merged"),lifecycle(3003,"closed")]],["/issues/6/comments",[m]],
  ["/pulls/6/comments",[inline]],["/pulls/6/reviews",[{...rev,state:reviewState}]]
 ]);
 return async u=>{
  const x=new URL(u),p=x.pathname.replace("/repos/"+slug,"");
  if(p===failPath&&failPath)return new Response("unavailable",{status:503});
  if(!paths.has(p))return new Response("not found",{status:404});
  const headers={};if(capFeed&&p==="/issues")headers.link='<https://api.github.com/repos/fixture/repo/issues?page=2>; rel="next"';
  return new Response(JSON.stringify(paths.get(p)),{status:200,headers});
 };
}
const run=(at,options={},prior=null,limits={})=>collectActivity({repoSlug:slug,initialSince:initial,at,prior,limits:{maxRequests:30,maxWorks:5,maxPages:1,pageSize:5,...limits},fetchImpl:fake(options),token:null});
test("complete pilot binds opening, event actors, merge and closure separately; duplicates collapse",async()=>{
 const d=await run(t1),p=projectActivity(d);assert.equal(d.watermark,t1);assert.equal(d.runs[0].complete,true);
 assert.equal(d.workVersions.length,2);assert.equal(d.eventVersions.length,8);
 assert.deepEqual(p.counts,{"issue-closed":1,"issue-opened":1,"pr-closed":1,"pr-comment":1,"pr-inline-comment":1,"pr-merged":1,"pr-opened":1,"pr-review":1});
 const m=p.events.find(x=>x.kind==="pr-merged");assert.equal(m.eventActor.id,2);assert.equal(m.workAuthor.id,1);
 assert.equal(p.events.find(x=>x.kind==="pr-comment").assessment,"unclassified");
 assert.equal(p.events.find(x=>x.kind==="pr-review").reviewCommit,C);
});
test("overlap keeps canonical event IDs and prior archive immutable",async()=>{
 const d=await run(t1),before=JSON.stringify(d),later=await run(t2,{},d);
 assert.equal(later.runs[1].since,"2026-12-29T01:00:00.000Z");
 assert.equal(later.watermark,t2);assert.equal(later.eventVersions.length,8);
 assert.equal(later.runs[1].seenEvent.length,8);
 assert.equal(JSON.stringify(d),before);assert.deepEqual(projectActivity(later).counts,projectActivity(d).counts);
});
test("edited and reverted comment versions retain all observations without multiplying event credit",async()=>{
 const d=await run(t1),edited=await run(t2,{commentBody:"Edited body"},d),reverted=await run(t3,{},edited);
 const e=x=>projectActivity(x).events.find(r=>r.kind==="pr-comment");
 assert.equal(edited.eventVersions.length,9);assert.equal(reverted.eventVersions.length,9);
 assert.notEqual(e(edited).bodySha256,e(d).bodySha256);assert.equal(e(reverted).bodySha256,e(d).bodySha256);
 assert.equal(e(reverted).versions,2);assert.equal(projectActivity(reverted).counts["pr-comment"],1);
});
test("partial per-work API failure, page cap and work cap never advance complete watermark",async()=>{
 const d=await run(t1),fail=await run(t2,{failPath:"/pulls/6/reviews",commentBody:"New observation"},d);
 assert.equal(fail.runs.at(-1).complete,false);assert.equal(fail.watermark,t1);
 assert(fail.runs.at(-1).errors.some(e=>e.scope==="reviews:6"));assert.equal(fail.eventVersions.length,9);
 const capped=await run(t3,{capFeed:true},fail);assert.equal(capped.watermark,t1);assert.equal(capped.runs.at(-1).complete,false);
 const limited=await run(t4,{},capped,{maxWorks:1});assert.equal(limited.watermark,t1);assert(limited.runs.at(-1).errors.some(e=>e.scope==="work-cap"));
});
test("repository ID mismatch and request exhaustion are partial, never a silent restart",async()=>{
 const d=await run(t1),wrong=await run(t2,{repoId:456},d);assert.equal(wrong.repository.id,123);assert.equal(wrong.watermark,t1);assert.equal(wrong.runs.at(-1).complete,false);
 const budget=await run(t3,{},wrong,{maxRequests:4});assert.equal(budget.watermark,t1);assert.equal(budget.runs.at(-1).complete,false);
});
test("conflicting account identities refuse attribution; same-cut source edits remain conflict",async()=>{
 const d=await run(t1),e=await run(t2,{actor:{id:44,login:"other",type:"User"}},d);
 const p=projectActivity(e).events.find(r=>r.kind==="pr-comment");
 assert.equal(p.status,"conflict");assert.equal(p.eventActor,null);assert.equal(p.graphReady,false);
 const sameCut=await run(t3,{commentBody:"A",feedBody:"B"},e);
 assert.equal(projectActivity(sameCut).events.find(r=>r.kind==="pr-comment").status,"conflict");
});
test("deleted/unknown actor stays unknown; no fabricated author identity",async()=>{
 const d=await run(t1,{missingAuthor:true});
 const p=projectActivity(d);
 assert.equal(p.events.find(x=>x.kind==="issue-opened").status,"unknown-actor");
 assert.equal(p.events.find(x=>x.kind==="issue-opened").eventActor,null);
 assert.equal(p.events.find(x=>x.kind==="issue-closed").workAuthor,null);
 assert.equal(p.events.find(x=>x.kind==="issue-closed").graphReady,false);
});
test("review state updates remain versions, not new submissions; invalid prior digest rejected",async()=>{
 const d=await run(t1),e=await run(t2,{reviewState:"DISMISSED"},d);
 assert.equal(projectActivity(e).counts["pr-review"],1);assert.equal(projectActivity(e).events.find(x=>x.kind==="pr-review").reviewState,"DISMISSED");
 const bad=structuredClone(d);bad.eventVersions[0].fingerprint="0".repeat(64);
 await assert.rejects(run(t3,{},bad),/digest mismatch/);
});
