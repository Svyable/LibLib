// SPDX-License-Identifier: 0BSD
import test from 'node:test';
import assert from 'node:assert/strict';
import {borsPolicy,parseHistory,matchBors,validTauReceipt} from './bors.mjs';
import {collectRepo,createTauBotReader,summarize} from './ingest.mjs';

// Three actual public source observations, normalized to the fields under test.
// These TSV lines are simulated first-parent input using the exact public canonical
// subjects and committer times. We verified ancestry, not a full first-parent crawl.
// Bot comments and IDs are actual public receipt observations. Actor fields in the PR
// fixture are synthetic so no person's leaderboard score is inferred by this test.
const samples=[
  {
    "number": 8194,
    "title": "[Merged by Bors] - feat: extend a Lie derivation along extension of scalars",
    "closedAt": "2026-10-14T02:44:29Z",
    "canonicalCommit": "331cba4750f2074be37b8641fdf5354f7b686e58",
    "canonicalAt": "2026-10-14T02:18:55Z",
    "subject": "feat: extend a Lie derivation along extension of scalars (#8194)",
    "apiMergeSha": "3a513537eef4eb0fcbe89064929664beb78b05cd",
    "bot": {
      "id": 6159720364,
      "html_url": "https://github.com/TauCetiProject/TauCeti/pull/8194#issuecomment-6159720364",
      "user": {
        "id": 337246530,
        "login": "tau-ceti-bors[bot]"
      },
      "created_at": "2026-10-14T02:44:28Z",
      "body": "Pull request successfully merged into main.\n\nBuild succeeded:\n  * [build](https://github.com/TauCetiProject/TauCeti/actions/runs/38500391585)\n  * [bump-guard](https://github.com/TauCetiProject/TauCeti/actions/runs/38500391585)\n  * [scope](https://github.com/TauCetiProject/TauCeti/actions/runs/38500391585)"
    }
  },
  {
    "number": 40885,
    "title": "[Merged by Bors] - refactor(NumberTheory/Padics/BilinearForm): split the odd unimodular residue proofs and derive the unit hypotheses",
    "closedAt": "2026-11-18T06:54:33Z",
    "canonicalCommit": "3656f4675c8c17fdaaed16acd8d6a0bbae979a76",
    "canonicalAt": "2026-11-18T02:05:35Z",
    "subject": "refactor(NumberTheory/Padics/BilinearForm): split the odd unimodular residue proofs and derive the unit hypotheses (#40885)",
    "apiMergeSha": "dab4d92abb6031dfc6fdc562d8b3d82c7c2465e6",
    "bot": {
      "id": 6971447359,
      "html_url": "https://github.com/TauCetiProject/TauCeti/pull/40885#issuecomment-6971447359",
      "user": {
        "id": 352291600,
        "login": "tauceti-queue[bot]"
      },
      "created_at": "2026-11-18T06:54:32Z",
      "body": "Pull request successfully merged into main.\n\nBuild succeeded:\n  * [build](https://github.com/TauCetiProject/TauCeti/actions/runs/44244630285)\n\nMerged revision: `9af7ffd41804014c4fcc2ab99430a31d8c7f6778`.\n\n<!-- tauceti-queue landed:TauCetiProject/TauCeti#40885:453:3656f4675c8c17fdaaed16acd8d6a0bbae979a76 -->\n\n<!-- tauceti-queue <!-- tauceti-queue landed:TauCetiProject/TauCeti#40885:453:3656f4675c8c17fdaaed16acd8d6a0bbae979a76 --> -->\n"
    }
  },
  {
    "number": 74194,
    "title": "[Merged by Bors] - refactor(SpecificGroups): split two kernel checks of Ru and Co₂",
    "closedAt": "2026-12-29T02:04:28Z",
    "canonicalCommit": "2ea344329df32d0c6328e7fd7efff5c81e010a74",
    "canonicalAt": "2026-12-28T23:20:26Z",
    "subject": "refactor(SpecificGroups): split two kernel checks of Ru and Co₂ (#74194)",
    "apiMergeSha": "4c8468b2786c2d40e42acbcb29fb88f781babdd4",
    "bot": {
      "id": 8171232545,
      "html_url": "https://github.com/TauCetiProject/TauCeti/pull/74194#issuecomment-8171232545",
      "user": {
        "id": 352291600,
        "login": "tauceti-queue[bot]"
      },
      "created_at": "2026-12-29T02:04:27Z",
      "body": "Pull request successfully merged into main.\n\nBuild succeeded:\n  * [build](https://github.com/TauCetiProject/TauCeti/actions/runs/52415692043)\n\nMerged revision: `05b0fb029c47ac6a487a981bd043ffc4c45b52a1`.\n\n<!-- tauceti-queue landed:TauCetiProject/TauCeti#74194:1895:2ea344329df32d0c6328e7fd7efff5c81e010a74 -->\n\n<!-- tauceti-queue <!-- tauceti-queue landed:TauCetiProject/TauCeti#74194:1895:2ea344329df32d0c6328e7fd7efff5c81e010a74 --> -->\n"
    }
  }
];
const lib={id:'tauceti',repo:'TauCetiProject/TauCeti',branch:'main',role:'primary'};
const head='5913d8b60a940c8c57897a33cf1351bfc45298aa';
const at='2026-12-29T03:00:00Z';
const fixture=s=>({number:s.number,title:s.title,state:'closed',merged_at:null,closed_at:s.closedAt,
 updated_at:s.closedAt,base:{ref:'main',repo:{full_name:lib.repo,id:1256881326}},user:{login:'synthetic-fixture',id:1},
 merge_commit_sha:s.apiMergeSha});
const lines=samples.map(s=>s.canonicalCommit+'\t'+Math.floor(Date.parse(s.canonicalAt)/1000)+'\t'+s.subject);
const history=parseHistory(lines.join('\n'));
const [first,middle,last]=samples;
const lookup=({number})=>[samples.find(s=>s.number===number).bot];
const enabled={lib,observedAt:at,borsHistory:history,canonicalHistoryHead:head,readBotComments:lookup,maxTauBotLookups:3};
const rows=samples.map(fixture);

test('exact public samples: canonical candidate is not a credit until trusted landing receipt agrees',()=>{
 for(const s of samples){
  const p=fixture(s);
  assert.deepEqual(matchBors(lib,p,history,at),{unresolved:true,needsBot:true,canonicalCandidate:s.canonicalCommit});
  const m=matchBors(lib,p,history,at,[s.bot]);
  assert.equal(m.commit,s.canonicalCommit);assert.equal(m.at,new Date(s.canonicalAt).toISOString());assert.equal(m.botEvidence.botId,s.bot.user.id);
  assert.notEqual(m.commit,p.merge_commit_sha);
 }
});
test('false marker, wrong repository alias/base, missing base identity, wrong or ambiguous title/time fail closed',()=>{
 const p=fixture(last);
 assert.deepEqual(matchBors(lib,p,new Map(),at,[last.bot]),{unresolved:true});
 assert.equal(borsPolicy({...lib,repo:'OtherOwner/TauCeti'}),null);
 assert.equal(borsPolicy({...lib,role:'fork'}),null);
 assert.equal(borsPolicy({...lib,repo:'taucetiproject/tauceti'}).base,'main');
 assert.equal(matchBors({...lib,repo:'Svyable/TauCeti'},p,history,at,[last.bot]),null);
 for(const bad of [{...p,base:{ref:'staging',repo:{full_name:lib.repo}}},
   {...p,base:{ref:'main'}},{...p,base:{ref:'main',repo:{full_name:'Other/TauCeti',id:1256881326}}},
   {...p,base:{ref:'main',repo:{full_name:lib.repo,id:1}}},
   {...p,title:'[Merged by Bors] - wrong title'},{...p,closed_at:'2025-01-01T00:00:00Z'}]){
  assert.equal(matchBors(lib,bad,history,at,[last.bot]).unresolved,true);
 }
 assert.equal(matchBors(lib,p,parseHistory((lines[2]+'\n').repeat(2)),at,[last.bot]).unresolved,true);
 assert.equal(matchBors(lib,p,history,'2026-10-01T00:00:00Z',[last.bot]).unresolved,true);
 assert.equal(matchBors(lib,{...p,merged_at:p.closed_at},history,at,[last.bot]),null);
});
test('trusted bot identity, precise PR/hash, exact canonical URL, close time and unique success required',()=>{
 const p=fixture(last),b=last.bot;
 const variants=[
  {...b,user:{...b.user,id:123}}, {...b,user:{...b.user,login:'not-the-queue[bot]'}},
  {...b,html_url:b.html_url.replace('/74194','/74195')},
  {...b,created_at:'2025-01-01T00:00:00Z'},
  {...b,created_at:'2026-12-28T23:19:00Z'}, // before the canonical commit
  {...b,body:b.body.replaceAll(last.canonicalCommit,last.apiMergeSha)},
  {...b,body:b.body.replaceAll('#74194:','#74195:')},
  {...b,body:b.body+'\n<!-- tauceti-queue landed:Other/TauCeti#74194:1895:'+last.canonicalCommit+' -->'},
  {...b,body:b.body.replaceAll(/<!--[^\n]*-->/g,'')},
  {...b,body:b.body.replace('Pull request successfully merged','Pull request NOT merged')},
 ];
 for(const bad of variants)assert.equal(matchBors(lib,p,history,at,[bad]).unresolved,true);
 assert.equal(matchBors(lib,p,history,at,[]).unresolved,true);
 assert.equal(matchBors(lib,p,history,at,[b,{...b,id:b.id+1,html_url:b.html_url.replace(String(b.id),String(b.id+1))}]).unresolved,true);
 // Repeating the identical canonical queue marker within the same trusted comment
 // is accepted, not counted twice; older bot uses a different success format.
 assert.equal(matchBors(lib,p,history,at,[b,b]).commit,last.canonicalCommit);
 assert.equal(matchBors(lib,fixture(first),history,at,[first.bot]).commit,first.canonicalCommit);
});
test('comment reader is bounded and refuses partial histories',async()=>{
 const calls=[];
 const read=createTauBotReader(async p=>{calls.push(p);return p.page===1?Array(100).fill({}):[last.bot]});
 assert.equal((await read({number:last.number})).length,101);assert.equal(calls.length,2);
 const more=[];const truncated=createTauBotReader(async p=>{more.push(p);return Array(100).fill({})});
 assert.equal(await truncated({number:last.number}),null);assert.equal(more.length,3);
});
test('missing history, missing pinned head or oversized bot budget creates no external credit',async()=>{
 let calls=0;
 for(const o of [{borsHistory:null},{canonicalHistoryHead:null},{maxTauBotLookups:65}]){
  const r=await collectRepo({...enabled,...o,readBotComments:async()=>{calls++;return [last.bot]},readPage:async()=>rows});
  assert.equal(r.records.length,0);assert.equal(r.coverage.status,'partial');
  assert.deepEqual(r.coverage.unresolvedExternalIds,samples.map(s=>s.number));assert.equal(r.coverage.botLookups,0);
 }
 assert.equal(calls,0);
});
test('one-page budget pauses and resumes after two ambiguous receipts, preserving unresolved candidates',async()=>{
 const previous={strategyVersion:'native-v1',lastCompleteAt:'2026-12-28T00:00:00Z',lastTraversalAt:'2026-12-28T00:00:00Z',unresolvedBors:1,unresolvedExternalIds:[777]};
 const calls=[];
 const readBotComments=async({number})=>{
  calls.push(number);
  if(number===first.number)return [];
  if(number===middle.number)return [{...middle.bot,body:middle.bot.body.replaceAll(middle.canonicalCommit,middle.apiMergeSha)}];
  return [last.bot];
 };
 const pages=[];
 const r=await collectRepo({...enabled,maxTauBotLookups:2,previous,readBotComments,readPage:async p=>{pages.push(p);return rows}});
 assert.equal(r.records.length,0);assert.equal(r.coverage.status,'partial');assert.equal(r.coverage.nextPage,1);
 assert.equal(pages[0].sort,'created');assert.equal(r.coverage.botLookups,2);
 assert.deepEqual(r.coverage.tauCanonicalPendingIds,samples.map(s=>s.number));
 assert.deepEqual(r.coverage.tauBotAttemptedIds,[first.number,middle.number]);
 assert.deepEqual(r.coverage.unresolvedExternalIds,[777,...samples.map(s=>s.number)]);
 assert.match(r.coverage.error,/budget exhausted/);
 const secondCalls=[];
 const q=await collectRepo({...enabled,maxTauBotLookups:2,prior:r.records,previous:r.coverage,
  readPage:async p=>{secondCalls.push(p);return rows},readBotComments});
 assert.equal(secondCalls[0].page,1);assert.equal(secondCalls[0].sort,'created');
 assert.deepEqual(calls,samples.map(s=>s.number)); // both ambiguous rows skipped on overlap
 assert.equal(q.records.length,1);assert.equal(q.records[0].mergeCommit,last.canonicalCommit);
 assert(validTauReceipt(q.records[0]));assert.equal(q.records[0].externalEvidence.canonicalHistoryHead,head);
 assert.deepEqual(q.coverage.tauCanonicalPendingIds,[first.number,middle.number]);
 assert.deepEqual(q.coverage.unresolvedExternalIds,[777,first.number,middle.number]);
 assert.equal(q.coverage.status,'partial');assert.equal(q.coverage.tauBotAttemptedIds.length,0);
});
test('confirmed synthetic one-page traversal, missing-evidence pause and later native supersession',async()=>{
 const a=await collectRepo({...enabled,readPage:async()=>rows});
 assert.equal(a.coverage.status,'complete');assert.equal(a.records.length,3);
 assert(a.records.every(validTauReceipt));assert.equal(a.coverage.tauCanonicalPendingIds.length,0);
 let calls=0;
 const paused=await collectRepo({...enabled,prior:a.records,previous:a.coverage,borsHistory:null,readPage:async()=>{calls++;return rows}});
 assert.equal(calls,0);assert.equal(paused.coverage.status,'partial');assert.equal(paused.coverage.nextPage,a.coverage.nextPage);
 assert.equal(paused.records.length,3);assert.equal(paused.coverage.pages,0);
 const again=await collectRepo({...enabled,prior:a.records,previous:a.coverage,
  readPage:async()=>[{...fixture(last),merged_at:last.closedAt}],readBotComments:async()=>{calls++;return []}});
 assert.equal(calls,0);assert.equal(again.records.length,3);
 const native=again.records.find(r=>r.id.endsWith('#'+last.number));
 assert.equal(native.mergeEvidence,'github-native');assert.equal(native.externalEvidence,undefined);
 const summary=summarize({schemaVersion:1,libraries:[lib]},again.records,[],at);
 assert.equal(summary.totals.records,3);assert.equal(summary.libraries[0].nativeCount,1);assert.equal(summary.libraries[0].canonicalCount,2);
});

test('forged previously cached Tau Ceti canonical credit is not retained',async()=>{
 const a=await collectRepo({...enabled,readPage:async()=>rows});
 const bad={...a.records[0],externalEvidence:{...a.records[0].externalEvidence,botId:123}};
 const r=await collectRepo({...enabled,prior:[bad],previous:a.coverage,borsHistory:null,readPage:async()=>{throw Error('should pause')}});
 assert.equal(r.records.length,0);assert.equal(r.coverage.status,'partial');
});

test('duplicate stale marker cannot overwrite a native merge, even if its bot evidence is valid',async()=>{
 let lookups=0;
 const r=await collectRepo({...enabled,readPage:async()=>[{...fixture(last),merged_at:last.closedAt},fixture(last)],
  readBotComments:async()=>{lookups++;return [last.bot]}});
 assert.equal(lookups,0);assert.equal(r.records.length,1);
 assert.equal(r.records[0].mergeEvidence,'github-native');assert.equal(r.coverage.unresolvedBors,0);
});
