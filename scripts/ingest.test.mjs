import test from 'node:test';import assert from 'node:assert/strict';import {validateRegistry,receipt,collectRepo,summarize,snapshotArtifacts} from './ingest.mjs';
const l={id:'mel',repo:'matheconlib/matheconlib'},other={id:'a',repo:'Svyable/AgriLib'},registry={schemaVersion:1,libraries:[l,other]},at='2026-12-28T00:00:00Z',before='2026-12-25T00:00:00Z';
const p={number:12,merged_at:before,updated_at:before,user:{login:'Svyable',id:1},head:{sha:'a'.repeat(40)},merge_commit_sha:'b'.repeat(40)};
test('registry rejects duplicate repositories irrespective of case',()=>{assert.throws(()=>validateRegistry({...registry,libraries:[l,{...l,id:'x',repo:l.repo.toUpperCase()}]}));assert.equal(validateRegistry(registry),registry)});
test('merge receipt exact source, unmerged and future excluded, no body',()=>{assert.equal(receipt(l,{...p,merged_at:null},at),null);assert.equal(receipt(l,{...p,merged_at:'2027-01-01'},at),null);let r=receipt(l,{...p,body:'secret'},at);assert.equal(r.id,'matheconlib/matheconlib#12');assert.equal(r.actorId,1);assert(!('body'in r))});
test('full history visits pages, excludes closed-unmerged, dedup IDs',async()=>{let calls=[];let r=await collectRepo({lib:l,observedAt:at,readPage:async x=>{calls.push(x);return x.page===1?Array.from({length:100},(_,i)=>({...p,number:i+1})): [p,{...p,number:101,merged_at:null}]}});assert.equal(r.records.length,100);assert.equal(r.coverage.status,'complete');assert.equal(calls.length,2);assert.equal(calls[0].sort,'created')});
test('failed or capped scan reports unavailable or partial, not false zero',async()=>{let e=await collectRepo({lib:l,observedAt:at,readPage:async()=>{throw Error('HTTP 403')}});assert.equal(e.coverage.status,'unavailable');let r=await collectRepo({lib:l,observedAt:at,maxPages:1,readPage:async()=>Array.from({length:100},(_,i)=>({...p,number:i+1}))});assert.equal(r.coverage.status,'partial');assert.equal(r.coverage.lastCompleteAt,null)});
test('incremental overlap retains historical receipt and joins new row',async()=>{let old=receipt(l,p,at),r=await collectRepo({lib:l,prior:[old],previous:{lastCompleteAt:'2026-12-27T00:00:00Z'},observedAt:at,readPage:async x=>{assert.equal(x.sort,'updated');return [{...p,number:13,merged_at:at,updated_at:at}]}});assert.equal(r.records.length,2);assert.equal(r.coverage.status,'complete')});
test('malformed cache row is rejected & incomplete first scan restarts',async()=>{let old=receipt(l,p,at),bad={...old,url:'https://evil.example'};let r=await collectRepo({lib:l,prior:[bad],previous:{lastCompleteAt:null},observedAt:at,readPage:async x=>{assert.equal(x.sort,'created');return []}});assert.equal(r.records.length,0)});
test('two rankings conserve totals, numeric account IDs dedup renamed handles, unknown authors omitted',()=>{let a=receipt(l,p,at),b=receipt(other,{...p,user:{login:'NewName',id:1},merged_at:at},at),c=receipt(other,{...p,number:13,user:null},at);let s=summarize(registry,[a,a,b,c],[],at);assert.equal(s.totals.records,3);assert.equal(s.libraries[0].count,2);assert.equal(s.users.length,1);assert.equal(s.users[0].count,2);assert.equal(s.users[0].actor,'NewName');assert.equal(s.users[0].libraries,2)});
test('full scan resumes overlapping pages without pretending history complete',async()=>{let now='2026-12-28T02:00:00Z',old=receipt(l,p,at),r=await collectRepo({lib:l,prior:[old],previous:{mode:'full',nextPage:6,scanStartedAt:at,malformed:false},observedAt:now,readPage:async x=>{assert.equal(x.page,4);return [{...p,number:13}]}});assert.equal(r.records.length,2);assert.equal(r.coverage.status,'complete');assert.equal(r.coverage.lastCompleteAt,at)});
test('Mathlib old native-only watermark forces full scan; actual Bors history matched, native preferred',async()=>{
 const m={id:'mathlib',repo:'leanprover-community/mathlib4'},title='A theorem',when='2026-12-27T00:00:00Z',history=new Map([[12,{commit:'c'.repeat(40),at:when,title}]]);
 const b={...p,title:'[Merged by Bors] - '+title,state:'closed',base:{ref:'master'},merged_at:null,closed_at:when};
 let x=await collectRepo({lib:m,observedAt:at,previous:{lastCompleteAt:before},borsHistory:history,readPage:async args=>{assert.equal(args.sort,'created');return [b]}});
 assert.equal(x.records[0].mergeEvidence,'bors-canonical-history');assert.equal(x.records[0].mergeCommit,'c'.repeat(40));assert.equal(x.coverage.status,'complete');
 let y=await collectRepo({lib:m,observedAt:at,borsHistory:null,readPage:async()=>[b]});assert.equal(y.coverage.status,'partial');assert.equal(y.records.length,0);
});

test('unresolved external merge persists through successful incremental traversal and clears only on observed matched/native receipt',async()=>{
 const m={id:'mathlib',repo:'leanprover-community/mathlib4'},title='A theorem',when='2026-12-27T00:00:00Z',b={...p,title:'[Merged by Bors] - '+title,state:'closed',base:{ref:'master'},merged_at:null,closed_at:when};
 let x=await collectRepo({lib:m,observedAt:at,borsHistory:new Map(),readPage:async()=>[b]});assert.equal(x.coverage.status,'partial');assert.deepEqual(x.coverage.unresolvedExternalIds,[12]);assert.equal(x.coverage.lastTraversalAt,at);
 let y=await collectRepo({lib:m,prior:x.records,previous:x.coverage,observedAt:'2026-12-28T01:00:00Z',borsHistory:new Map(),readPage:async a=>{assert.equal(a.sort,'updated');return []}});assert.equal(y.coverage.status,'partial');assert.equal(y.coverage.unresolvedBors,1);
 let z=await collectRepo({lib:m,prior:y.records,previous:y.coverage,observedAt:'2026-12-28T02:00:00Z',borsHistory:new Map([[12,{commit:'c'.repeat(40),at:when,title}]]),readPage:async()=>[b]});assert.equal(z.coverage.status,'complete');assert.equal(z.coverage.unresolvedBors,0);assert.equal(z.records.length,1);
});
test('old count-only unresolved snapshot cannot fool a subsequent last-page scan',async()=>{const m={id:'mathlib',repo:'leanprover-community/mathlib4'};let r=await collectRepo({lib:m,previous:{strategyVersion:'native-and-bors-v1',unresolvedBors:2,mode:'full',nextPage:500,lastCompleteAt:null},observedAt:at,borsHistory:new Map(),readPage:async x=>{assert.equal(x.page,1);return []}});assert.equal(r.coverage.mode,'full')});
test('fork default, branch integration and canonical primary events stay distinct including missing base',()=>{
 const f={id:'fork',repo:'Svyable/physlib',branch:'master',role:'fork'},r={id:'upstream',repo:'leanprover-community/physlib',branch:'master',role:'primary'},g={schemaVersion:1,libraries:[f,r]};
 const a=receipt(f,{...p,base:{ref:'master'}},at),b=receipt(f,{...p,number:13,base:{ref:'research/stack'}},at),c=receipt(f,{...p,number:14},at),d=receipt(r,{...p,base:{ref:'master'}},at);
 let s=summarize(g,[a,b,c,d,a],[],at),x=s.libraries.find(y=>y.library==='fork');
 assert.deepEqual([x.count,x.defaultCount,x.otherBranchCount,x.unknownBaseCount],[3,1,1,1]);
 assert.deepEqual([s.totals.records,s.totals.primaryRecords,s.totals.forkDefaultRecords,s.totals.forkOtherBranchRecords,s.totals.forkUnknownBaseRecords],[4,1,1,1,1]);
 assert.deepEqual([s.users[0].primaryCount,s.users[0].forkDefaultCount,s.users[0].forkOtherBranchCount,s.users[0].forkUnknownBaseCount],[1,1,1,1]);
});

test('history uses the same accepted merge stream, role, stable actor namespace and branch partition',()=>{
 const g={schemaVersion:1,libraries:[{...l,branch:'main'},{...other,branch:'main',role:'fork'}]},now='2027-02-01T12:00:00Z';
 const mk=(lib,num,actor,id,date,base)=>({id:lib.repo.toLowerCase()+'#'+num,library:lib.id,kind:'merge',status:'confirmed',actor,actorId:id,mergedAt:date,baseRef:base,url:'https://github.com/'+lib.repo+'/pull/'+num});
 const [a,f]=g.libraries,old=mk(a,1,'Old',1,'2027-01-01T00:00:00Z','main'),renamed={...mk(a,2,'New',1,'2027-01-02T13:00:00Z','topic'),mergeEvidence:'bors-canonical-history'},otherId=mk(a,3,'New',2,'2027-01-02T12:00:00Z',null),bot=mk(a,4,'bot[bot]',3,'2027-01-03T00:00:00Z','main'),deleted=mk(a,5,'[deleted]',null,'2027-01-04T00:00:00Z','main'),undated=mk(a,6,'New',1,null,'main'),fork=mk(f,1,'New',1,'2027-01-05T00:00:00Z','main'),fallback=mk(a,7,'New',null,'2027-01-06T00:00:00Z','main');
 const {summary,history,snapshot}=snapshotArtifacts(g,[old,old,renamed,otherId,bot,deleted,undated,fork,fallback],[],now);
 assert.equal(summary.totals.records,8);assert.equal(summary.historyStamp,history.historyStamp);assert.equal(snapshot.historyStamp,history.historyStamp);
 const e=history.entries;assert.deepEqual(e['library:mel'].all,{total:7,undated:1,points:[['2027-01-01',1,1,0,0,1,0],['2027-01-02',2,0,1,1,1,1],['2027-01-03',1,1,0,0,1,0],['2027-01-04',1,1,0,0,1,0],['2027-01-06',1,1,0,0,1,0]]});
 assert.equal(e['author:primary:id:1'].all.total,3);assert.equal(e['author:primary:id:1']['30'].total,1);assert.equal(e['author:primary:id:2'].all.total,1);assert.equal(e['author:primary:login:new'].all.total,1);assert.equal(e['author:fork:id:1'].all.total,1);assert(e['author:primary:id:3']);assert(!e['author:primary:login:[deleted]']);
 assert.equal(summary.users.filter(u=>u.actorKey==='id:1').length,1);assert.equal(summary.users.find(u=>u.actorKey==='id:1').primaryCount,3);
 for(const groups of Object.values(e))for(const v of Object.values(groups)){assert.equal(v.points.reduce((n,p)=>n+p[1],v.undated),v.total);assert(v.points.every(p=>p[1]===p.slice(2,5).reduce((a,b)=>a+b,0)&&p[1]===p[5]+p[6]))}
});

test('explicit empty known scope, unavailable source is not synthesized; unknown branch and future date excluded from dated range',()=>{const g={schemaVersion:1,libraries:[l,other]},a={...receipt(l,p,at),baseRef:'main'},future={...a,id:a.id+'future',mergedAt:'2027-01-01T00:00:00Z'};const {history}=snapshotArtifacts(g,[a,future],[],at);assert.deepEqual(history.entries['library:'+other.id].all,{total:0,undated:0,points:[]});assert.deepEqual(history.entries['library:'+l.id].all,{total:2,undated:1,points:[['2026-12-25',1,0,0,1,1,0]]});assert.equal(history.entries['library:'+l.id]['30'].total,1);assert.equal(history.entries['author:fork:id:1'].all.total,0)});

test('deleted-account placeholder stays in repository totals but never creates a contributor',async()=>{
 const current=receipt(l,{...p,user:{id:10137,login:'ghost'}},at)
 assert.equal(current.actor,'[deleted]')
 assert.equal(current.actorId,null)
 const old={...current,actor:'ghost',actorId:10137}
 const cached=await collectRepo({lib:l,prior:[old],previous:{lastTraversalAt:before},observedAt:at,readPage:async()=>[]})
 assert.deepEqual(cached.records,[current])
 const author=receipt(other,{...p,user:{id:42,login:'ghostwriter'}},at)
 const {summary,history,snapshot}=snapshotArtifacts(registry,[old,old,author],[],at)
 assert.equal(summary.totals.records,2)
 assert.equal(summary.totals.deletedAuthorRecords,1)
 assert.deepEqual(summary.users.map(u=>u.actor),['ghostwriter'])
 assert.deepEqual(snapshot.records,[current,author])
 assert.equal(history.entries['library:mel'].all.total,1)
 assert(!history.entries['author:primary:id:10137'])
 assert.equal(history.entries['author:primary:id:42'].all.total,1)
 assert.equal(old.actor,'ghost')
})
