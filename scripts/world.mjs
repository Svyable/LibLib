// SPDX-License-Identifier: 0BSD
import {readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {canonical,key} from '../docs/credit/ledger.mjs'
const read=p=>JSON.parse(readFileSync(p,'utf8'))
const baseline=read('docs/credit/sources.json')
export function contributorSources(existing,libraries){
  const sources=[...existing],seen=new Set(sources.map(([,repo])=>repo.toLowerCase()))
  for(const {repo,role} of libraries){
    if(role==='fork'||seen.has(repo.toLowerCase()))continue
    sources.push(['Lean projects',repo])
    seen.add(repo.toLowerCase())
  }
  return sources
}
const sources=contributorSources(baseline,read('docs/registry.json').libraries)
const pilot=read('docs/credit/v1.json')
const slug=/^[a-z0-9_.-]+\/[a-z0-9_.-]+$/i
const valid=u=>u?.type==='User'&&Number.isSafeInteger(u.id)&&u.id>0&&/^[a-z0-9-]{1,39}$/i.test(u.login)&&!/(?:^bot-|[-_]bot$|^dependabot$|^github-actions$|^renovate$|^web-flow$|^ghost$)/i.test(u.login)
export function account(u){
  if(valid(u)&&Number.isSafeInteger(u.contributions)&&u.contributions>0)return [u.id,u.login,u.contributions]
}
export function totals(groups){
  const fields=new Set(),people=new Set()
  let rows=0
  for(const g of groups){
    if(g.rows.length)fields.add(g.field)
    const ids=new Set()
    for(const [id,login,contributions] of g.rows){
      if(!account({type:'User',id,login,contributions})||ids.has(id))throw Error('invalid or repeated account')
      ids.add(id);people.add(id);rows++
    }
  }
  return {accounts:people.size,fields:fields.size,rows}
}
export function approval(pr,reviews){
  if(!pr.merged_at||!valid(pr.user))return
  const last=new Map()
  for(const r of reviews){
    if(!valid(r.user)||r.user.id===pr.user.id||!['APPROVED','CHANGES_REQUESTED','DISMISSED'].includes(r.state))continue
    last.set(r.user.id,r)
  }
  const r=[...last.values()].find(r=>r.state==='APPROVED'&&r.commit_id===pr.head.sha&&r.submitted_at<=pr.merged_at&&
    r.html_url?.startsWith(pr.html_url+'#pullrequestreview-'))
  if(r)return {by:r.user.login,id:r.user.id,source:r.html_url,head:r.commit_id,at:r.submitted_at}
}
const pause=ms=>new Promise(done=>setTimeout(done,ms))
async function get(url,token){
  const res=await fetch(url,{headers:token?{Authorization:'Bearer '+token}:{},signal:AbortSignal.timeout(18000)})
  if(!res.ok)throw Error('HTTP '+res.status)
  return res.json()
}
const gh=path=>get('https://api.github.com/'+path,process.env.GH_TOKEN)
async function pool(items,n,fn){
  let i=0
  await Promise.all(Array.from({length:n},async()=>{
    while(i<items.length){const j=i++;await fn(items[j],j);await pause(240)}
  }))
}
export function citations(body){
  const out=new Map()
  for(const [raw] of (body||'').matchAll(/https:\/\/(?:(?:www|mobile)\.)?(?:twitter|x)\.com\/\w{1,15}\/status\/[1-9]\d{0,19}\b/gi)){
    const s=canonical(raw)
    out.set(key(s),s)
  }
  return [...out.values()]
}
async function trace(){
  const posts=new Map(),pulls=[],errors=[]
  function add(url,source){
    const id=url.split('/').at(-1)
    if(!posts.has(id))posts.set(id,{id,url,sources:[],state:'cited'})
    const item=posts.get(id)
    if(!item.sources.includes(source))item.sources.push(source)
  }
  for(const e of pilot.events)if(e.source.startsWith('https://x.com/'))add(e.source,e.citation)
  const urls=new Set(pilot.events.map(e=>e.source).filter(s=>s.startsWith('https://github.com/')))
  try{
    const recent=await gh('repos/Svyable/FraudLib/pulls?state=closed&per_page=10')
    for(const p of recent)if(p.merged_at)urls.add(p.html_url)
  }catch(e){errors.push('FraudLib '+e.message)}
  for(const phrase of ['x.com','twitter.com']){
    try{
      const q=encodeURIComponent('is:pr is:merged is:public in:body "'+phrase+'" "/status/"')
      const result=await gh('search/issues?sort=updated&order=desc&per_page=100&q='+q)
      if(result.incomplete_results)errors.push(phrase+' incomplete search')
      for(const p of result.items.filter(i=>citations(i.body).length).slice(0,12))urls.add(p.html_url)
    }catch(e){errors.push(phrase+' search '+e.message)}
  }
  await pool([...urls],3,async url=>{
    const m=url.match(/^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/pull\/(\d+)$/)
    if(!m)return
    const path='repos/'+m[1]+'/pulls/'+m[2]
    try{
      const p=await gh(path)
      if(!p.merged_at||!valid(p.user)||p.base.repo.private||p.html_url!==url)return
      const row={url,id:p.user.id,login:p.user.login,merged:p.merged_at,head:p.head.sha}
      pulls.push(row)
      for(const post of citations(p.body))add(post,url)
      const reviews=await gh(path+'/reviews?per_page=100')
      if(reviews.length===100)errors.push(url+' review page capped')
      else row.approval=approval(p,reviews)
    }catch(e){errors.push(url+' '+e.message)}
  })
  const list=[...posts.values()]
  await pool(list,2,async post=>{
    try{
      const link=post.url.replace('https://x.com/','https://twitter.com/')
      const embed=await get('https://publish.twitter.com/oembed?omit_script=true&url='+encodeURIComponent(link))
      const handle=embed.author_url?.match(/^https?:\/\/(?:twitter|x)\.com\/(\w{1,15})\/?$/i)?.[1]
      if(handle&&embed.url?.split('/').at(-1)===post.id){
        post.publishedHandle=handle
        post.state=handle.toLowerCase()===post.url.split('/')[3].toLowerCase()?'embed matched':'handle mismatch'
      }else post.error='Unconfirmed embed'
    }catch(e){post.error=e.message}
  })
  if(process.env.X_BEARER_TOKEN){
    for(let i=0;i<list.length;i+=100){
      try{
        const batch=list.slice(i,i+100)
        const x=await get('https://api.x.com/2/tweets?tweet.fields=author_id&expansions=author_id&user.fields=username&ids='+batch.map(p=>p.id).join(','),process.env.X_BEARER_TOKEN)
        for(const p of batch){
          const t=x.data?.find(t=>t.id===p.id)
          const u=x.includes?.users?.find(u=>u.id===t?.author_id)
          if(u&&/^\d+$/.test(u.id)&&/^\w{1,15}$/.test(u.username)){
            p.authorId=u.id;p.publishedHandle=u.username
            p.state=u.username.toLowerCase()===p.url.split('/')[3].toLowerCase()?'ID matched':'handle mismatch'
          }
        }
      }catch(e){errors.push('X API '+e.message)}
    }
  }
  return {posts:list,pulls,errors,ledgerRelease:pilot.release,evidenceAt:new Date().toISOString()}
}
export function reusablePrefix(groups,all){
  return groups.length>0&&groups.length<=all.length&&groups.every((g,i)=>g.repo===all[i][1]&&g.field===all[i][0])
}
async function collect(prior){
  if(new Set(sources.map(x=>x[1].toLowerCase())).size!==sources.length)throw Error('duplicate source')
  const groups=sources.map(([field,repo])=>({field,repo,rows:[],pages:0}))
  const evidence=prior?{posts:prior.posts,pulls:prior.pulls,errors:prior.errors,ledgerRelease:prior.ledgerRelease,evidenceAt:prior.evidenceAt}:await trace()
  if(prior)groups.splice(0,prior.groups.length,...prior.groups)
  const pending=groups.slice(prior?.groups.length||0)
  for(let page=1;page<=3;page++){
    const active=pending.filter(g=>!g.closed&&!g.error&&(page===1||g.field!=='Lean projects'))
    await pool(active,4,async g=>{
      if(!slug.test(g.repo))throw Error('invalid repository')
      try{
        const list=await gh('repos/'+g.repo+'/contributors?per_page=100&page='+page)
        if(!Array.isArray(list))throw Error('invalid contributor page')
        g.pages++
        const seen=new Set(g.rows.map(r=>r[0]))
        for(const u of list){
          const row=account(u)
          if(row&&!seen.has(row[0])){seen.add(row[0]);g.rows.push(row)}
        }
        g.closed=list.length<100
      }catch(e){g.error=e.message}
    })
    console.log('Page',page,totals(groups),'errors',groups.filter(g=>g.error).map(g=>[g.repo,g.error]))
  }
  const now=new Date().toISOString()
  for(const g of pending)g.at=now
  return {version:1,at:prior?.at||now,revision:process.env.REVISION,groups,...totals(groups),...evidence}
}
async function main(){
  const [out,mode]=process.argv.slice(2)
  let previous
  if(mode==='publish'){
    try{
      const data=await get('https://svyable.github.io/LibLib/credit/world.json')
      if(data.version===1&&reusablePrefix(data.groups,sources)&&
         totals(data.groups).accounts>=10000&&totals(data.groups).fields>=100)previous=data
    }catch{console.log('No usable prior release')}
  }
  const fresh=previous&&!previous.stale&&previous.at.slice(0,10)===new Date().toISOString().slice(0,10)
  // When the credited sources change mid-day, refresh just the references.
  // Preserve the original sample time for the cached account directory.
  let d=fresh?(previous.groups.length===sources.length?previous:await collect(previous)):await collect()
  if(fresh&&previous.ledgerRelease!==pilot.release)d={...d,...await trace()}
  console.log('Audit',totals(d.groups),'merged',d.pulls.length,'distinct-author head approvals',d.pulls.filter(p=>p.approval).length,'X posts',d.posts.length,'embed/ID matches',d.posts.filter(p=>p.state.endsWith('matched')).length,'failures',d.errors)
  console.log('X attribution states',Object.fromEntries([...new Set(d.posts.map(p=>p.state))].map(state=>[state,d.posts.filter(p=>p.state===state).length])))
  for(const p of d.posts.filter(p=>pilot.events.some(e=>e.source===p.url)))console.log('Cited post',p.id,p.state)
  for(const p of d.pulls.filter(p=>p.approval))console.log('Approval',p.url,p.approval.source)
  if(d.accounts<10000||d.fields<100||!d.pulls.some(p=>p.url.startsWith('https://github.com/Svyable/FraudLib/'))||!d.pulls.some(p=>p.approval)){
    if(!previous)throw Error('Coverage gate failed')
    console.log('::warning::Preserving last successful world release')
    d={...previous,stale:true}
  }
  writeFileSync(out,JSON.stringify(d))
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main()
