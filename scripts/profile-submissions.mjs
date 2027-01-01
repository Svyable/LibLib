// SPDX-License-Identifier: 0BSD
// Public issue search, held apart from confirmed merge receipts and rankings.
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {join} from 'node:path'
const actor={id:129682319,login:'Svyable'}
const cache='https://svyable.github.io/LibLib/profiles/submissions.json'
const kinds={prs:'pr',issues:'issue'}
const validDate=t=>typeof t==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(t)&&Number.isFinite(Date.parse(t))
const count=n=>Number.isSafeInteger(n)&&n>=0
const slug=/^[\w-]+\/[\w.-]+$/
const external=repo=>typeof repo==='string'&&slug.test(repo)&&!['.','..'].includes(repo.split('/')[1])&&repo.split('/')[0].toLowerCase()!==actor.login.toLowerCase()
const prStates=['merged','draft','open','closed','closed-unknown']
const url=(repo,number,pr)=>'https://github.com/'+repo+'/'+(pr?'pull':'issues')+'/'+number
const entryKey=r=>r.repo.toLowerCase()+'#'+r.number

function validRow(r,pr){
  if(!r||!external(r.repo)||!count(r.number)||r.number===0||!validDate(r.createdAt)||r.url!==url(r.repo,r.number,pr))return false
  if(!pr)return ['open','closed'].includes(r.state)
  return prStates.includes(r.state)&&(r.state==='merged'
    ?validDate(r.mergedAt)&&Date.parse(r.mergedAt)>=Date.parse(r.createdAt)
    :r.mergedAt===null)
}

export function projectSubmission(item,pr){
  const {user,repository_url,number,html_url,created_at,state,pull_request:pull}=item||{}
  if(user?.id!==actor.id||user?.type!=='User'||String(user?.login).toLowerCase()!==actor.login.toLowerCase()||
    typeof repository_url!=='string'||!repository_url.startsWith('https://api.github.com/repos/')||
    !['open','closed'].includes(state)||Boolean(pull)!==pr)return null
  const repo=repository_url.slice('https://api.github.com/repos/'.length)
  const row={repo,number,url:html_url,createdAt:created_at,state}
  if(pr){
    if(pull.html_url!==html_url||pull.url!==repository_url+'/pulls/'+number)return null
    row.mergedAt=pull.merged_at??null
    if(row.mergedAt!==null){
      if(state!=='closed')return null
      row.state='merged'
    }else if(state==='closed'&&pull.merged_at!==null)row.state='closed-unknown'
    else if(state==='open'&&item.draft===true)row.state='draft'
  }
  return validRow(row,pr)?row:null
}

const query=(kind,page)=>{
  const p=new URLSearchParams({q:'is:public is:'+kinds[kind]+' author:'+actor.login+' -user:'+actor.login,
    sort:'created',order:'asc',per_page:100,page})
  return 'https://api.github.com/search/issues?'+p
}
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))
export async function collectSubmissions({request=fetch,token=process.env.GH_TOKEN,delay=pause,now=new Date().toISOString()}={}){
  const data={version:1,actor,observedAt:now,attemptedAt:now,stale:false,complete:false,
    errors:[],reported:{prs:null,issues:null},prs:[],issues:[]}
  const seen=new Set()
  let calls=0,stop=false
  for(const kind of Object.keys(kinds)){
    // Match the public issue query used for the independent baseline. An installation
    // token can return a different search projection. Keep the public request paced.
    const authenticated=kind==='prs'&&token
    const headers={Accept:'application/vnd.github+json'}
    if(authenticated)headers.Authorization='Bearer '+token
    const fail=reason=>data.errors.push(kind+' · '+reason)
    if(stop){fail('request limit');continue}
    for(let page=1;page<=10;page++){
      if(calls++)await delay(authenticated?1200:6200)
      let result
      try{
        const response=await request(query(kind,page),{headers,redirect:'error',signal:AbortSignal.timeout(15000)})
        stop=[401,403,429].includes(response.status)||response.headers?.get('x-ratelimit-remaining')==='0'
        if(!response.ok){fail('HTTP '+response.status);break}
        result=await response.json()
      }catch{fail('search unavailable');break}
      if(!count(result?.total_count)||!Array.isArray(result?.items)||result.items.length>100){fail('invalid response');break}
      if(page===1)data.reported[kind]=result.total_count
      else if(data.reported[kind]!==result.total_count){fail('search total changed');break}
      let dropped=false
      for(const item of result.items){
        const r=projectSubmission(item,kind==='prs')
        if(!r||seen.has(entryKey(r))){dropped=true;continue}
        seen.add(entryKey(r));data[kind].push(r)
      }
      if(dropped)fail('invalid or duplicate record')
      if(result.incomplete_results!==false){fail('incomplete response');break}
      if(result.items.length<100||page*100>=result.total_count||stop)break
    }
    if(data.reported[kind]!==null&&data.reported[kind]!==data[kind].length)
      fail(data.reported[kind]>1000?'1,000-result search cap':'partial results')
    data[kind].sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||a.url.localeCompare(b.url))
  }
  data.errors=[...new Set(data.errors)]
  data.complete=data.errors.length===0
  return data
}

const keys=(r,names)=>!!r&&Object.keys(r).sort().join(',')===names.split(' ').sort().join(',')
export function validSubmissions(d,now=new Date().toISOString()){
  if(!keys(d,'version actor observedAt attemptedAt stale complete errors reported prs issues')||
    d.version!==1||!keys(d.actor,'id login')||d.actor.id!==actor.id||d.actor.login!==actor.login||
    !validDate(d.observedAt)||!validDate(d.attemptedAt)||Date.parse(d.observedAt)>Date.parse(d.attemptedAt)||
    Date.parse(d.attemptedAt)>Date.parse(now)||!keys(d.reported,'prs issues')||
    typeof d.stale!=='boolean'||typeof d.complete!=='boolean'||(d.stale&&d.complete)||
    !Array.isArray(d.errors)||d.complete!==(d.errors.length===0)||
    !d.errors.every(e=>typeof e==='string'&&/^(prs|issues) · (request limit|HTTP \d{3}|search unavailable|invalid response|search total changed|invalid or duplicate record|incomplete response|1,000-result search cap|partial results)$/.test(e)))return false
  const seen=new Set()
  for(const kind of Object.keys(kinds)){
    const rows=d[kind],reported=d.reported[kind]
    if(!Array.isArray(rows)||rows.length>1000||!(reported===null||count(reported))||
      (reported===null&&rows.length)||(d.complete&&rows.length!==reported))return false
    for(const r of rows){
      if(!keys(r,'repo number url createdAt state'+(kind==='prs'?' mergedAt':''))||!validRow(r,kind==='prs')||
        seen.has(entryKey(r)))return false
      seen.add(entryKey(r))
    }
  }
  return true
}

// Preserve one observation date across PRs and issues, including on fallback.
export async function submissionsForDay(opts={}){
  const {request=fetch,now=new Date().toISOString()}=opts
  let old
  try{
    const res=await request(cache,{redirect:'error',signal:AbortSignal.timeout(12000)})
    if(res.ok){
      const d=await res.json()
      if(validSubmissions(d,now))old=d
    }
  }catch{}
  // Same-day partial responses must not mask a verified complete baseline.
  const seed=opts.baseline
  if(old?.attemptedAt.slice(0,10)===now.slice(0,10)&&
      (old.complete||old.stale||!seed))return old
  if(seed&&seed.complete&&validSubmissions(seed,now)&&(!old||!old.complete&&old.observedAt<=seed.observedAt||
      !old.complete&&!old.stale&&(!old.issues.length||!old.prs.length)))old=seed
  const fresh=await collectSubmissions({...opts,now})
  const size=d=>d.prs.length+d.issues.length
  if(!fresh.complete&&old&&size(old)>0&&(old.complete||size(old)>size(fresh)))
    return {...old,attemptedAt:now,complete:false,stale:true,errors:fresh.errors}
  return fresh
}

export async function refreshSubmissions(site,mode){
  try{
    const baseline=JSON.parse(await readFile(new URL('./profile-submissions-baseline.json',import.meta.url),'utf8'))
    const data=await submissionsForDay({baseline})
    if(!validSubmissions(data))throw Error('Invalid submission metadata')
    await mkdir(join(site,'profiles'),{recursive:true})
    await writeFile(join(site,'profiles','submissions.json'),JSON.stringify(data)+'\n')
    console.log('Public submission sample',mode,data.observedAt,data.prs.length,'PRs',data.issues.length,
      'issues',data.stale?'stale':data.complete?'complete search':'partial search',data.errors)
    return data
  }catch{
    console.warn('::warning::Public submission sample unavailable. Continuing core profile build.')
    return null
  }
}
