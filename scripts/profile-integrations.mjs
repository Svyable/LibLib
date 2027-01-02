// SPDX-License-Identifier: 0BSD
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join} from 'node:path'
const sha=x=>typeof x==='string'&&/^[0-9a-f]{40}$/.test(x)
const repo=x=>typeof x==='string'&&/^[\w.-]+\/[\w.-]+$/.test(x)
const positive=x=>Number.isSafeInteger(x)&&x>0
const requireThat=(ok,message)=>{if(!ok)throw Error(message)}
const identity=x=>x&&positive(x.id)&&typeof x.login==='string'
const strip=({lastVerified,lastAttempt,status,...r})=>r
const shape=r=>JSON.stringify(strip(r))
export function validateManifest(m){
  requireThat(m?.schema===1&&positive(m.owner)&&Array.isArray(m.records)&&m.records.length<=8,'invalid integration manifest')
  const keys=new Set(), commits=new Set(), blobs=new Set()
  for(const r of m.records){
    requireThat(repo(r.repo)&&positive(r.number)&&r.id===r.repo.toLowerCase()+'#'+r.number&&!keys.has(r.id),'duplicate/invalid event')
    keys.add(r.id)
    const manual=r.method==='manual-commit'
    requireThat(manual||r.method===undefined,'invalid integration method')
    requireThat(identity(r.author)&&r.author.id===m.owner&&identity(r.integrator)&&r.author.id!==r.integrator.id&&sha(r.head)&&(manual?sha(r.landed)&&sha(r.upstream):sha(r.merge)&&Number.isFinite(Date.parse(r.mergedAt))),'invalid role or pin')
    if(manual){
      const a=r.ack,b=a?.replay
      requireThat(repo(r.sourceRepo)&&r.sourceRepo.toLowerCase()!==r.repo.toLowerCase()&&positive(a?.id)&&Number.isFinite(Date.parse(a.at))&&positive(b?.modules)&&positive(b.headlines)&&positive(b.constants)&&JSON.stringify(b.axioms)===JSON.stringify(['Classical.choice','propext','Quot.sound'])&&!('merge' in r)&&!('mergedAt' in r)&&!('runs' in r)&&!('originals' in r),'invalid manual integration evidence')
    }else{
      requireThat(r.runs.length>0&&r.runs.length<=4&&r.runs.every(positive)&&new Set(r.runs).size===r.runs.length,'invalid workflow pins')
      requireThat(r.originals.length<=8,'invalid bounded original list')
      const originalNumbers=new Set(r.originals.map(o=>o.number))
      requireThat(originalNumbers.size===r.originals.length&&r.originals.every(o=>positive(o.number)&&sha(o.head)&&o.number!==r.number),'invalid original submissions')
    }
    requireThat(Array.isArray(r.modules)&&r.modules.length>0&&r.modules.length<=8,'invalid bounded source list')
    const originalNumbers=new Set((r.originals||[]).map(o=>o.number))
    for(const m of r.modules){
      requireThat(sha(m.commit)&&sha(m.blob)&&/^[\w./-]+\.lean$/.test(m.path)&&!m.path.split('/').includes('..')&&(manual?m.commit===r.landed&&!('original' in m):originalNumbers.has(m.original)),'invalid module evidence')
      const k=r.repo.toLowerCase()+'@'+m.commit+':'+m.path
      requireThat(!commits.has(k)&&!blobs.has(m.blob),'duplicate source evidence')
      commits.add(k);blobs.add(m.blob)
      requireThat(m.declarations.length>0&&m.declarations.length<=500&&new Set(m.declarations.map(d=>d[0])).size===m.declarations.length&&m.declarations.every(d=>typeof d[0]==='string'&&positive(d[1])),'invalid declaration receipt')
    }
  }
  return m
}
export async function verifyIntegration(r,get){
  const root='https://api.github.com/repos/'+r.repo
  const pr=await get(root+'/pulls/'+r.number)
  if(r.method==='manual-commit'){
    requireThat(pr.user?.id===r.author.id&&pr.head?.sha===r.head&&pr.head?.repo?.full_name?.toLowerCase()===r.sourceRepo.toLowerCase()&&pr.state==='closed'&&pr.merged===false&&pr.merged_at===null,'manual original disposition mismatch')
    const c=await get(root+'/commits/'+r.landed)
    requireThat(c.sha===r.landed&&c.author?.id===r.author.id,'manual authored commit mismatch')
    const comparison=await get(root+'/compare/'+r.landed+'...'+r.upstream)
    requireThat(['ahead','identical'].includes(comparison.status)&&comparison.behind_by===0&&comparison.merge_base_commit?.sha===r.landed,'manual commit not in observed upstream')
    const a=await get(root+'/issues/comments/'+r.ack.id),b=r.ack.replay
    requireThat(a.id===r.ack.id&&a.user?.id===r.integrator.id&&a.issue_url?.toLowerCase()===(root+'/issues/'+r.number).toLowerCase()&&a.created_at===r.ack.at&&typeof a.body==='string'&&[r.landed,r.upstream,r.head].every(x=>a.body.includes(x.slice(0,8)))&&a.body.includes(b.modules+' modules')&&a.body.includes(b.headlines+' headlines')&&a.body.includes(b.constants+' constants')&&b.axioms.every(x=>a.body.includes(x)),'manual acknowledgment mismatch')
    for(const m of r.modules){
      const path=m.path.split('/').map(encodeURIComponent).join('/')
      for(const [base,ref] of [[root,r.landed],[root,r.upstream],['https://api.github.com/repos/'+r.sourceRepo,r.head]]){
        const file=await get(base+'/contents/'+path+'?ref='+ref)
        requireThat(file.sha===m.blob,'manual source blob mismatch')
      }
    }
    return
  }
  requireThat(pr.user?.id===r.integrator.id&&pr.head?.sha===r.head&&pr.merge_commit_sha===r.merge&&pr.merged_at===r.mergedAt,'integration mismatch')
  const cs=await get(root+'/pulls/'+r.number+'/commits?per_page=100')
  requireThat(Array.isArray(cs)&&cs.length<100,'commit coverage incomplete')
  for(const m of r.modules){
    requireThat(cs.some(c=>c.sha===m.commit&&c.author?.id===r.author.id),'authored commit absent')
    const path=m.path.split('/').map(encodeURIComponent).join('/')
    for(const ref of [m.commit,r.merge]){
      const file=await get(root+'/contents/'+path+'?ref='+ref)
      requireThat(file.sha===m.blob,'source blob mismatch')
    }
  }
  for(const o of r.originals){
    const p=await get(root+'/pulls/'+o.number)
    requireThat(p.user?.id===r.author.id&&p.head?.sha===o.head&&p.state==='closed'&&p.merged_at===null,'original disposition mismatch')
  }
  for(const run of r.runs){
    const w=await get(root+'/actions/runs/'+run)
    requireThat(w.id===run&&w.head_sha===r.head&&w.status==='completed'&&w.conclusion==='success','exact-head workflow mismatch')
  }
}
export async function refreshIntegrations(manifest,previous,get,now=new Date().toISOString()){
  validateManifest(manifest)
  let prior=[]
  try{if(previous?.owner===manifest.owner)prior=validateManifest(previous).records}catch{}
  const records=[]
  for(const r of manifest.records){
    try{
      await verifyIntegration(r,get)
      records.push({...strip(r),status:'verified',lastVerified:now,lastAttempt:now})
    }catch{
      const known=[...prior,...manifest.records].filter(p=>shape(p)===shape(r)&&['verified','stale'].includes(p.status)&&Number.isFinite(Date.parse(p.lastVerified))&&Date.parse(p.lastVerified)<=Date.parse(now)).sort((a,b)=>Date.parse(b.lastVerified)-Date.parse(a.lastVerified))[0]
      records.push({...strip(r),status:known?'stale':'unavailable',lastVerified:known?.lastVerified??null,lastAttempt:now})
    }
  }
  return {schema:1,owner:manifest.owner,records}
}
export async function publishIntegrations(site,request,base){
  const path=join(site,'profiles','integrations.json')
  const manifest=JSON.parse(await readFile(new URL('../docs/profiles/integrations.json',import.meta.url),'utf8'))
  let previous
  try{previous=JSON.parse(await request(base+'profiles/integrations.json'))}catch{}
  const result=await refreshIntegrations(manifest,previous,async url=>JSON.parse(await request(url,true)))
  await mkdir(join(site,'profiles'),{recursive:true})
  await writeFile(path,JSON.stringify(result,null,2)+'\n')
}
