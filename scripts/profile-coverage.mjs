// SPDX-License-Identifier: 0BSD
// Read-only comparison. Keep this separate from rank and identity computation.
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'

const upstream='ricfulop/mit-cba-gigalean'
const sha=s=>typeof s==='string'&&/^[a-f0-9]{40}(?:[a-f0-9]{24})?$/.test(s)
const validDate=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))
const lower=s=>s.toLowerCase()
const compare=(a,b)=>a<b?-1:a>b?1:0

function repositories(manifest){
  if(manifest?.version!==2||!validDate(manifest.checked_at_utc)||!Array.isArray(manifest.shards)||
    !manifest.shards.length)throw Error('Missing repository manifest')
  const byName=new Map(),byHead=new Map()
  let all=0,lean=0
  for(const row of manifest.shards){
    const {repo,proof_assistant,head_sha,formal_files}=row
    if(typeof repo!=='string'||!repo.trim()||byName.has(lower(repo))||!sha(head_sha)||
      typeof proof_assistant!=='string'||!proof_assistant||!Number.isSafeInteger(formal_files)||formal_files<0)
      throw Error('Invalid or duplicate manifest repository')
    byName.set(lower(repo),{assistant:proof_assistant,revision:head_sha})
    if(!byHead.has(head_sha))byHead.set(head_sha,[])
    byHead.get(head_sha).push(repo)
    all+=formal_files
    if(proof_assistant==='lean4')lean+=formal_files
  }
  if(all!==manifest.total_formal_files||lean!==manifest.lean4_total_files)
    throw Error('Incomplete manifest file totals')
  return {byName,byHead}
}

export function coverageReview({meta,account},manifest){
  const {revision,gigaAt}=meta
  const {id,login,inventory:scan,giga}=account
  if(!sha(revision)||!validDate(gigaAt)||!validDate(scan?.at)||scan.owner!==id||scan.login!==login||
    !Number.isSafeInteger(id)||id<1||!/^[a-z0-9-]+$/i.test(login)||!Array.isArray(giga?.rows)||
    !Array.isArray(scan.projects))throw Error('Missing or mismatched profile')
  const {byName,byHead}=repositories(manifest)
  const attributed=new Set(giga.rows.map(([name])=>lower(name)))
  const names=new Set(),groups=new Map()
  const counts={both:0,profileOnly:0,manifestOnly:0,neither:0}
  for(const {repo,sha:pin,files} of scan.projects){
    if(typeof repo!=='string'||!/^[-a-z0-9]+\/[\w.-]+$/i.test(repo)||repo.split('/')[0]!==login||
      ['.','..'].includes(repo.split('/')[1])||names.has(lower(repo))||!sha(pin)||
      !Number.isSafeInteger(files)||files<1)throw Error('Invalid or duplicate inventory repository')
    const key=lower(repo),entry=byName.get(key),onProfile=attributed.has(key)
    const status=onProfile?(entry?'both':'profileOnly'):(entry?'manifestOnly':'neither')
    names.add(key)
    counts[status]++
    if(!groups.has(pin))groups.set(pin,{revision:pin,projects:[],manifestNames:(byHead.get(pin)||[]).sort(compare)})
    groups.get(pin).projects.push({repo,files,status,manifest:entry||null,url:'https://github.com/'+repo+'/tree/'+pin})
  }
  // Shared revisions flag possible mirrors. Distinct revisions can still share sources.
  const revisions=[...groups.values()].sort((a,b)=>compare(a.revision,b.revision))
  for(const group of revisions){
    group.projects.sort((a,b)=>compare(a.repo,b.repo))
    group.sharedRevision=new Set([...group.manifestNames,...group.projects.map(p=>p.repo)].map(lower)).size>1
  }
  const complete=scan.complete===true&&scan.omitted===0&&scan.scanned===scan.eligible&&
    Number.isSafeInteger(scan.scanned)&&scan.scanned>=names.size&&scan.errors?.length===0
  const source='https://github.com/'+upstream+'/blob/'+revision+'/'
  return {
    schema:1,status:scan.stale?'stale':complete?'complete':'partial',id,login,handle:giga.handle,
    scope:'Observed public non-fork Lean projects. Profile attribution and manifest coverage use repository names. Shared revisions need review. File counts measure paths. No credit or submission is implied.',
    inventory:{at:scan.at,scanned:scan.scanned,eligible:scan.eligible,projects:names.size,complete},
    revision,profile:{at:gigaAt,url:source+'api/profiles.json'},
    manifest:{at:manifest.checked_at_utc,url:source+'index/manifest.json',repositories:byName.size},
    counts,revisions
  }
}

export async function publishReview(site,profiles,request){
  const {revision}=profiles.meta
  let review
  try{
    if(!sha(revision))throw Error('Expected a full GigaLean revision')
    const raw=await request('https://raw.githubusercontent.com/'+upstream+'/'+revision+'/index/manifest.json')
    review=coverageReview(profiles,JSON.parse(raw))
  }catch{
    // A failed fetch must replace any prior report and cannot establish absence.
    review={schema:1,status:'unavailable'}
    console.warn('::warning::GigaLean repository comparison unavailable')
  }
  await writeFile(join(site,'profiles','coverage-review.json'),JSON.stringify(review,null,2)+'\n')
  return review
}
