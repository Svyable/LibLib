// SPDX-License-Identifier: 0BSD
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {collectInventory} from './profile-inventory.mjs'
import {build} from './profiles.mjs'
import {publishReview} from './profile-coverage.mjs'
import {publishIntegrations} from './profile-integrations.mjs'
import {refreshSubmissions} from './profile-submissions.mjs'
const [site,mode]=process.argv.slice(2)
const tmp=await mkdtemp(join(tmpdir(),'liblib-'))
const pinned='f93da79ad0e0a372f30e41940da80744e41315c9'
const digest='3eae6a5ac20c7168a33cabcd8596b14a143f7e19d53ac7ff5fc53e5df9bb50b3'
const upstream='ricfulop/mit-cba-gigalean'
const base='https://svyable.github.io/LibLib/'
async function request(url,token=false){
  const headers=token&&process.env.GH_TOKEN?{Authorization:'Bearer '+process.env.GH_TOKEN}:{}
  const res=await fetch(url,{headers,redirect:'error',signal:AbortSignal.timeout(45000)})
  if(!res.ok)throw Error('HTTP '+res.status+' on '+url)
  return res.text()
}
async function snapshot(){
  let revision
  try{revision=JSON.parse(await request('https://api.github.com/repos/'+upstream+'/git/ref/heads/main',true)).object.sha}
  catch{console.warn('::warning::Using pinned GigaLean fallback')}
  for(const pin of new Set([revision,pinned])){
    if(!/^[0-9a-f]{40}(?:[0-9a-f]{24})?$/.test(pin))continue
    try{
      const data=await request('https://raw.githubusercontent.com/'+upstream+'/'+pin+'/api/profiles.json')
      if(pin===pinned&&createHash('sha256').update(data).digest('hex')!==digest)throw Error('Source digest changed')
      const parsed=JSON.parse(data)
      if(parsed.profile_count!==parsed.profiles.length||!parsed.profiles.some(p=>p.handle==='svyable'))throw Error('Incomplete snapshot')
      await writeFile(join(tmp,'seed.json'),data)
      return pin
    }catch(e){console.warn('::warning::GigaLean '+pin+' '+e.message)}
  }
  throw Error('No source available')
}
async function inventory(){
  let old
  try{
    const d=JSON.parse(await request(base+'profiles/svyable.json')).inventory
    if(d?.owner===129682319&&d.login==='Svyable'&&d.projects.length&&d.projects.every(p=>/^Svyable\/[\w.-]+$/.test(p.repo)&&/^[0-9a-f]{40}(?:[0-9a-f]{24})?$/.test(p.sha)&&Number.isSafeInteger(p.files)&&p.files>0))old=d
  }catch{}
  let result
  if(mode==='publish'&&old?.projects.every(p=>p.paths?.length===p.files)&&old?.complete&&!old.stale&&old.at.slice(0,10)===new Date().toISOString().slice(0,10))result=old
  else result=await collectInventory({includePaths:true})
  if(!result.projects.length&&old)result={...old,stale:true}
  console.log('Public repository inventory',JSON.stringify({scanned:result.scanned,eligible:result.eligible,omitted:result.omitted,complete:result.complete,stale:!!result.stale,examples:result.projects.slice(0,3),files:result.projects.reduce((n,p)=>n+p.files,0),errors:result.errors.slice(0,10)}))
  if(mode==='verify'&&!result.projects.some(p=>p.repo==='Svyable/500'))throw Error('No Proof Atlas inventory')
  await writeFile(join(tmp,'inventory.json'),JSON.stringify(result))
}
try{
  const [revision]=await Promise.all([snapshot(),inventory(),refreshSubmissions(site,mode),publishIntegrations(site,request,base)])
  const path=mode==='verify'?join(tmp,'receipt.json'):undefined
  if(path)await writeFile(path,await request(base+'receipts.json'))
  const profiles=await build(site,join(tmp,'seed.json'),revision,join(tmp,'inventory.json'),path)
  await publishReview(site,profiles,request)
  if(mode==='verify'){
    const sv=JSON.parse(await readFile(join(site,'profiles/svyable.json'),'utf8'))
    if(sv.main<1||sv.fork<1||!sv.contributions.length)throw Error('Missing Svyable activity source')
  }
}finally{await rm(tmp,{recursive:true,force:true})}
