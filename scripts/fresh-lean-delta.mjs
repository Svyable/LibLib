// SPDX-License-Identifier: 0BSD
// Offline Git candidate inventory, *not* a theorem parser or proof checker.
// Caller supplies an existing non-shallow local object store; no fetch/checkout.
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const sha=x=>/^[a-f0-9]{40}$/.test(x);
const MAX_BYTES=12_000_000, MAX_ROWS=100_000;
const fail=(reason)=>({status:'unavailable-or-capped',reason,eligibleFresh:null});
export function gitDelta(directory,upstream,head) {
  if(!sha(upstream)||!sha(head))return fail('Exact commit pins required');
  const git=(...args)=>execFileSync('git',['--no-replace-objects','-C',directory,...args],
    {encoding:'utf8',maxBuffer:MAX_BYTES,timeout:30000,stdio:['ignore','pipe','pipe']});
  try{
    if(git('rev-parse','--is-shallow-repository').trim()!=='false')return fail('Shallow object store');
    if(git('rev-parse',upstream+'^{commit}').trim()!==upstream||
       git('rev-parse',head+'^{commit}').trim()!==head)return fail('Object identity mismatch');
    const bases=git('merge-base','--all',upstream,head).trim().split('\n');
    if(bases.length!==1||!sha(bases[0]))return fail('Missing or ambiguous merge base');
    const base=bases[0];
    const read=commit=>{
      const records=git('ls-tree','-r','-z',commit).split('\0').filter(Boolean);
      if(records.length>MAX_ROWS)throw Error('Tree row cap exceeded');
      return records.flatMap(r=>{
        const m=r.match(/^([0-7]+) blob ([a-f0-9]{40})\t([\s\S]+)$/);
        if(!m||!m[3].endsWith('.lean'))return [];
        if(!['100644','100755'].includes(m[1]))throw Error('Nonregular Lean path');
        return [{path:m[3],blob:m[2]}];
      });
    };
    const older=read(base),newer=read(head),paths=new Set(newer.map(x=>x.path));
    const samePath=new Map(older.map(x=>[x.path,x.blob])),oldBlobs=new Set(older.map(x=>x.blob));
    // Use indexed equivalent of sourceKind, avoiding quadratic inventory scans.
    const rows=newer.map(f=>({...f,status:samePath.get(f.path)===f.blob?'unchanged-path':
      oldBlobs.has(f.blob)?'inherited-or-moved-blob':samePath.has(f.path)?'changed-source-candidate':'new-source-candidate'}));
    rows.push(...older.filter(f=>!paths.has(f.path)).map(f=>({...f,status:'removed'})));
    return {status:'bounded-source-inventory',base,upstream,head,baselineLeanPaths:older.length,
      headLeanPaths:newer.length,eligibleFresh:null,rows,limits:'Git blobs only; comment changes and theorem deltas require exact elaborated inventories and reviewed proof receipts.'};
  }catch(e){return fail(e.code==='ENOBUFS'?'Tree byte cap exceeded':'Local objects, comparison or process unavailable')}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  if(process.argv.length!==5)throw Error('usage: node scripts/fresh-lean-delta.mjs LOCAL_GIT_DIR UPSTREAM_SHA HEAD_SHA');
  console.log(JSON.stringify(gitDelta(...process.argv.slice(2)),null,2));
}
