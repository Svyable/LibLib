// SPDX-License-Identifier: 0BSD
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,writeFile,rename,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {boards,readFreshSnapshot,sourceKind,freshDisposition,freshBoard,candidateKey} from '../docs/census/fresh/model.mjs';
import {readPinnedRemoval} from '../docs/reuse/removal.mjs';
import {gitDelta} from './fresh-lean-delta.mjs';
const ab=async p=>Uint8Array.from(await readFile(new URL('../docs/'+p,import.meta.url))).buffer;
const sr=await ab('census/fresh/snapshot.json'),su=await ab('census/surge/cohort.json');
const {snapshot,surge}=await readFreshSnapshot(sr,su);
const p=await ab('reuse/pilot.json'),r=await ab('reuse/removal.json');
const pilot=JSON.parse(new TextDecoder().decode(p)), removal=await readPinnedRemoval(p,r);
test('real 2026 pilot: ten coverage-only repos, no fabricated fresh rows, and scoped original impact',()=>{
  const b=boards(surge,snapshot,pilot,removal);
  assert.equal(b.coverage.length,10);assert.ok(b.coverage.every(x=>x.fresh===null));
  assert.deepEqual(b.fresh.repositories,[]);assert.deepEqual(b.fresh.contributors,[]);
  const [mel]=b.impact.repositories,[sven]=b.impact.contributors;
  assert.equal(b.impact.repositories.length,1);assert.equal(b.impact.contributors.length,1);
  assert.equal(mel.label,'matheconlib/matheconlib');
  assert.deepEqual([mel.verifiedEdges,mel.proofSites,mel.independentAccounts,mel.independentClientWorks,mel.consumerLibraries,mel.crossLibraryConsumers,mel.depth,mel.mergedConsumers,mel.beauty],[9,6,1,4,1,0,1,0,null]);
  assert.deepEqual([sven.verifiedEdges,sven.independentClientWorks,sven.independentAccounts,sven.beauty],[3,2,1,null]);
  assert.equal(b.impact.adapted,3);assert.equal(b.impact.unallocated,6);
  assert.equal(b.branches.find(x=>x.branch==='main').ahead,0);
  assert(b.branches.filter(x=>x.branch!=='main').every(x=>x.returnedFiles===300));
});
test('stale or forged snapshot and impact receipt fail closed',async()=>{
  const bad=structuredClone(snapshot);bad.impact.eventDates[0].actualHead='0'.repeat(40);
  await assert.rejects(()=>readFreshSnapshot(new TextEncoder().encode(JSON.stringify(bad)),su),/checksum mismatch/);
  assert.throws(()=>boards(surge,bad,pilot,removal),/impact event receipt mismatch/);
  assert.deepEqual(boards(surge,snapshot,pilot,null).impact.repositories,[]);
  const fake=structuredClone(snapshot);fake.fresh.reviewedReceipts=[{}];
  assert.throws(()=>boards(surge,fake,pilot,removal),/No reviewed fresh receipt/);
});
const sha=n=>n.repeat(40),digest=n=>n.repeat(64);
function candidate(extra={}){return {repo:'example/repo',repoId:'100',base:sha('a'),head:sha('b'),path:'X.lean',blob:sha('c'),declaration:'Example.test',
  statementSHA256:digest('d'),proofSHA256:digest('e'),algorithm:'lean-elaborated-expr-sha256-v1',toolchain:'leanprover/lean4:v4.36.0',
  manifestSHA256:digest('f'),lineageSHA256:digest('1'),publication:{kind:'verified-public-integration',at:'2026-12-31T23:59:59Z',url:'https://github.com/example/repo/pull/1'},actor:{id:'200',login:'example'},...extra}}
function receipt(c,extra={}){return {key:candidateKey(c),head:c.head,blob:c.blob,toolchain:c.toolchain,manifestSHA256:c.manifestSHA256,lineageSHA256:c.lineageSHA256,
  build:'https://github.com/example/repo/actions/runs/1',replay:'https://github.com/example/repo/actions/runs/2',axiomAudit:'https://github.com/example/repo/actions/runs/2',standardOnly:true,
  history:'complete',inventory:'complete',originReview:'complete-bounded',baseFiles:[],baseDeclarations:[],originDeclarations:[],actorId:c.actor.id,attribution:'exact-unique-contribution-author',...extra}}
test('synthetic controls: unchanged, renamed or inherited blobs; comment-only declarations; reproof/port',()=>{
  const c=candidate();
  assert.equal(sourceKind([{path:'Old.lean',blob:c.blob}],c),'inherited-or-moved-blob');
  assert.equal(freshDisposition(c,[receipt(c,{baseFiles:[{path:'Old.lean',blob:c.blob}]})]),'inherited');
  const previous={declaration:'Example.old',statementSHA256:c.statementSHA256,proofSHA256:c.proofSHA256};
  assert.equal(freshDisposition(c,[receipt(c,{baseDeclarations:[previous]})]),'inherited-renamed-or-comment-only');
  assert.equal(freshDisposition(c,[receipt(c,{originDeclarations:[{...previous,proofSHA256:digest('2')}]})]),'port-or-reproof');
});
test('synthetic controls: no self-attested/stale proof or capped inventory; UTC boundary and no credit from commit date',()=>{
  const c=candidate();
  assert.equal(freshDisposition(c,[]),'no-exact-reviewed-proof-receipt');
  assert.equal(freshDisposition(c,[receipt(c,{head:sha('0')})]),'no-exact-reviewed-proof-receipt');
  assert.equal(freshDisposition(c,[receipt(c,{inventory:'capped'})]),'incomplete-lineage');
  const late=candidate({publication:{kind:'verified-public-integration',at:'2027-01-01T00:00:00Z',url:c.publication.url}});
  assert.equal(freshDisposition(late,[receipt(late)]),'incomplete-or-out-of-window');
  const commit=candidate({publication:{...c.publication,kind:'commit-date-only'}});
  assert.equal(freshDisposition(commit,[receipt(commit)]),'incomplete-or-out-of-window');
});
test('synthetic controls: repeated exact declarations dedup; cross-repo ambiguity and unclear author fail closed',()=>{
  const c=candidate(),rr=receipt(c);assert.equal(freshBoard([c,c],[rr]).repositories[0].verifiedFresh,1);
  const other=candidate({repo:'another/repo',repoId:'101'});
  const dup=freshBoard([c,other],[rr,receipt(other)]);
  assert.equal(dup.ambiguous,1);assert.deepEqual(dup.repositories,[]);
  const withheld=freshBoard([c],[receipt(c,{attribution:'shared-unallocated'})]);
  assert.equal(withheld.repositories[0].verifiedFresh,1);assert.deepEqual(withheld.contributors,[]);
  assert.equal(withheld.unallocated,1);
});
test('local metadata adapter fails closed without complete object store or exact pins',()=>{
  assert.equal(gitDelta('/nonexistent','main','topic').eligibleFresh,null);
  assert.equal(gitDelta('/nonexistent',sha('a'),sha('b')).status,'unavailable-or-capped');
});

test('actual local Git control: moves and exact inherited blobs remain nonfresh, comment-only source remains candidate',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'liblib-fresh-synthetic-'));
  const git=(...args)=>execFileSync('git',['-C',dir,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
  try{
    git('init','-q');git('config','user.email','fixture@example.invalid');git('config','user.name','Synthetic test fixture');
    await writeFile(join(dir,'A.lean'),'theorem t : True := trivial\n');
    await writeFile(join(dir,'B.lean'),'theorem u : True := trivial\n');
    git('add','.');git('commit','-qm','synthetic baseline');const base=git('rev-parse','HEAD');
    await rename(join(dir,'A.lean'),join(dir,'Moved.lean'));
    await writeFile(join(dir,'B.lean'),'-- comment only\ntheorem u : True := trivial\n');
    git('add','.');git('commit','-qm','synthetic move and comment');const head=git('rev-parse','HEAD');
    const d=gitDelta(dir,base,head);
    assert.equal(d.status,'bounded-source-inventory');assert.equal(d.eligibleFresh,null);
    assert.deepEqual(d.rows.map(r=>[r.path,r.status]).sort(),[['A.lean','removed'],['B.lean','changed-source-candidate'],['Moved.lean','inherited-or-moved-blob']]);
  }finally{await rm(dir,{recursive:true,force:true})}
});
test('Top 100 cap and deterministic tie rank on synthetic qualifying rows',()=>{
  const rows=Array.from({length:103},(_,i)=>candidate({repo:'example/repo'+i,repoId:String(500+i),
    statementSHA256:i.toString(16).padStart(64,'0'),actor:{id:String(900+i),login:'account'+i}}));
  const ranked=freshBoard(rows,rows.map(c=>receipt(c)));
  assert.equal(ranked.repositories.length,100);assert.equal(ranked.contributors.length,100);
  assert(ranked.repositories.every(r=>r.rank===1));
});
