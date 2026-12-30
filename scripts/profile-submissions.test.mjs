// SPDX-License-Identifier: 0BSD
import assert from 'node:assert/strict'
import test from 'node:test'
import {collectSubmissions,projectSubmission,submissionsForDay,validSubmissions} from './profile-submissions.mjs'

const now='2026-12-30T17:00:00Z',before='2026-12-29T13:00:00Z'
const opts={now,token:'fake',delay:async()=>{}}
function item(n,pr=true,state='open'){
  const repository_url='https://api.github.com/repos/Other/Lib'
  const html_url='https://github.com/Other/Lib/'+(pr?'pull':'issues')+'/'+n
  return {repo:'ignored',user:{id:129682319,login:'Svyable',type:'User'},number:n,state,html_url,repository_url,
    created_at:before,body:'ignored',title:'ignored',...(pr?{draft:false,pull_request:{html_url,url:repository_url+'/pulls/'+n,merged_at:null}}:{})}
}
const ok=data=>({ok:true,status:200,json:async()=>data})
const page=(items,n=items.length)=>ok({items,total_count:n,incomplete_results:false})
const mock=async url=>url.includes('is%3Apr')?page([item(1)]):page([item(2,false)])

test('separate drafts, merges, unmerged closures, unknown closure and issues',()=>{
  const pr=item(7)
  assert.equal(projectSubmission(pr,true).state,'open')
  pr.draft=true
  assert.equal(projectSubmission(pr,true).state,'draft')
  pr.state='closed'
  assert.equal(projectSubmission(pr,true).state,'closed')
  delete pr.pull_request.merged_at
  assert.equal(projectSubmission(pr,true).state,'closed-unknown')
  pr.pull_request.merged_at=now
  assert.equal(projectSubmission(pr,true).state,'merged')
  assert.equal(projectSubmission(pr,false),null)
  assert.equal(projectSubmission(item(3,false,'closed'),false).state,'closed')
  for(const change of [{user:{...pr.user,id:1}},{html_url:pr.html_url+'/files'},
      {repository_url:'https://api.github.com/repos/sVyAbLe/Lib'},{pull_request:{...pr.pull_request,merged_at:'bad'}}])
    assert.equal(projectSubmission({...pr,...change},true),null)
})

test('cap each search at 10 ascending pages, keep partial data and never retain bodies or titles',async()=>{
  let calls=0
  const request=async (u,{headers})=>{
    const p=new URL(u).searchParams
    assert.equal(p.get('per_page'),'100')
    assert.equal(p.get('sort'),'created');assert.equal(p.get('order'),'asc')
    assert.match(p.get('q'),/^is:public is:(pr|issue) author:Svyable -user:Svyable$/)
    assert.equal(headers.Authorization,p.get('q').includes('is:pr')?'Bearer fake':undefined)
    const start=100*calls++
    return page(Array.from({length:100},(_,i)=>item(1+start+i,p.get('q').includes('is:pr'))),1100)
  }
  const d=await collectSubmissions({...opts,request})
  assert.equal(calls,20)
  assert.equal(d.prs.length,1000);assert.equal(d.issues.length,1000)
  assert(!d.complete&&validSubmissions(d,now))
  assert(!JSON.stringify(d).includes('ignored'))
})

test('pagination drift, duplicates and explicit API errors retain partial status',async()=>{
  const d=await collectSubmissions({...opts,request:async()=>page([item(1),item(1)])})
  assert(!d.complete&&d.prs.length===1&&!d.issues.length)
  let calls=0
  const a=await collectSubmissions({...opts,request:async()=>{calls++;return {ok:false,status:429}}})
  assert.equal(calls,1);assert(!a.complete&&a.reported.prs===null&&validSubmissions(a,now))
  const b=await collectSubmissions({...opts,request:async()=>ok({items:[],total_count:0,incomplete_results:true})})
  assert(!b.complete)
})

test('cache binds the identity and source, preserves dates and keeps tokens off Pages',async()=>{
  const old=await collectSubmissions({...opts,request:mock,now:before})
  assert(old.complete&&validSubmissions(old,now))
  let calls=0
  const adapter=d=>async (url,{headers})=>{
    if(url.includes('github.io')){assert(!headers);return ok(d)}
    calls++;throw Error('offline')
  }
  const stale=await submissionsForDay({...opts,request:adapter(old)})
  assert.equal(calls,2)
  assert(stale.stale&&!stale.complete&&validSubmissions(stale,now))
  assert.equal(stale.observedAt,before)
  assert.deepEqual(await submissionsForDay({...opts,request:adapter(stale)}),stale)
  assert.equal(calls,2)
  const today={...old,observedAt:now,attemptedAt:now}
  assert.deepEqual(await submissionsForDay({...opts,request:adapter(today)}),today)
  assert.equal(calls,2)
  for(const broken of [{actor:{...old.actor,id:2}},{prs:[{...old.prs[0],url:'https://attacker.invalid/'}]},
    {prs:[{...old.prs[0],body:'no'}]},{issues:[old.prs[0]]},{prs:[]}])
    assert(!validSubmissions({...old,...broken},now))
})

test('recheck a same-day partial search, preserving the complete baseline on repeated failure',async()=>{
  const {readFileSync}=await import('node:fs')
  const baseline=JSON.parse(readFileSync(new URL('./profile-submissions-baseline.json',import.meta.url)))
  const now='2026-12-30T19:00:00Z'
  assert(validSubmissions(baseline,now)&&baseline.complete)
  assert.deepEqual(baseline.reported,{prs:532,issues:416})
  const partial={...baseline,observedAt:now,attemptedAt:now,issues:[],complete:false,errors:['issues · partial results']}
  assert(validSubmissions(partial,now))
  const calls=[]
  const result=await submissionsForDay({...opts,now,baseline,request:async (url,{headers})=>{
    if(url.includes('github.io'))return ok(partial)
    calls.push(headers.Authorization)
    return page([item(1)])
  }})
  assert.deepEqual(calls,['Bearer fake',undefined])
  assert(result.stale&&!result.complete&&validSubmissions(result,now))
  assert.equal(result.issues.length,416)
  assert.equal(result.observedAt,baseline.observedAt)
  const fresh=await submissionsForDay({...opts,now,baseline,request:async (url,options)=>
    url.includes('github.io')?ok(partial):mock(url,options)})
  assert(fresh.complete&&!fresh.stale&&fresh.issues.length===1)
})
