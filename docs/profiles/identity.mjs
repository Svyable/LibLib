// SPDX-License-Identifier: 0BSD
import {gigaURL} from './links.mjs'
const positive=n=>Number.isSafeInteger(n)&&n>0
const login=/^[a-z0-9-]{1,39}$/i
const normal=s=>String(s).trim().replace(/\s+/g,' ').toLowerCase()
const fail=message=>{throw Error(message)}
const sourceURL=(s,owner)=>{
  try{const u=new URL(s);return u.protocol==='https:'&&u.hostname==='github.com'&&!u.username&&!u.password&&!u.port&&normal(u.pathname.split('/')[1])===normal(owner)}catch{return false}
}

// Project only identity fields from the existing v3 generated directory.
// Ranking/count fields are deliberately unused.
export function buildIdentityIndex(data,aliases){
  if(!data||data.version!==3||!Array.isArray(data.index)||!Array.isArray(data.directory)||
      data.accounts!==data.index.length||!Number.isSafeInteger(data.matched)||data.matched<0)fail('Invalid profile directory')
  const byId=new Map(),giga=new Map(),linked=new Set()
  for(const row of data.index){
    if(!Array.isArray(row)||!positive(row[0])||typeof row[1]!=='string'||!login.test(row[1])||byId.has(row[0]))fail('Conflicting numeric account')
    byId.set(row[0],{id:row[0],login:row[1],giga:null,aliases:[]})
  }
  for(const row of data.directory){
    if(!Array.isArray(row)||!gigaURL(row[0])||row.length<7||giga.has(normal(row[0])))fail('Invalid GigaLean directory identity')
    const id=row[6],handle=row[0]
    if(id!==null&&(!positive(id)||!byId.has(id)||linked.has(id)))fail('Conflicting linked profile')
    if(id!==null){linked.add(id);byId.get(id).giga=handle}
    giga.set(normal(handle),{handle,id})
  }
  if(linked.size!==data.matched)fail('Profile directory crosswalk count mismatch')
  if(!aliases||aliases.schema!==1||!Array.isArray(aliases.entries)||aliases.entries.length>500)fail('Invalid public alias registry')
  const seen=new Set()
  for(const a of aliases.entries){
    if(!a||!positive(a.id)||!byId.has(a.id)||typeof a.login!=='string'||normal(a.login)!==normal(byId.get(a.id).login)||
        typeof a.name!=='string'||!a.name.trim()||a.name.length>160||/[\x00-\x1f\x7f]/.test(a.name)||
        !['user-confirmed public display name','user-confirmed public author name'].includes(a.basis)||
        !a.source||typeof a.source.label!=='string'||!sourceURL(a.source.url,a.login))fail('Unresolved public alias')
    const key=a.id+':'+normal(a.name)
    if(seen.has(key))fail('Duplicate account alias')
    seen.add(key);byId.get(a.id).aliases.push({name:a.name,basis:a.basis,source:a.source})
  }
  return {byId,giga}
}

// Case-insensitive exact handles and explicit names; whitespace is trimmed
// and runs of whitespace in names collapsed. No inferred fuzzy identity.
// An unprefixed all-digit query is an exact canonical numeric GitHub ID;
// @ can explicitly select an all-digit handle.
export function resolveIdentity(index,query){
  const q=normal(query)
  if(!q)return {kind:'empty',matches:[]}
  const matches=new Map()
  function add(account,reason){
    const key=account.id!==null?'id:'+account.id:'giga:'+normal(account.giga)
    if(!matches.has(key))matches.set(key,{...account,reasons:[]})
    const entry=matches.get(key)
    if(!entry.reasons.includes(reason))entry.reasons.push(reason)
  }
  if(/^\d+$/.test(q)){
    const id=Number(q)
    if(!positive(id)||String(id)!==q)return {kind:'malformed-id',matches:[]}
    if(index.byId.has(id))add(index.byId.get(id),'numeric GitHub ID')
  }else{
    const handle=q.startsWith('@')?q.slice(1):q
    const handleOnly=q.startsWith('@')
    for(const account of index.byId.values()){
      if(normal(account.login)===handle)add(account,'exact GitHub handle')
      if(!handleOnly&&account.aliases.some(a=>normal(a.name)===q))add(account,'explicit public name alias')
    }
    const g=index.giga.get(handle)
    if(g){
      if(g.id===null)add({id:null,login:null,giga:g.handle,aliases:[]},'exact GigaLean handle, no linked GitHub account')
      else add(index.byId.get(g.id),'linked GigaLean handle')
    }
  }
  const result=[...matches.values()].sort((a,b)=>(a.id??Number.MAX_SAFE_INTEGER)-(b.id??Number.MAX_SAFE_INTEGER)||String(a.giga).localeCompare(String(b.giga)))
  return {kind:result.length>1?'ambiguous':result.length===1?'exact':'unknown',matches:result}
}
export function identityLinks(record){
  return {profile:record.id===null?null:'../profiles/?id='+record.id,
    github:record.id===null?null:'https://github.com/'+encodeURIComponent(record.login),
    giga:record.giga?gigaURL(record.giga):null}
}
