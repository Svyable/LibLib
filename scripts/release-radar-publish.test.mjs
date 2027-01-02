import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {validateSnapshot,publicationDecision} from '../docs/radar/validate.mjs';
const seed=JSON.parse(await readFile(new URL('../docs/radar/snapshot.json',import.meta.url),'utf8'));
const clone=x=>JSON.parse(JSON.stringify(x));
const nextAt='2027-01-02T00:10:00Z';
function candidate(at=nextAt){const x=clone(seed);x.observedAt=at;x.poll={kind:'github-rest',attemptedAt:at,requests:28,blocked:null};return x}
function change(){const x=candidate(),r=x.sources.find(r=>r.name==='openai/math');r.head='c'.repeat(40);r.lastChecked=x.observedAt;r.lastAttempt=x.observedAt;r.lastHeadObserved=x.observedAt;
 const e={id:r.id,name:r.name,kind:'head-observed',revision:r.head,head:r.head,observedAt:x.observedAt,key:r.id+':head-observed:'+r.head};
 x.events.unshift(e);x.seen[e.key]=e.observedAt;return x}
test('seed actual public IDs, source pins and no ranking state',()=>{
 validateSnapshot(seed);
 assert.equal(seed.sources.length,8);
 assert.equal(seed.inventory.complete,false);
 assert.ok(seed.sources.some(r=>r.id==='1521115544'&&r.name==='Svyable/erdos-693'));
 assert.ok(seed.sources.some(r=>r.id==='1521115204'&&r.name==='Svyable/erdos-714'));
 assert.equal(publicationDecision(seed,candidate()).reason,'unchanged');
 assert.equal(publicationDecision(seed,candidate('2027-01-02T00:30:00Z')).reason,'heartbeat');
 assert.equal(publicationDecision(seed,change()).events.length,1);
});
test('negative schema, altered history, unknown versus zero, malicious receipt',()=>{
 for(const mutate of [
   x=>x.sources[0].head='not-sha',
   x=>x.sources[0].rank=1,
   x=>x.sources.push({...x.sources[0]}),
   x=>x.inventory.repositories[0].name='SomeoneElse/private',
   x=>x.events[0].key='../../source',
   x=>x.cache['/users/Svyable/repos?type=owner&sort=updated&direction=desc&per_page=100&page=1']={etag:null,value:[{id:'3',name:'SomeoneElse/private',branch:'main'}],next:false},
   x=>x.secret='do-not-accept'
 ]){const x=candidate();mutate(x);assert.throws(()=>validateSnapshot(x));}
 const x=candidate();delete x.seen[Object.keys(x.seen)[0]];assert.throws(()=>publicationDecision(seed,x));
 const y=change();y.events.shift();assert.throws(()=>publicationDecision(seed,y));
 const z=candidate();z.sources[0].status='partial';z.sources[0].blob=null;z.sources[0].error='http-404';assert.equal(publicationDecision(seed,z).reason,'changed');
});
test('actual data-only Git staging: exact base, no overwrite, path rejection',async()=>{
 const root=await mkdtemp(join(tmpdir(),'release-radar-test-'));
 const repo=join(root,'data'),candidatePath=join(root,'candidate.json'),basePath=join(root,'base.txt');
 const run=(...args)=>execFileSync('git',args,{cwd:repo,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
 const publisher=resolve('scripts/release-radar-publish.mjs');
 const publish=()=>execFileSync(process.execPath,[publisher,repo,candidatePath,basePath],{encoding:'utf8',stdio:['ignore','pipe','pipe']});
 try{
  await mkdir(join(repo,'docs/radar'),{recursive:true});
  await writeFile(join(repo,'docs/radar/live.json'),JSON.stringify(seed));
  run('init','-q');run('add','.');run('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','seed');
  const base=run('rev-parse','HEAD');await writeFile(basePath,base+'\n');
  await writeFile(candidatePath,JSON.stringify(candidate()));assert.match(publish(),/unchanged/);assert.equal(run('status','--porcelain'),'');
  await writeFile(candidatePath,JSON.stringify(change()));assert.match(publish(),/"events":1/);
  const diff=run('diff','--cached','--name-status');assert.match(diff,/M\tdocs\/radar\/live.json/);assert.match(diff,/A\tdocs\/radar\/observations\/[a-f0-9]{64}\.json/);
  assert.equal(diff.split('\n').length,2);assert.throws(publish);
  run('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','data change');
  assert.throws(publish); // stale base hash must fail
  await writeFile(basePath,run('rev-parse','HEAD')+'\n');
  const event=diff.split('\n').find(l=>l.startsWith('A\t')).split('\t')[1];
  const unchangedReceipt=await readFile(join(repo,event),'utf8');
  const y=change();y.observedAt='2027-01-02T00:45:00Z';y.poll.attemptedAt=y.observedAt;await writeFile(candidatePath,JSON.stringify(y));
  assert.match(publish(),/"reason":"heartbeat"/);assert.equal(await readFile(join(repo,event),'utf8'),unchangedReceipt);
  run('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','heartbeat');
  await writeFile(join(repo,'unexpected.txt'),'not radar data');run('add','unexpected.txt');run('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','wrong branch');
  await writeFile(basePath,run('rev-parse','HEAD')+'\n');assert.throws(publish);
 }finally{await rm(root,{recursive:true,force:true})}
});
