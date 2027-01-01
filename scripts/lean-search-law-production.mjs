// SPDX-License-Identifier: 0BSD
// Bind the already independently replayed legal corpus to bounded public assets.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {normalize} from '../docs/search/search.mjs';
import {BITS,BYTE_COUNT,SEEDS,addNormalized} from '../docs/search/trigrams.mjs';
import {validDeclarationProject,validDeclarationProjects} from '../docs/search/partitions.mjs';
const docs=new URL('../docs/',import.meta.url),root=new URL('search/',docs);
const manifest=new URL('declarations.json',root),synpath='decls/law-synopsis.json';
const sha=b=>createHash('sha256').update(b).digest('hex');
const git=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const read=(path,pin)=>{const b=readFileSync(new URL(path,docs));assert.equal(git(b),pin,path);return JSON.parse(b);};
const safePath=p=>typeof p==='string'&&p.endsWith('.lean')&&!/[\\\x00-\x1f]/.test(p)&&p.split('/').every(x=>x&&x!=='.'&&x!=='..');
const kinds=new Set(['def','lemma','theorem','instance','structure','axiom','inductive','class','opaque','abbrev']);
const ordered=c=>Object.fromEntries(Object.entries(c).sort(([a],[b])=>a.localeCompare(b)));

export const declarationFormat='Gzip JSON with paths and rows, optionally ordered project partitions. Each row contains the reported name, kind, zero-based path index and one-based line. Identical tuples within a project collapse. No proof bodies or documentation are copied.';

export function buildLawEntry({writeSynopsis=false}={}){
  const receipt=read('recon/lean-law-disk-45.json','f24108e8704cdfef23cacd16279b03a93f31d184'),
    independent=read('recon/lean-law-disk-45-independent.json','d309ff3f9a94574af10acc61fdf3fcfff1c95f41'),
    pins=JSON.parse(readFileSync(new URL('recon/lean-law-source-pins.json',docs)));
  const project=receipt.project;
  assert.equal(receipt.providerRevision,'f93da79ad0e0a372f30e41940da80744e41315c9');
  assert.equal(receipt.manifestBlob,'831e5b2a261f3e4b2d22c4ac0108597ee0a53fd2');
  assert.equal(receipt.corpusComplete,true);assert.equal(receipt.served,false);
  assert.equal(receipt.verifiedSourceShards,45);assert.equal(receipt.sourceReceipts.length,45);
  assert.equal(receipt.sourceRows,3677434);assert.equal(receipt.uniqueRows,3677434);
  assert.equal(receipt.sourceBytes,40552161);assert.equal(receipt.withinShardDuplicates,0);assert.equal(receipt.crossShardDuplicates,0);
  assert.equal(independent.corpusComplete,true);assert.equal(independent.served,false);
  assert.equal(independent.verifiedSourceShards,45);assert.equal(independent.verifiedOutputPartitions,148);
  assert.equal(independent.uniqueRows,receipt.uniqueRows);assert.equal(independent.sourceRows,receipt.sourceRows);
  assert.equal(independent.providerRevision,receipt.providerRevision);assert.equal(independent.manifestBlob,receipt.manifestBlob);
  assert.deepEqual(independent.project,project);assert.deepEqual(pins.project,project);
  assert.deepEqual(independent.oracle.kindCounts,receipt.kindCounts);
  assert.deepEqual(receipt.sourceReceipts.map(({path,blob,bytes})=>({path,blob,bytes})),pins.sourceShards);
  assert.deepEqual(independent.sourceChecks.map(s=>[s.sourceShard,s.inputRows,s.sourceGitBlob]),
    receipt.sourceReceipts.map(s=>[s.sourceShard,s.inputRows,s.blob]));
  const partitions=[],entries=[],uniquePaths=new Set(),totalKinds={};let total=0,bytes=0,last=0;
  for(const [i,p] of receipt.parts.entries()){
    const id='law-'+String(i+1).padStart(3,'0'),file='decls/'+id+'.bin';
    assert.equal(p.ordinal,i+1);assert.equal(p.firstOrdinal,last+1);assert.equal(p.lastOrdinal-p.firstOrdinal+1,p.count);
    assert.ok(p.count<=25000&&p.rawBytes<=8*1024*1024);last=p.lastOrdinal;
    const compressed=readFileSync(new URL(file,root));
    assert.equal(compressed.length,p.bytes,file);assert.equal(sha(compressed),p.sha256,file);
    const raw=gunzipSync(compressed,{maxOutputLength:8*1024*1024});
    assert.equal(raw.length,p.rawBytes);assert.equal(sha(raw),p.jsonSha256,file);
    const {paths,rows}=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));
    assert.equal(paths.length,p.paths);assert.equal(new Set(paths).size,paths.length);assert.equal(rows.length,p.count);
    const bits=new Uint8Array(BYTE_COUNT),seen=new Set(),used=new Set(),counts={};
    for(const path of paths){assert.ok(safePath(path),path);uniquePaths.add(path);addNormalized(bits,normalize(path));}
    for(const row of rows){
      assert.equal(row.length,4);const [name,kind,pi,line]=row;
      assert.ok(typeof name==='string'&&name.trim()&&!/[\x00-\x1f]/.test(name)&&kinds.has(kind));
      assert.ok(Number.isSafeInteger(pi)&&pi>=0&&pi<paths.length&&Number.isSafeInteger(line)&&line>=1);
      const key=JSON.stringify(row);assert.ok(!seen.has(key),'duplicate in partition');seen.add(key);used.add(pi);
      counts[kind]=(counts[kind]||0)+1;totalKinds[kind]=(totalKinds[kind]||0)+1;
      addNormalized(bits,normalize(name));
    }
    assert.equal(used.size,paths.length);assert.deepEqual(ordered(counts),p.kindCounts);
    total+=p.count;bytes+=p.bytes;
    partitions.push({id,file,ordinal:p.ordinal,count:p.count,paths:p.paths,firstOrdinal:p.firstOrdinal,lastOrdinal:p.lastOrdinal,
      rawBytes:p.rawBytes,bytes:p.bytes,sha256:p.sha256,jsonSha256:p.jsonSha256,kindCounts:p.kindCounts});
    entries.push({id,jsonSha256:p.jsonSha256,bits:Buffer.from(bits).toString('base64')});
  }
  assert.equal(partitions.length,148);assert.equal(total,receipt.uniqueRows);assert.equal(last,total);
  assert.deepEqual(ordered(totalKinds),receipt.kindCounts);
  const synopsis=Buffer.from(JSON.stringify({schemaVersion:1,bitCount:BITS,seeds:SEEDS,repo:project.repo,head:project.head,entries})+'\n');
  if(writeSynopsis)writeFileSync(new URL(synpath,root),synopsis);
  else assert.ok(readFileSync(new URL(synpath,root)).equals(synopsis),'Synopsis is not exact deterministic recomputation');
  const entry={id:'law',repo:project.repo,head:project.head,inputCount:receipt.sourceRows,count:total,
    paths:uniquePaths.size,bytes,corpusComplete:true,sourceShards:pins.sourceShards.length,kindCounts:receipt.kindCounts,blobs:pins.sourceShards.map(p=>p.blob),
    receipt:'recon/lean-law-disk-45.json',independentReceipt:'recon/lean-law-disk-45-independent.json',
    synopsis:{file:synpath,bytes:synopsis.length,sha256:sha(synopsis)},partitions};
  assert.ok(validDeclarationProject(entry));
  return entry;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const mode=process.argv[2];
  assert.ok(mode==='--write'||mode==='--check','Use --write or --check');
  const info=JSON.parse(readFileSync(manifest));
  const entry=buildLawEntry({writeSynopsis:mode==='--write'});
  if(mode==='--write'){
    info.projects=info.projects.filter(p=>p.repo!==entry.repo);
    assert.equal(info.projects.length,30,'Preserve exactly the 30 existing non-law receipts');
    info.projects.push(entry);assert.ok(validDeclarationProjects(info.projects));
    info.count=info.projects.reduce((n,p)=>n+p.count,0);
    info.coverage.indexedProjects=info.projects.length;
    info.coverage.indexedInputRows=info.projects.reduce((n,p)=>n+p.inputCount,0);
    info.format=declarationFormat;
    writeFileSync(manifest,JSON.stringify(info,null,2)+'\n');
  }else assert.deepEqual(info.projects.find(p=>p.repo===entry.repo),entry);
  console.log(entry.repo,entry.count,'locations',entry.partitions.length,'parts',entry.paths,'distinct paths',
    entry.synopsis.bytes,'synopsis bytes');
}
