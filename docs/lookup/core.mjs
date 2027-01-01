// SPDX-License-Identifier: 0BSD
// Shared pure URL, receipt validation and matching logic. No provider calls.
const hex=/^[0-9a-f]{40}$/
const repoPattern=/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/
const safeRepo=r=>typeof r==='string'&&repoPattern.test(r)&&r.split('/').every(p=>p!=='.'&&p!=='..')
const loginPattern=/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/
const namePattern=/^[A-Za-z_][A-Za-z0-9_']*(?:\.[A-Za-z_][A-Za-z0-9_']*)*$/
const positive=n=>Number.isSafeInteger(n)&&n>0
const sha=x=>typeof x==='string'&&hex.test(x)
const fail=msg=>{throw Error(msg)}

export function parseLookup(search=''){
  const raw=search.startsWith('?')?search.slice(1):search
  if(!raw)return ''
  if(raw.length>1800||/%(?![0-9a-f]{2})/i.test(raw))fail('Invalid URL encoding')
  let query
  try {
    if(raw.includes('=')||raw.includes('&')){
      // One named field only: duplicate or unknown keys are ambiguous.
      const parts=raw.split('&')
      if(parts.length!==1||!parts[0].startsWith('q='))fail('Use ?query or ?q=query')
      query=decodeURIComponent(parts[0].slice(2).replace(/\+/g,' '))
    }else query=decodeURIComponent(raw.replace(/\+/g,' '))
  }catch{fail('Invalid or ambiguous lookup URL')}
  query=query.trim()
  if(query.length>200||/[\x00-\x1f\x7f]/.test(query))fail('Invalid lookup query')
  return query
}
export function queryURL(q){return '?q='+encodeURIComponent(q)}
export function routes(q,resolution=null){
  const profile=resolution?.kind==='exact'&&resolution.matches.length===1?resolution.matches[0].id:null
  const x=encodeURIComponent(q)
  return {
    profile:profile?'../profiles/?id='+profile:'../profiles/?directory=1&q='+x,
    exactProfile:profile??null,
    repos:'../finder/?q='+x+'&mode=repos',
    declarations:'../declarations/?q='+x,
    comparison:'../declarations/compare.html?q='+x
  }
}
function safePath(path){
  return typeof path==='string'&&path.endsWith('.lean')&&
    path.split('/').every(p=>p!=='.'&&p!=='..'&&/^[A-Za-z0-9_.-]+$/.test(p))
}
export function receiptKey(r){
  return [r.repositoryId,r.pr,r.head,r.path,r.start].join(':')
}
export function validateSnapshot(data){
  if(!data||data.schema!==1||data.coverage!=='bounded-public-selected-source'||
      data.verification!=='source-only'||!Array.isArray(data.rows)||data.rows.length>500||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(data.observedAt)||
      !Number.isFinite(Date.parse(data.observedAt))||typeof data.scope!=='string') fail('Invalid snapshot')
  const seen=new Set(),repos=new Map(),ids=new Map()
  for(const r of data.rows){
    if(!r||!safeRepo(r.repo)||!positive(r.repositoryId)||!positive(r.pr)||
        !r.author||!loginPattern.test(r.author.login)||!positive(r.author.id)||
        !['open','draft','merged','closed'].includes(r.state)||typeof r.historical!=='boolean'||
        !['public','private'].includes(r.visibility)||!Number.isFinite(Date.parse(r.observedAt))||
        (r.supersededHead!==null&&!sha(r.supersededHead))||(r.replacesName!==null&&!namePattern.test(r.replacesName))||
        (r.historical!==(r.supersededHead!==null))||
        !sha(r.head)||!sha(r.blob)||!safePath(r.path)||!positive(r.start)||!positive(r.end)||
        r.end<r.start||r.end-r.start>50||r.kind!=='theorem'||!namePattern.test(r.name)||
        !namePattern.test(r.localName)||!r.name.endsWith('.'+r.localName)||
        typeof r.header!=='string'||r.header.match(/^(private )?theorem (\S+)/)?.[2]!==r.localName||r.header.startsWith('private ')!==(r.visibility==='private')||
        r.header.length>5000||r.sourceLicense!=='Apache-2.0'||typeof r.sourceCopyright!=='string'||!r.sourceCopyright.startsWith('Copyright (c)')||typeof r.sourceAuthors!=='string'||!r.sourceAuthors||!['added-header-in-pr-diff','header-in-pinned-pr-file'].includes(r.observation)) fail('Invalid declaration receipt')
    const m=r.mainCheck
    if(!m||!safeRepo(m.repo)||!sha(m.commit)||
      !['no-matching-header-in-same-file','same-file-not-present-on-upstream-main'].includes(m.result)||
      (m.result==='no-matching-header-in-same-file'?!sha(m.blob):m.blob!==null))fail('Invalid candidate comparison')
    const rk=r.repo.toLowerCase(), prior=repos.get(r.repositoryId)
    if((prior&&prior!==rk)||(ids.has(rk)&&ids.get(rk)!==r.repositoryId))fail('Conflicting repository identity')
    repos.set(r.repositoryId,rk); ids.set(rk,r.repositoryId)
    const k=receiptKey(r)
    if(seen.has(k))fail('Duplicate source receipt')
    seen.add(k)
  }
  // Every supersession/rename must point to an observed counterpart in the same repository, PR and path.
  for(const r of data.rows){
    if(r.supersededHead&&!data.rows.some(t=>t.repositoryId===r.repositoryId&&t.pr===r.pr&&t.path===r.path&&t.head===r.supersededHead&&t.replacesName===r.name&&t.visibility==='private'))fail('Unresolved historical replacement')
    if(r.replacesName&&!data.rows.some(t=>t.repositoryId===r.repositoryId&&t.pr===r.pr&&t.path===r.path&&t.name===r.replacesName&&t.supersededHead===r.head&&t.historical))fail('Unresolved rename provenance')
  }
  return data
}
export function matchLookup(data,q,resolution=null){
  validateSnapshot(data)
  if(!q)return {kind:'empty',rows:[],exactCount:0}
  const exact=data.rows.filter(r=>r.name===q||r.localName===q||r.name.split('.').at(-1)===q)
  if(exact.length){
    const linked=data.rows.filter(r=>r.replacesName&&exact.some(t=>t.name===r.replacesName&&t.supersededHead===r.head&&t.repositoryId===r.repositoryId&&t.pr===r.pr)&&!exact.includes(r))
    return {kind:exact.length>1?'ambiguous':'exact',rows:[...exact,...linked],exactCount:exact.length}
  }
  const lower=q.toLowerCase()
  const norm=s=>s.trim().replace(/\s+/g,' ').toLowerCase()
  const accounts=resolution?.matches??[]
  const ids=new Set(accounts.filter(a=>a.id!==null).map(a=>a.id))
  const aliasNames=new Set(accounts.flatMap(a=>a.aliases.map(n=>norm(n.name))))
  const reasons={},rows=[]
  for(const r of data.rows){
    const why=[]
    if(ids.has(r.author.id))why.push('PR author account match')
    // These are exact alias or literal source-file name text matches only.
    // They never bind a file-author string to a numeric GitHub identity.
    if(r.sourceAuthors.split(',').some(n=>aliasNames.has(norm(n)))||r.sourceAuthors.toLowerCase().includes(lower))why.push('Source-file listed author name text match (not declaration attribution)')
    if([r.name,r.header,r.repo,r.path,r.author.login].some(v=>v.toLowerCase().includes(lower)))why.push('Source receipt text match')
    if(why.length&&rows.length<50){rows.push(r);reasons[receiptKey(r)]=why}
  }
  return {kind:'related',exactCount:0,rows,reasons}
}
export function receiptLinks(r){
  const repo=r.repo.split('/').map(encodeURIComponent).join('/')
  const path=r.path.split('/').map(encodeURIComponent).join('/')
  const base='https://github.com/'+repo
  return {source:base+'/blob/'+r.head+'/'+path+'#L'+r.start+'-L'+r.end,
    pr:base+'/pull/'+r.pr,
    blob:'https://api.github.com/repos/'+repo+'/git/blobs/'+r.blob,
    author:'../profiles/?id='+r.author.id}
}
