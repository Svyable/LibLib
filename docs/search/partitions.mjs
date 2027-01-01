// SPDX-License-Identifier: 0BSD
// Repository-level declaration metadata; parts are transport, never extra projects.
const sha=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const git=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const positive=n=>natural(n)&&n>0;
const slug=s=>typeof s==='string'&&/^[\w.-]+\/[\w.-]+$/.test(s);
const kinds=new Set(['def','lemma','theorem','instance','structure','axiom','inductive','class','opaque','abbrev']);
const file=s=>typeof s==='string'&&/^decls\/[\w.-]+\.bin$/.test(s);
export function validKindCounts(c,n){
  return c!==null&&typeof c==='object'&&!Array.isArray(c)&&
    Object.entries(c).every(([k,v])=>kinds.has(k)&&positive(v))&&
    Object.values(c).reduce((a,b)=>a+b,0)===n;
}
export function validPart(p){
  return positive(p?.count)&&p.count<=250000&&file(p.file)&&sha(p.sha256)&&sha(p.jsonSha256)&&
    positive(p.rawBytes)&&p.rawBytes<=32*1024*1024&&positive(p.bytes)&&
    validKindCounts(p.kindCounts,p.count);
}
export function validDeclarationProject(p){
  if(!slug(p?.repo)||!git(p.head)||!positive(p.inputCount)||!positive(p.count)||p.count>p.inputCount)return false;
  if(!Array.isArray(p.partitions))return file(p.file)&&sha(p.sha256)&&sha(p.jsonSha256);
  if(p.corpusComplete!==true||!positive(p.sourceShards)||!Array.isArray(p.blobs)||
    p.blobs.length!==p.sourceShards||!p.blobs.every(git)||
    p.receipt!=='recon/lean-law-disk-45.json'||p.independentReceipt!=='recon/lean-law-disk-45-independent.json'||
    !p.partitions.length||!validKindCounts(p.kindCounts,p.count)||!p.synopsis||
    p.synopsis.file!=='decls/law-synopsis.json'||!sha(p.synopsis.sha256)||!positive(p.synopsis.bytes)||
    p.synopsis.bytes>4*1024*1024)return false;
  const files=new Set(),ids=new Set(),all={};let count=0,bytes=0,last=0;
  for(const [i,part] of p.partitions.entries()){
    if(!validPart(part)||typeof part.id!=='string'||ids.has(part.id)||files.has(part.file)||
      part.ordinal!==i+1||!positive(part.firstOrdinal)||!positive(part.lastOrdinal)||
      part.firstOrdinal<=last||part.lastOrdinal<part.firstOrdinal||
      part.lastOrdinal-part.firstOrdinal+1<part.count||part.lastOrdinal>p.inputCount)return false;
    ids.add(part.id);files.add(part.file);last=part.lastOrdinal;count+=part.count;bytes+=part.bytes;
    for(const [k,v] of Object.entries(part.kindCounts))all[k]=(all[k]||0)+v;
  }
  return count===p.count&&bytes===p.bytes&&Object.keys(all).length===Object.keys(p.kindCounts).length&&
    Object.entries(all).every(([k,v])=>p.kindCounts[k]===v);
}
export function validDeclarationProjects(projects){
  if(!Array.isArray(projects))return false;
  const names=new Set(),files=new Set();
  for(const p of projects){
    if(!validDeclarationProject(p)||names.has(p.repo.toLowerCase()))return false;
    names.add(p.repo.toLowerCase());
    for(const item of p.partitions||[p]){
      if(files.has(item.file))return false;
      files.add(item.file);
    }
  }
  return true;
}
export function flattenProjects(projects){
  if(!validDeclarationProjects(projects))throw Error('Invalid declaration partition metadata');
  return projects.flatMap(p=>p.partitions?p.partitions.map(part=>({...part,repo:p.repo,head:p.head,synopsis:p.synopsis})):p);
}
