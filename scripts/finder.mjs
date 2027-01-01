// SPDX-License-Identifier: 0BSD
import {buildCensus} from './census.mjs'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {pathToFileURL} from 'node:url'
const upstream='ricfulop/mit-cba-gigalean'
const slug=/^[\w-]+\/[\w.-]+$/
const sha=/^[a-f0-9]{40}(?:[a-f0-9]{24})?$/
export const featured=['leanprover-community/mathlib4','leanprover-community/physlib','matheconlib/matheconlib','TauCetiProject/TauCeti','Svyable/500']
export function catalog(data){
  if(!data.repositories?.length||data.repository_count!==data.repositories.length)throw Error('Incomplete repository index')
  const seen=new Map()
  for(const r of data.repositories){
    const repo=r.full_name
    if(!slug.test(repo)||!Number.isSafeInteger(r.formal_files)||r.formal_files<0)continue
    const id=repo.toLowerCase()
    if(seen.has(id))continue
    const parts=(r.shard_files||[]).filter(s=>/^index\/repos\/[\w.-]+\.jsonl\.gz$/.test(s))
    seen.set(id,{repo,files:r.formal_files,sha:sha.test(r.head_sha)?r.head_sha:null,domain:r.primary_domain||r.default_domain||'Unclassified',
      lang:r.proof_assistant||'Unknown',parts,bytes:r.index_gz_bytes||0,partial:!!r.truncated,
      status:String(r.sync_status||'unknown').slice(0,160),description:String(r.description||r.notes||'').slice(0,180),
      toolchain:r.lean_toolchain||null,license:r.license||null})
  }
  return seen
}
export function parseShard(raw,repo){
  const paths=[]
  for(const line of raw.split('\n')){
    if(!line)continue
    const r=JSON.parse(line)
    if(r.r?.toLowerCase()!==repo.toLowerCase()||!r.p||r.p.split('/').some(x=>['','.','..'].includes(x)))throw Error('Wrong file shard')
    paths.push(r.p)
  }
  return paths
}
async function generate(root){
  const get=async path=>JSON.parse(await readFile(join(root,path),'utf8'))
  const {revision,at}=await get('profiles/index.json')
  if(!sha.test(revision))throw Error('Invalid GigaLean pin')
  const dir=join(root,'finder')
  await mkdir(dir,{recursive:true})
  async function fetchPin(path){
    const res=await fetch('https://raw.githubusercontent.com/'+upstream+'/'+revision+'/'+path,{signal:AbortSignal.timeout(60000)})
    if(!res.ok)throw Error(path+' HTTP '+res.status)
    return res
  }
  const source=await (await fetchPin('api/repos.json')).json()
  await buildCensus(root,source)
  const map=catalog(source)
  const catalogSize=map.size
  const supplementary=[]
  function ensure(repo){
    const id=repo.toLowerCase()
    if(!map.has(id)){
      const r={repo,files:null,lang:'Lean · local',domain:'LibLib additions',parts:[]}
      map.set(id,r)
      supplementary.push(repo)
    }
    return map.get(id)
  }
  const activity=new Map()
  for(let i=0;i<64;i++){
    for(const a of Object.values(await get('profiles/data/'+i+'.json'))){
      for(const [day,repo,n,fork] of a.merges){
        const r=ensure(repo)
        if(!activity.has(r))activity.set(r,new Map())
        const accounts=activity.get(r)
        if(!accounts.has(a.id))accounts.set(a.id,[a.id,a.login,0])
        accounts.get(a.id)[2]++
        r.merges=(r.merges||0)+1
        r.fork=!!fork
        if(!r.last||r.last<day){r.last=day;r.pr=n}
      }
    }
  }
  for(const [r,m] of activity){
    r.authors=m.size
    r.people=[...m.values()].sort((a,b)=>b[2]-a[2])
  }
  const {inventory}=await get('profiles/svyable.json')
  const pack=[]
  for(const p of inventory.projects){
    if(!/^Svyable\/[\w.-]+$/.test(p.repo)||!sha.test(p.sha))continue
    const r=ensure(p.repo)
    r.scan=p.files;r.tree=p.sha
    if(p.paths?.length===p.files&&p.paths.every(([path,id])=>path.endsWith('.lean')&&sha.test(id))){
      pack.push({repo:r.repo,local:true,rows:p.paths})
      r.local=p.files
    }
  }
  for(const name of featured){
    const r=map.get(name.toLowerCase())
    if(!r?.parts.length||!r.sha)continue
    try{
      const rows=new Set()
      for(const part of r.parts){
        const bytes=await (await fetchPin(part)).arrayBuffer()
        for(const path of parseShard(gunzipSync(bytes,{maxOutputLength:80000000}).toString(),r.repo))rows.add(path)
      }
      if(rows.size!==r.files)throw Error('File count mismatch')
      r.bundled=rows.size
      pack.push({repo:r.repo,local:false,rows:[...rows]})
    }catch(e){console.warn('File sample unavailable',name,e.message)}
  }
  const repos=[...map.values()].sort((a,b)=>(b.authors||0)-(a.authors||0)||(b.merges||0)-(a.merges||0)||a.repo.localeCompare(b.repo))
  const bundled=pack.reduce((s,r)=>s+r.rows.length,0)
  const meta={revision,asOf:source.checked_at_utc,at,inventoryAt:inventory.at,stale:!!inventory.stale,catalogSize,additional:supplementary.length,
    withActivity:activity.size,bundled,available:repos.filter(r=>r.parts.length&&r.sha).length,local:repos.filter(r=>r.local).length}
  console.log('Finder snapshot',JSON.stringify(meta),'featured',featured.map(k=>[k,map.get(k.toLowerCase())?.bundled]))
  if(catalogSize<5000||!activity.size||!map.get('svyable/500')?.local||!map.get('leanprover-community/mathlib4')?.bundled)throw Error('Incomplete finder')
  await writeFile(join(dir,'index.json'),JSON.stringify({...meta,repos}))
  await writeFile(join(dir,'paths.json'),JSON.stringify({revision,pack}))
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await generate(process.argv[2])
