// SPDX-License-Identifier: 0BSD
// Read source as bytes only. Never load or run a donor module.
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {reviewedSnapshot,sourceURL} from '../docs/declarations/lineage-model.mjs'

const data=await reviewedSnapshot(await readFile(new URL('../docs/declarations/lineage.json',import.meta.url),'utf8'))
const cache=new Map()
const local=process.argv[2]
async function lines(r){
 const url=sourceURL(r).replace('https://github.com/','https://raw.githubusercontent.com/').replace('/blob/','/').split('#')[0]
 if(!cache.has(url)){
  const bytes=local?await readFile(local+'/'+r.blob):await download(url)
  assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),r.blob,url)
  cache.set(url,new TextDecoder('utf-8',{fatal:true}).decode(bytes).split(/\r?\n/))
 }
 return cache.get(url)
}
async function download(url){
 for(let attempt=1;;attempt++){
  try{
   const response=await fetch(url,{signal:AbortSignal.timeout(20000),redirect:'error'})
   if(!response.ok)throw Error(url+' HTTP '+response.status)
   const bytes=Buffer.from(await response.arrayBuffer())
   assert.ok(bytes.length<2_000_000,'Unexpected source size')
   return bytes
  }catch(e){
   if(attempt===3)throw e
   await new Promise(resolve=>setTimeout(resolve,attempt*1500))
  }
 }
}
const nodes=new Map(data.nodes.map(n=>[n.id,n]))
for(const n of data.nodes){
 const ls=await lines(n)
 assert.equal(ls.slice(n.line-1,n.end).join('\n'),n.header,n.name+' header')
 if(n.sourceBlock)assert.equal(ls.slice(n.line-1,n.line+5).join('\n'),n.sourceBlock,n.name+' block')
}
let calls=0
for(const e of data.edges){
 if(e.witness){
  const w=e.witness
  assert.equal((await lines(w))[w.line-1].trim(),w.text,e.from+' → '+e.to)
  calls++
 }
 if(e.resolved)await lines(e.resolved)
}
const a=data.audit
const source=await lines({repo:a.repo,revision:a.head,blob:a.auditBlob,path:'experiments/report-recovery/Audit.lean',line:1})
const pairs=[...source.join('\n').matchAll(/\(\x60\x60([\w.]+), \x60\x60([\w.]+)\)/g)].map(([,c,d])=>[d,c])
assert.deepEqual(pairs,a.uses.map(pair=>pair.map(id=>nodes.get(id).name)))
console.log(local?'Offline blob comparison':'Revision and path comparison',cache.size,'sources,',data.nodes.length,'headers,',calls,'call lines,',pairs.length,'pairs in pinned audit source')
