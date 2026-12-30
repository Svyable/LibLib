// SPDX-License-Identifier: 0BSD
// Run from the LibLib root. Read-only with respect to the provided checkout.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {gunzipSync,gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const source = {
  repo:'ricfulop/mit-cba-gigalean', revision:'f93da79ad0e0a372f30e41940da80744e41315c9',
  manifest:'a677157053e6b047d259637f71bc9cca6a5aaf95', inventory:'d0f626e74e11cdfcffc5b467d629a1817a4af80e'
};
const sample = [
  'leanprover-community/mathlib4','leanprover-community/physlib','matheconlib/matheconlib',
  'TauCetiProject/TauCeti','google-deepmind/formal-conjectures','FormalChem/FormalChem','leanprover/lean4',
  'leanprover-community/batteries','leanprover-community/aesop','leanprover/cslib','FormalChem/chemlib',
  'englib-community/Englib','google-deepmind/formal-quantum-computation','ImperialCollegeLondon/FLT',
  'math-yiluo/Langlands-lib','Svyable/500','Svyable/erdos-460','Svyable/erdos-650'
];
const out='docs/finder';
const mode=process.argv[2];
const dir=process.argv[3];
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const blob=bytes=>createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
const local=file=>readFileSync(join(out,file));
const validPath=s=>typeof s==='string' && s.endsWith('.lean') && s.split('/').every(t=>t&&t!=='.'&&t!=='..');

function checkCatalog(records) {
  assert.equal(records.length,7440);
  assert.equal(new Set(records.map(r=>r[0].toLowerCase())).size,records.length);
  let total=0;
  for (const [repo,head,files,domainCounts,cut,primary,toolchain,cached,tier,discovery] of records) {
    assert.match(repo,/^(gitlab\.com:)?[\w.-]+\/[\w.-]+$/);
    assert.ok(repo.split('/').every(x=>x!=='.' && x!=='..'));
    assert.match(head,/^[a-f0-9]{40}([a-f0-9]{24})?$/);
    assert.ok(Number.isSafeInteger(files) && files>=0);
    assert.equal(typeof cut,'boolean');
    assert.equal(typeof cached,'boolean');
    assert.ok(toolchain==null || typeof toolchain==='string');
    assert.ok(tier && discovery && (primary||!files));
    const counts=Object.values(domainCounts);
    assert.ok(counts.every(n=>Number.isSafeInteger(n)&&n>0));
    assert.equal(counts.reduce((n,x)=>n+x,0),files);
    total+=files;
  }
  assert.equal(total,12058449);
  const lookup = new Map(records.map(r=>[r[0],r]));
  for(const r of JSON.parse(local('breadth.json')).libraries){
    const row=lookup.get(r.repo);
    if(r.status==='missing'){assert.equal(row,undefined);continue;}
    assert.equal(row[1],r.head);
    assert.deepEqual(row[3],r.domains);
    assert.equal(row[4],r.status==='truncated');
  }
  return lookup;
}

function check(){
  const meta=JSON.parse(local('catalog.json'));
  assert.deepEqual(meta.source,source);
  const records=JSON.parse(local('projects.json'));
  assert.equal(hash(local('projects.json')),meta.sha256);
  const lookup=checkCatalog(records);
  assert.deepEqual(meta.modules.map(p=>p.repo),sample);
  for(const p of meta.modules){
    const row=lookup.get(p.repo), compressed=local(p.file);
    assert.equal(hash(compressed),p.sha256);
    const payload=gunzipSync(compressed), paths=JSON.parse(payload);
    assert.equal(hash(payload),p.jsonSha256);
    assert.ok(paths.every(validPath));
    assert.equal(new Set(paths).size,paths.length);
    assert.equal(paths.length,p.count);
    assert.equal(p.count,row[2]);
    assert.equal(p.head,row[1]);
  }
  console.log(records.length,'Lean 4 sources,',meta.modules.length,'module indexes,',
    meta.modules.reduce((n,r)=>n+r.count,0),'paths');
}

function build() {
  function input(path,sha) {
    const data=readFileSync(join(dir,path));
    if(sha) assert.equal(blob(data),sha,path);
    return data;
  }
  const m=JSON.parse(input('index/manifest.json',source.manifest));
  // The transport projection is also accepted for a segmented read of api/repos.json.
  // The independent manifest binds every repository, commit and file count.
  const rows=process.argv.includes('--projected')
    ? JSON.parse(input('api/projection.json'))
    : JSON.parse(input('api/repos.json',source.inventory)).repositories.map(v=>[
        v.full_name,v.head_sha,v.formal_files,v.domain_counts,v.truncated,v.primary_domain,
        v.lean_toolchain,v.sync_status?.startsWith('cached_on_error')||false
      ]);
  const lookup=new Map(rows.map(r=>[r[0],r]));
  assert.equal(lookup.size,m.shards.length);
  const entries=m.shards.filter(v=>v.proof_assistant==='lean4');
  const projects=entries.map(v=>{
    const row=lookup.get(v.repo);
    assert.equal(row[1],v.head_sha);
    assert.equal(row[2],v.formal_files);
    return [...row,v.tier,v.discovery_source];
  });
  checkCatalog(projects);
  const json=JSON.stringify(projects)+'\n';
  const meta={schema:1,source,observedAt:m.checked_at_utc,sha256:hash(json),
    columns:['repo','head','files','domainCounts','truncated','primary','toolchain','cached','tier','discovery'],
    modules:[]};
  mkdirSync(join(out,'modules'),{recursive:true});
  for (const repo of sample) {
    const project=entries.find(v=>v.repo===repo);
    const paths=[],blobs=[];
    for (const file of project.files) {
      assert.match(file,/^index\/repos\/[\w.-]+\.jsonl\.gz$/);
      const bytes=input(file);
      blobs.push(blob(bytes));
      for(const line of gunzipSync(bytes).toString().trim().split('\n')){
        const v=JSON.parse(line);
        assert.ok(v.r===repo && v.e==='.lean' && v.a==='lean4' && validPath(v.p));
        assert.equal(v.m,v.p.slice(0,-5).replaceAll('/','.'));
        paths.push(v.p);
      }
    }
    assert.equal(paths.length,project.formal_files);
    assert.equal(paths.length,new Set(paths).size);
    const file='modules/'+repo.replace('/','__')+'.bin';
    const payload=JSON.stringify(paths);
    const compressed=gzipSync(payload,{level:9});
    const item={repo,head:project.head_sha,count:paths.length,file,blobs,
      sha256:hash(compressed),jsonSha256:hash(payload)};
    if(mode==='--write')writeFileSync(join(out,file),compressed);
    else {
      const expected=JSON.parse(local('catalog.json')).modules.find(v=>v.repo===repo);
      assert.deepEqual({...item,sha256:expected.sha256},expected);
      item.sha256=expected.sha256;
    }
    meta.modules.push(item);
  }
  if (mode==='--write'){
    writeFileSync(join(out,'projects.json'),json);
    writeFileSync(join(out,'catalog.json'),JSON.stringify(meta,null,2)+'\n');
  } else assert.deepEqual(meta,JSON.parse(local('catalog.json')));
}
if(mode!=='--check'){
  assert.ok(['--write','--replay'].includes(mode)&&dir,'Use --check or --write/--replay SOURCE');
  build();
}
check();
