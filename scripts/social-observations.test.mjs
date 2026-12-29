import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {chooseCohort,sourceFor,interpret,validateDay,combineDays,appendDay,seriesFor,collectDay} from './social-observations.mjs';
const seed=JSON.parse(await readFile(new URL('../docs/social/observations/2026-12-29.json',import.meta.url),'utf8'));
const registry={libraries:[{id:'repo',repo:'owner/repo'}]}, leaderboard={schemaVersion:1,observedAt:'2026-12-29T04:27:40.754Z',historyStamp:'1'.repeat(64),users:[{actorKey:'id:129682319',actor:'Svyable',primaryCount:4,libraries:2,forkCount:5},{actorKey:'id:777',actor:'Builder',primaryCount:8,libraries:1,forkCount:0},{actorKey:'id:999',actor:'bad[bot]',primaryCount:100,libraries:1},{actorKey:'login:no-id',actor:'Unknown',primaryCount:1000,libraries:1}]};
const revision='a'.repeat(40);
test('real seed valid, exact partial observation and no fabricated counters',()=>{
 const d=validateDay(seed);assert.equal(d.rows.filter(r=>r.kind==='repo').length,59);
 assert.equal(d.rows.filter(r=>r.kind==='repo'&&r.status==='observed').length,24);
 assert(d.rows.some(r=>r.status==='not-sampled'&&!r.metrics));
 assert.equal(d.rows.find(r=>r.key==='mathlib').metrics.stars,4939);
 assert.equal(d.rows.find(r=>r.key==='lean').metrics.forks,1253);
 assert.equal(d.rows.find(r=>r.key==='fork--svyable--physlib').githubId,'1511831811');
});
test('cohort selects stable numeric identities, primary work/breadth, not popular bots',()=>{
 const cohort=chooseCohort(registry,leaderboard,2);
 assert.deepEqual(cohort.map(r=>r.key),['repo','id:777','id:129682319']);
 assert.equal(sourceFor(cohort[1]),'https://api.github.com/user/777');
 assert.equal(cohort[1].buildEvidence.primaryMerged,8);
 assert.equal(chooseCohort(registry,leaderboard,1)[1].key,'id:129682319');
});
test('counter schemas are disjoint; identity mismatch, nonpublic or missing counters rejected',()=>{
 const [repo,user]=chooseCohort(registry,leaderboard);
 assert.throws(()=>interpret(user,{id:778,type:'User',login:'Builder',followers:2,following:1},seed.observedAt),/identity/);
 assert.throws(()=>interpret(user,{id:777,type:'Bot',login:'Builder',followers:2,following:1},seed.observedAt),/user/);
 assert.throws(()=>interpret(repo,{id:123,private:true,full_name:'owner/repo',stargazers_count:2,forks_count:1},seed.observedAt),/public/);
 assert.throws(()=>interpret(repo,{id:123,private:false,full_name:'owner/repo',stargazers_count:2},seed.observedAt),/counter/);
 assert.deepEqual(interpret(user,{id:777,type:'User',login:'Builder',followers:0,following:1},seed.observedAt).metrics,{followers:0,following:1});
 assert.equal(sourceFor({...repo,expectedId:'123'}),'https://api.github.com/repositories/123');
});
test('append-only observed points; duplicate day and key identity changes rejected; null calendar gap',()=>{
 const h=combineDays([seed]);assert.throws(()=>appendDay(h,seed),/already/);
 const later={...seed,day:'2026-12-31',observedAt:'2026-12-31T05:00:00Z',rows:seed.rows.map(r=>r.status==='observed'?{...r,observedAt:'2026-12-31T05:00:00Z'}:r)};
 const lean=later.rows.find(r=>r.key==='lean');lean.metrics={stars:lean.metrics.stars-1,forks:lean.metrics.forks};
 const next=appendDay(h,later);assert.equal(next.days[0].rows.find(r=>r.key==='lean').metrics.stars,11273);
 const s=seriesFor(next,'repo',lean.githubId);assert.deepEqual(s.map(p=>p.values.stars),[11273,null,11272]);
 assert.equal(s[1].status,'missing-day');
 assert.throws(()=>combineDays([seed,seed]),/Duplicate daily/);
 const bad={...later,rows:later.rows.map(r=>r.key==='lean'?{...r,githubId:'123',expectedId:null}:r)};
 assert.throws(()=>appendDay(h,bad),/identity/);
});
test('daily collector does not query an already captured date; new partial date never replaces prior',async()=>{
 let calls=0;const prior=combineDays([seed]);
 const same=await collectDay({registry,leaderboard,registryRevision:revision,prior,now:()=>seed.observedAt,readTarget:async()=>{calls++;throw Error('unexpected')}});
 assert.equal(calls,0);assert.equal(same.newDay,null);
 const next=await collectDay({registry,leaderboard,registryRevision:revision,prior,now:()=> '2026-12-30T05:00:00Z',maxRequests:1,readTarget:async()=>{calls++;throw Error('HTTP 503')}});
 assert.equal(calls,1);assert.deepEqual(next.history.days[0],seed);assert(next.newDay.rows.every(r=>r.status!=='observed'&&!r.metrics));assert.equal(next.history.days.length,2);
});
test('duplicate canonical identity in one day, malformed counters and metrics on missing rows rejected',()=>{
 const observed=seed.rows.find(r=>r.status==='observed');
 assert.throws(()=>validateDay({...seed,rows:[observed,{...observed,key:'other'}]}),/identity/);
 assert.throws(()=>validateDay({...seed,rows:[{...observed,metrics:{stars:-1,forks:0}}]}),/counter/);
 assert.throws(()=>validateDay({...seed,rows:[{...observed,status:'unavailable',reason:'error'}]}),/Missing observation/);
});
test('stale or future-dated leaderboard cannot create a new day of account evidence',async()=>{
 let calls=0;const prior=combineDays([seed]);
 for(const observedAt of ['2026-12-01T00:00:00Z','2027-01-01T00:00:00Z'])await assert.rejects(collectDay({registry,leaderboard:{...leaderboard,observedAt},registryRevision:revision,prior,now:()=> '2026-12-30T00:00:00Z',readTarget:async()=>{calls++;throw Error('unexpected')}}),/stale or future/);
 assert.equal(calls,0);
});
