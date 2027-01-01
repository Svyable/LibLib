// SPDX-License-Identifier: 0BSD
// A project footprint at each public default branch. A path is neither a proof
// nor evidence of personal authorship. Only GitHub metadata is read.
import {writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'

const EMPTY=Symbol('empty repository')
const owner=129682319, login='Svyable'
const priority=new Set(['500','energylib','agrilib','wavelib','fraudlib','liblib'])
const excluded=/^(?:\.lake|lake-packages|\.git|\.cache|build|dist|deps|vendor|vendored|third[-_]?party|node_modules)$/i

export function leanFiles(tree,output){
  if(tree?.truncated!==false||!Array.isArray(tree.tree)||!/^[0-9a-f]{40}(?:[0-9a-f]{24})?$/.test(tree.sha))
    throw Error('Incomplete or invalid tree')
  const paths=new Set()
  for(const entry of tree.tree){
    if(typeof entry?.path!=='string'||!entry.path||!['blob','tree','commit'].includes(entry.type))
      throw Error('Invalid tree entry')
    if(entry.type!=='blob'||!entry.path.endsWith('.lean'))continue
    if(entry.mode==='120000')continue // symlink
    if(!['100644','100755'].includes(entry.mode))throw Error('Invalid file mode')
    const parts=entry.path.split('/')
    if(parts.pop().toLowerCase()==='lakefile.lean'||parts.some(d=>excluded.test(d)))continue
    if(output&&!paths.has(entry.path))output.push([entry.path,entry.sha])
    paths.add(entry.path)
  }
  return paths.size
}

function candidate(r){
  return r?.owner?.id===owner&&r.owner.type==='User'&&r.owner.login===login&&
    r.private===false&&r.visibility==='public'&&r.archived===false&&r.fork===false&&!r.disabled&&
    typeof r.name==='string'&&/^[\w.-]+$/.test(r.name)&&!['.','..'].includes(r.name)&&
    r.full_name===login+'/'+r.name
}
function rank(r){
  return priority.has(r.name.toLowerCase())?0:r.language==='Lean'?1:/lean|^erdos-/.test(r.name.toLowerCase())?2:3
}

export async function collectInventory({includePaths=false,fetchImpl=fetch,token=process.env.GH_TOKEN,at=new Date().toISOString()}={}){
  const headers={Accept:'application/vnd.github+json'}
  if(token)headers.Authorization='Bearer '+token
  const errors=[],projects=[],repos=new Map(),deadline=Date.now()+90000
  let requests=0,stopped='',scanned=0,next=0
  async function read(path){
    const res=await fetchImpl('https://api.github.com/'+path,{
      headers,redirect:'error',signal:AbortSignal.timeout(15000)
    })
    if([401,429].includes(res.status)||res.headers.get('x-ratelimit-remaining')==='0'||
      (res.status===403&&res.headers.has('retry-after')))stopped='GitHub request limit or authentication failure'
    if(res.status===409&&path.startsWith('repos/')){
      const err=await res.json()
      if(err.message==='Git Repository is empty.')return EMPTY
    }
    if(!res.ok)throw Error('HTTP '+res.status)
    return res.json()
  }
  function available(){
    if(requests>=180)stopped='Request budget exhausted'
    if(Date.now()>=deadline)stopped='Time budget exhausted'
    return !stopped
  }
  for(let page=1;available();page++){
    requests++
    try{
      const batch=await read('users/'+login+'/repos?type=owner&sort=full_name&direction=asc&per_page=100&page='+page)
      if(!Array.isArray(batch)||batch.length>100)throw Error('Invalid repository list')
      for(const r of batch)if(candidate(r))repos.set(r.name.toLowerCase(),r)
      if(batch.length<100)break
    }catch{
      errors.push('Repository listing failed on page '+page)
      break
    }
  }
  const queue=[...repos.values()].sort((a,b)=>rank(a)-rank(b)||a.name.localeCompare(b.name))
  async function worker(){
    while(next<queue.length&&available()){
      const r=queue[next++],repo=r.full_name,branch=r.default_branch
      if(typeof branch!=='string'||!branch||['.','..'].includes(branch)){
        errors.push(repo+' missing branch')
        continue
      }
      requests++
      try{
        const tree=await read('repos/'+repo+'/git/trees/'+encodeURIComponent(branch)+'?recursive=1')
        if(tree===EMPTY){scanned++;continue}
        const paths=includePaths?[]:undefined
        const files=leanFiles(tree,paths)
        scanned++
        if(files)projects.push({repo,sha:tree.sha,files,...(paths?{paths}:{})})
      }catch{
        errors.push(repo+' tree unavailable or incomplete')
      }
    }
  }
  await Promise.all([worker(),worker(),worker()])
  if(stopped&&(next<queue.length||!repos.size||errors.length))errors.push(stopped)
  projects.sort((a,b)=>b.files-a.files||a.repo.localeCompare(b.repo))
  const eligible=queue.length,omitted=eligible-scanned
  return {at,owner,login,projects,errors:errors.sort(),eligible,scanned,omitted,requests,complete:!errors.length&&!omitted}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const out=process.argv[2]
  if(!out)throw Error('Usage: node scripts/profile-inventory.mjs <output-path>')
  const d=await collectInventory()
  await writeFile(out,JSON.stringify(d)+'\n')
  console.log('Public Lean projects',d.projects.length,'across',d.scanned,'of',d.eligible,
    'eligible repositories observed, requests',d.requests,'errors',d.errors)
}
