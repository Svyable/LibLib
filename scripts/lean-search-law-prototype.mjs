// SPDX-License-Identifier: 0BSD
// Experimental one-source-shard legal declaration projection. Does not write docs/search.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createReadStream,mkdirSync,readFileSync,statSync,writeFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {createGunzip,gzipSync} from 'node:zlib';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

export const provider={
  repo:'ricfulop/mit-cba-gigalean',revision:'f93da79ad0e0a372f30e41940da80744e41315c9',
  manifest:'index/decls_manifest.json',manifestBlob:'831e5b2a261f3e4b2d22c4ac0108597ee0a53fd2',
  checkedAt:'2026-12-08T15:45:40Z'
};
export const law={
  repo:'lexifina/lean-us-law',head:'9f8e368526c7a6db4af7a6f9f699249053ca071f',
  providerRows:3677434,providerShards:45,providerBytes:40552161,
  shard:'index/decls/lexifina__lean-us-law__part01.jsonl.gz',shardBlob:'20edcfb601e912fd28460fc332142d3b427a02b8',shardBytes:1062305
};
export const limits={rows:25000,rawBytes:8*1024*1024,sourceRows:150000,sourceRawBytes:64*1024*1024,lineBytes:1024*1024};
const kinds=new Set(['def','lemma','theorem','instance','structure','axiom','inductive','class','opaque','abbrev']);
const sha256=b=>createHash('sha256').update(b).digest('hex');
const gitHash=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
function safePath(p){
  return typeof p==='string'&&p.endsWith('.lean')&&!/[\\\x00-\x1f]/.test(p)&&
    p.split('/').every(x=>x&&x!=='.'&&x!=='..');
}
export function checkedTuple(row){
  const {r,n,k,p,l}=row;
  assert.equal(r,law.repo,'Unexpected project in legal source shard');
  assert.ok(typeof n==='string'&&n.trim()&&!/[\x00-\x1f]/.test(n),'Invalid declaration name');
  assert.ok(kinds.has(k),'Invalid declaration kind');
  assert.ok(safePath(p),'Invalid Lean path');
  assert.ok(Number.isSafeInteger(l)&&l>=1,'Invalid source line');
  return [n,k,p,l];
}
function checkManifest(bytes){
  assert.equal(gitHash(bytes),provider.manifestBlob,'Unexpected manifest Git blob');
  const m=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  assert.equal(m.checked_at_utc,provider.checkedAt);
  assert.equal(m.repo_count,31);assert.equal(m.decl_count,4367585);
  const p=m.repositories.find(r=>r.repo===law.repo);
  assert.ok(p);assert.equal(p.head_sha,law.head);assert.equal(p.decl_count,law.providerRows);
  assert.equal(p.gz_bytes,law.providerBytes);assert.equal(p.shard_files.length,law.providerShards);
  assert.equal(p.shard_files[0],law.shard);
}
async function hashCompressed(path){
  assert.equal(statSync(path).size,law.shardBytes,'Unexpected compressed size');
  const git=createHash('sha1').update('blob '+law.shardBytes+'\0'),sha=createHash('sha256');
  let count=0;
  for await(const bytes of createReadStream(path)){count+=bytes.length;git.update(bytes);sha.update(bytes);}
  assert.equal(count,law.shardBytes);assert.equal(git.digest('hex'),law.shardBlob,'Unexpected source Git blob');
  return sha.digest('hex');
}
async function* readLines(path,stats){
  const decoder=new TextDecoder('utf-8',{fatal:true});
  const stream=createReadStream(path).pipe(createGunzip());
  let pending='';
  for await(const b of stream){
    stats.rawBytes+=b.length;
    assert.ok(stats.rawBytes<=limits.sourceRawBytes,'Decoded source exceeds budget');
    const all=pending+decoder.decode(b,{stream:true});
    const lines=all.split('\n');pending=lines.pop();
    assert.ok(Buffer.byteLength(pending)<=limits.lineBytes,'Incomplete line exceeds budget');
    for(const line of lines){
      assert.ok(line&&Buffer.byteLength(line)<=limits.lineBytes,'Empty or oversized source line');
      yield line;
    }
  }
  pending+=decoder.decode();
  if(pending){assert.ok(Buffer.byteLength(pending)<=limits.lineBytes);yield pending;}
}

// Exact encounter-order dedup for ONE pinned source shard. The seen set has
// an explicit hard row bound. Complete-corpus dedup must be disk-backed and
// retain the minimum global ordinal; do not concatenate these receipts blindly.
export async function projectLines(lines,emit,{rows:rowLimit=limits.rows}={}){
  assert.ok(Number.isSafeInteger(rowLimit)&&rowLimit>0&&rowLimit<=limits.rows);
  const seen=new Set();let paths=new Map(),rows=[],inputRows=0,uniqueRows=0,part=0,firstOrdinal=0,lastOrdinal=0;
  const flush=async()=>{
    if(!rows.length)return;
    const raw=Buffer.from(JSON.stringify({paths:[...paths.keys()],rows}));
    assert.ok(raw.length<=limits.rawBytes,'Output partition exceeds decoded byte budget');
    await emit(raw,{ordinal:++part,count:rows.length,paths:paths.size,firstOrdinal,lastOrdinal});
    paths=new Map();rows=[];
  };
  for await(const line of lines){
    inputRows++;assert.ok(inputRows<=limits.sourceRows,'Prototype source-row cap exceeded');
    const [name,kind,path,l]=checkedTuple(JSON.parse(line));
    const key=JSON.stringify([name,kind,path,l]);
    if(seen.has(key))continue;
    seen.add(key);uniqueRows++;
    if(!rows.length)firstOrdinal=inputRows;
    lastOrdinal=inputRows;
    if(!paths.has(path))paths.set(path,paths.size);
    rows.push([name,kind,paths.get(path),l]);
    if(rows.length===rowLimit)await flush();
  }
  await flush();
  assert.ok(uniqueRows>0&&inputRows>=uniqueRows,'Empty source shard');
  return {inputRows,uniqueRows,duplicateRows:inputRows-uniqueRows,partitions:part};
}

export async function runPrototype(cache,out){
  const manifest=resolve(cache,provider.manifest),path=resolve(cache,law.shard);
  assert.ok(statSync(manifest).size<=1024*1024,'Manifest exceeds budget');
  checkManifest(readFileSync(manifest));
  const sourceSha256=await hashCompressed(path);
  // New isolated output only. The receipt is published last, never on failure.
  mkdirSync(out);mkdirSync(resolve(out,'decls'));
  const rawStats={rawBytes:0},parts=[];
  const counts=await projectLines(readLines(path,rawStats),async(raw,part)=>{
    const id='law-prototype-p01-'+String(part.ordinal).padStart(3,'0');
    const file='decls/'+id+'.bin',blob=gzipSync(raw,{level:9});
    writeFileSync(resolve(out,file),blob);
    parts.push({id,repo:law.repo,head:law.head,file,...part,
      rawBytes:raw.length,bytes:blob.length,jsonSha256:sha256(raw),sha256:sha256(blob)});
  });
  assert.equal(parts.reduce((n,p)=>n+p.count,0),counts.uniqueRows);
  const receipt={schemaVersion:1,scope:'Offline single-source-shard prototype; not served by Lean Search.',
    corpusComplete:false,served:false,verifiedSourceShards:1,source:provider,project:law,
    attribution:'GigaLean, MIT CBA / Ric Fulop (2026), MIT license. Upstream source files retain their own licenses.',
    limits,sourceSha256,sourceRawBytes:rawStats.rawBytes,...counts,parts};
  writeFileSync(resolve(out,'receipt.json'),JSON.stringify(receipt,null,2)+'\n');
  return receipt;
}
function fetch(cache){
  for(const [file,blob] of [[provider.manifest,provider.manifestBlob],[law.shard,law.shardBlob]]){
    const url='https://raw.githubusercontent.com/'+provider.repo+'/'+provider.revision+'/'+file;
    const got=spawnSync('curl',['--fail','--silent','--show-error','--location',
      '--max-time','60','--max-filesize','8388608',url],{maxBuffer:9*1024*1024});
    assert.equal(got.status,0,'Unable to fetch exact public source '+file+': '+got.stderr);
    assert.equal(gitHash(got.stdout),blob,'Unexpected source Git blob '+file);
    const dest=resolve(cache,file);mkdirSync(dirname(dest),{recursive:true});writeFileSync(dest,got.stdout);
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const args=process.argv.slice(2);
  if(args[0]==='--fetch'){assert.equal(args.length,2,'Use --fetch CACHE');fetch(args[1]);}
  else{
    assert.equal(args.length,2,'Use CACHE NEW_OUTPUT_DIRECTORY');
    const start=performance.now(),r=await runPrototype(args[0],args[1]);
    console.log(JSON.stringify({source:r.project.shard,inputRows:r.inputRows,uniqueRows:r.uniqueRows,
      duplicateRows:r.duplicateRows,partitions:r.partitions,rawBytes:r.sourceRawBytes,
      outputBytes:r.parts.reduce((n,p)=>n+p.bytes,0),elapsedMs:Math.round(performance.now()-start),
      maxRssKiB:process.resourceUsage().maxRSS}));
  }
}
