// SPDX-License-Identifier: 0BSD
// Public repository-owner association is an identity observation, never authorship.
const login=/^[a-z0-9-]{1,39}$/i, slug=/^[a-z0-9-]+\/[a-z0-9._-]+$/i, hex=/^[0-9a-f]{40}$/
const uid=x=>Number.isSafeInteger(x)&&x>0
const lower=x=>String(x).toLowerCase()
const validHandle=x=>typeof x==='string'&&/^[a-z0-9._-]{1,100}$/i.test(x)&&x!=='.'&&x!=='..'
const urlLogin=x=>typeof x==='string'?x.match(/^https:\/\/github\.com\/([a-z0-9-]{1,39})\/?$/i)?.[1]:undefined
const avatarID=x=>typeof x==='string'?Number(x.match(/^https:\/\/avatars\.githubusercontent\.com\/u\/(\d+)(?:\?|$)/)?.[1]):NaN
const same=(a,b)=>lower(a)===lower(b)
const validSlug=x=>typeof x==='string'&&slug.test(x)&&!x.split('/').some(v=>v==='.'||v==='..')
const exact=(x,id,name)=>(typeof x==='string'||typeof x==='number')&&(String(x)===String(id)||same(x,name))
const fail=reason=>{throw Error('Invalid GigaLean identity observations: '+reason)}
export function validateIdentityObservations(data){
 if(!data||data.schema!==1||data.scope!=='public-repo-owner-association-only'||data.credit!==0||
    data.gigaSource?.repo!=='ricfulop/mit-cba-gigalean'||data.gigaSource?.path!=='api/profiles.json'||
    !hex.test(data.gigaSource.commit)||!hex.test(data.gigaSource.blob)||!Array.isArray(data.rows)||data.rows.length>1000)fail('envelope')
 const ids=new Set(),names=new Set(),handles=new Set(),repos=new Set()
 for(const r of data.rows){
  if(!r||!uid(r.id)||typeof r.login!=='string'||!login.test(r.login)||!validHandle(r.handle)||r.entity!=='researcher'||
     !exact(r.gigaExternalId,r.id,r.login)||!urlLogin(r.gigaExternalURL)||!same(urlLogin(r.gigaExternalURL),r.login)||r.gigaAvatarID!==r.id||
     r.gigaRole!=='repo_owner'||!validSlug(r.repo)||!same(r.repo.split('/')[0],r.login)||!uid(r.repoId)||
     !validSlug(r.gigaRepo)||!same(r.gigaRepo,r.repo)||r.visibility!=='public'||r.ownerType!=='User'||
     r.ownerId!==r.id||!same(r.ownerLogin,r.login)||!hex.test(r.repoHead)||
     r.githubMetadataURL!=='https://api.github.com/repos/'+r.repo||r.repoHeadURL!=='https://github.com/'+r.repo+'/tree/'+r.repoHead||
     typeof r.defaultBranch!=='string'||!r.defaultBranch||typeof r.observedAt!=='string'||!Number.isFinite(Date.parse(r.observedAt)))fail('row')
  if(ids.has(r.id)||names.has(lower(r.login))||handles.has(lower(r.handle))||repos.has(r.repoId))fail('duplicate or ambiguous identity')
  ids.add(r.id);names.add(lower(r.login));handles.add(lower(r.handle));repos.add(r.repoId)
 }
 return data.rows
}
// Reconcile the historical receipt with CURRENT GigaLean seed and observed
// accounts. Missing/changed or ambiguous live metadata stay unlinked.
export function addIdentityOnly({data,seed,people,ensure,survey,revision}){
 const rows=data===undefined?[]:validateIdentityObservations(data)
 const extra=surveyObservations(survey,seed)
 const handles=new Map(),owners=new Map(),accountNames=new Set()
 const add=(map,k,p)=>{if(!map.has(k))map.set(k,new Set());map.get(k).add(p)}
 for(const p of seed.profiles){
  add(handles,lower(p.handle),p)
  for(const c of p.connected_accounts||[])if(c.provider==='github'){
   if(c.external_handle)add(owners,lower(c.external_handle),p)
   const n=urlLogin(c.external_url);if(n)add(owners,lower(n),p)
  }
 }
 for(const a of people.values())for(const n of a.names)accountNames.add(lower(n))
 let accepted=0
 for(const r of [...rows,...extra]){
  const ns=lower(r.login),ps=handles.get(lower(r.handle))
  if(people.has(r.id)||accountNames.has(ns)||ps?.size!==1||owners.get(ns)?.size!==1)continue
  const p=[...ps][0],refs=(p.connected_accounts||[]).filter(c=>c.provider==='github')
  if(p.entity_type!=='researcher'||refs.length!==1)continue
  const c=refs[0]
  if(!same(c.external_handle,r.login)||!urlLogin(c.external_url)||!same(urlLogin(c.external_url),r.login)||!exact(c.external_id,r.id,r.login)||
     avatarID(p.avatar_url)!==r.id||!p.attributions.some(a=>a.role==='repo_owner'&&same(a.repo,r.gigaRepo)))continue
  const a=ensure(r.id,r.login)
  if(!a)continue
  accountNames.add(ns)
  a.identityOnly=true
  a.identityAssociation=r.pageSHA256
    ? {scope:'public-repo-owner-association-only',source:'census/github.json',revision,receipt:r}
    : {scope:data.scope,gigaSource:data.gigaSource,receipt:r}
  accepted++
 }
 return accepted
}

// The GitHub survey supplies numeric repository and owner IDs independently of
// the GigaLean export. A match must also survive the normal crosswalk vetoes.
export function surveyObservations(survey,seed){
  if(!survey)return []
  const indexed=new Map(),ownerNames=new Map(),ownerIds=new Map(),duplicates=new Set(),repoIds=new Set()
  for(const [repoId,repo,id,org,page] of survey.rows){
    if(!uid(repoId)||!uid(id)||!validSlug(repo))continue
    const key=lower(repo),owner=key.split('/')[0],stamp=survey.pages[page]
    if(indexed.has(key))duplicates.add(key)
    if(repoIds.has(repoId))throw Error('Conflicting GitHub survey repository ID')
    repoIds.add(repoId)
    if(ownerNames.has(owner)&&ownerNames.get(owner)!==id)ownerNames.set(owner,null)
    else ownerNames.set(owner,id)
    if(ownerIds.has(id)&&ownerIds.get(id)!==owner)ownerIds.set(id,null)
    else ownerIds.set(id,owner)
    if(org===false&&stamp&&Number.isFinite(Date.parse(stamp[2]))&&/^[a-f0-9]{64}$/.test(stamp[4]))
      indexed.set(key,{id,login:repo.split('/')[0],repo,repoId,page,observedAt:stamp[2],pageSHA256:stamp[4]})
  }
  const rows=[]
  for(const p of seed.profiles){
    if(p.entity_type!=='researcher'||!validHandle(p.handle))continue
    const refs=(p.connected_accounts||[]).filter(c=>c.provider==='github')
    if(refs.length!==1)continue
    const c=refs[0],key=lower(c.external_handle),id=ownerNames.get(key)
    if(!uid(id)||ownerIds.get(id)!==key||!login.test(key)||avatarID(p.avatar_url)!==id||
       !same(urlLogin(c.external_url),key)||!exact(c.external_id,id,key))continue
    for(const a of p.attributions){
      if(a.role!=='repo_owner'||!validSlug(a.repo))continue
      const slug=lower(a.repo),entry=indexed.get(slug)
      if(!entry||duplicates.has(slug)||entry.id!==id||lower(entry.login)!==key)continue
      rows.push({...entry,gigaRepo:a.repo,handle:p.handle})
      break
    }
  }
  return rows
}
