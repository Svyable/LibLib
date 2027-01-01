// SPDX-License-Identifier: 0BSD
// Bounded, opt-in metadata lookups only. No archival requests or ranking credit.
const BASE='https://archive.softwareheritage.org/api/1/'
const SHA=/^[0-9a-f]{40}$/
const SLUG=/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/
const TYPES=new Set(['cnt','dir','rev','rel','snp'])
const MAX_BYTES=256*1024
const validDate=x=>typeof x==='string' && Number.isFinite(Date.parse(x))
function check(ok,msg){if(!ok)throw Error(msg)}
export function coreSwhid(type,sha){
  check(TYPES.has(type)&&SHA.test(sha),'Invalid intrinsic identifier')
  return 'swh:1:'+type+':'+sha
}
export function parseCoreSwhid(id){
  const m=typeof id==='string'&&/^swh:1:(cnt|dir|rev|rel|snp):([0-9a-f]{40})$/.exec(id)
  if(!m)return null
  return {type:m[1],sha:m[2]}
}
export function validatePin(p){
  check(p&&typeof p.repo==='string'&&SLUG.test(p.repo)&&!p.repo.split('/').some(s=>s==='.'||s==='..')&&
    typeof p.revision==='string'&&SHA.test(p.revision)&&typeof p.blob==='string'&&SHA.test(p.blob)&&
    typeof p.path==='string'&&p.path.length<=400&&p.path.endsWith('.lean')&&
    !p.path.split('/').some(s=>!s||s==='.'||s==='..'||/[\\\x00-\x1f\x7f]/.test(s)),'Invalid GitHub Lean source pin')
  return {repo:p.repo,revision:p.revision,path:p.path,blob:p.blob}
}
export function sourceKey(node){
  const p=validatePin(node)
  return JSON.stringify([p.repo.toLowerCase(),p.revision,p.path,p.blob])
}
export function canonicalOrigin(p){return 'https://github.com/'+validatePin(p).repo}
export function expectedIds(p){
  p=validatePin(p)
  return {revision:coreSwhid('rev',p.revision),content:coreSwhid('cnt',p.blob)}
}
// These IDs are computable from the forge pin. Computability is not archive existence.
const statuses=new Set(['exact-match','mismatch','missing','unavailable','rate-limited','not-checked'])
const originStatuses=new Set(['snapshot-observed','missing','unavailable','rate-limited','not-checked','mismatch'])
function state(res){return res?.status==='ok'?'mismatch':res?.status??'not-checked'}
function expectedRef(ref){return ref===null||typeof ref==='string'&&/^refs\/(?:tags|heads)\/[A-Za-z0-9._/-]{1,100}$/.test(ref)&&!ref.split('/').some(x=>!x||x==='.'||x==='..')}
// All inputs are point observations from the fixed REST endpoints (not arbitrary forge metadata).
export function composeArchiveEvidence(pin, observations, observedAt, ref=null){
  pin=validatePin(pin);check(validDate(observedAt)&&expectedRef(ref),'Invalid observation or ref')
  const origin=canonicalOrigin(pin),expected=expectedIds(pin)
  const {visit,revision,file,snapshot,release}=observations
  const v=visit?.data,r=revision?.data,f=file?.data,s=snapshot?.data,l=release?.data
  let originStatus=state(visit),visitRecord=null,revisionId=null,directoryId=null,contentId=null,fileStatus=state(file),snapshotLink='unproven'
  if(visit?.status==='ok'&&v?.origin===origin&&v.status==='full'&&SHA.test(v.snapshot)&&Number.isSafeInteger(v.visit)&&v.visit>0&&validDate(v.date)){
    originStatus='snapshot-observed';visitRecord={number:v.visit,date:v.date,snapshot:coreSwhid('snp',v.snapshot)}
  }
  if(revision?.status==='ok'&&r?.id===pin.revision&&r.type==='git'&&r.synthetic===false&&SHA.test(r.directory)){
    revisionId=expected.revision;directoryId=coreSwhid('dir',r.directory)
  }
  // Never emit a positive archival match solely from an independently known content hash.
  if(revisionId&&file?.status==='ok'&&f?.type==='file'&&f.path===pin.path&&f.revision===pin.revision&&
    f.content?.status==='visible'&&f.content?.checksums?.sha1_git===pin.blob&&f.content?.swhid===expected.content){
    fileStatus='exact-match';contentId=expected.content
  }else if(!revisionId&&revision?.status!=='ok'){
    fileStatus=state(revision)
  }
  let releaseId=null
  if(ref&&revisionId&&visitRecord&&snapshot?.status==='ok'&&s?.id===v.snapshot){
    const branch=s.branches&&Object.hasOwn(s.branches,ref)?s.branches[ref]:null
    if(branch?.target_type==='revision'&&branch.target===pin.revision){snapshotLink='exact-ref'}
    else if(branch?.target_type==='release'&&SHA.test(branch.target)&&release?.status==='ok'&&
      l?.id===branch.target&&l.target_type==='revision'&&l.target===pin.revision){
      snapshotLink='exact-release-ref';releaseId=coreSwhid('rel',l.id)
    }
  }
  const record={pin,origin,observedAt,expected,originStatus,visit:visitRecord,
    revision:revisionId,directory:directoryId,content:contentId,fileStatus,ref,snapshotLink,release:releaseId}
  validateArchiveEvidence(record);return record
}
export function validateArchiveEvidence(x){
  const p=validatePin(x?.pin),ids=expectedIds(p)
  check(x.origin===canonicalOrigin(p)&&validDate(x.observedAt)&&x.expected?.revision===ids.revision&&x.expected?.content===ids.content&&
    statuses.has(x.fileStatus)&&originStatuses.has(x.originStatus)&&expectedRef(x.ref),'Invalid archive record')
  check((x.revision===null&&x.directory===null)||(x.revision===ids.revision&&parseCoreSwhid(x.directory)?.type==='dir'),'Invalid revision evidence')
  check(x.fileStatus==='exact-match'?(x.content===ids.content&&x.revision===ids.revision):x.content===null,'Unsupported content match')
  check(x.originStatus==='snapshot-observed'?x.visit&&Number.isSafeInteger(x.visit.number)&&x.visit.number>0&&validDate(x.visit.date)&&parseCoreSwhid(x.visit.snapshot)?.type==='snp':x.visit===null,'Invalid origin snapshot evidence')
  check(['unproven','exact-ref','exact-release-ref'].includes(x.snapshotLink),'Invalid snapshot relation')
  if(x.snapshotLink!=='unproven')check(x.visit&&x.ref&&x.revision===ids.revision,'Unsupported snapshot relation')
  if(x.snapshotLink==='exact-release-ref')check(parseCoreSwhid(x.release)?.type==='rel','Invalid release evidence')
  else check(x.release===null,'Unexpected release')
  return x
}
// Native lineage nodes use repo/revision/path/blob. Require all four, not path alone.
export function archiveEvidenceFor(node,manifest){
  const key=sourceKey(node),rows=manifest?.records
  check(manifest?.schema===1&&Array.isArray(rows)&&rows.length<=2,'Invalid bounded archive manifest')
  const seen=new Set();let hit=null
  for(const r of rows){validateArchiveEvidence(r);const k=sourceKey(r.pin);check(!seen.has(k),'Duplicate archive source pin');seen.add(k);if(k===key)hit=r}
  return hit
}
export function contentPermalink(record){
  validateArchiveEvidence(record)
  // Object permalink is intentionally unqualified; only a verified ref can supply context.
  return record.fileStatus==='exact-match'?'https://archive.softwareheritage.org/browse/'+record.content+'/':null
}
async function getJson(path,fetchImpl){
  try{
    const r=await fetchImpl(BASE+path,{method:'GET',headers:{Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(20000)})
    if(r.status===429)return {status:'rate-limited'}
    if(r.status===404)return {status:'missing'}
    if(!r.ok||!r.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return {status:'unavailable'}
    // Read bounded metadata; never fetch raw source or arbitrary response URLs; person fields in metadata are not retained.
    const reader=r.body?.getReader()
    if(!reader)return {status:'unavailable'}
    let n=0;const chunks=[]
    while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>MAX_BYTES){await reader.cancel();return {status:'unavailable'}}chunks.push(value)}
    const bytes=new Uint8Array(n);let i=0;for(const c of chunks){bytes.set(c,i);i+=c.length}
    return {status:'ok',data:JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))}
  }catch{return {status:'unavailable'}}
}
// Caller supplies at most two already-public, exact Git pins and chooses when to run.
// Sequential; no retries, no background refresh, stops further requests on 429/denial.
export async function inspectArchivePins(pins,{fetchImpl=fetch,now=()=>new Date().toISOString()}={}){
  check(Array.isArray(pins)&&pins.length>0&&pins.length<=2,'At most two explicit public pins')
  const keys=new Set();for(const x of pins){const k=sourceKey(x.pin);check(!keys.has(k)&&expectedRef(x.ref??null),'Duplicate pin or invalid ref');keys.add(k)}
  const records=[];let stopped=false
  const read=async path=>{if(stopped)return {status:'not-checked'};const x=await getJson(path,fetchImpl);if(x.status==='rate-limited'||x.status==='unavailable')stopped=true;return x}
  for(const item of pins){
    const p=validatePin(item.pin),ref=item.ref??null,origin=canonicalOrigin(p)
    const visit=await read('origin/'+origin+'/visit/latest/?require_snapshot=true')
    const revision=await read('revision/'+p.revision+'/')
    const file=revision.status==='ok'?await read('revision/'+p.revision+'/directory/'+p.path.split('/').map(encodeURIComponent).join('/')+'/'):{status:'not-checked'}
    const v=visit.data
    const snapshot=ref&&v?.origin===origin&&v.status==='full'&&SHA.test(v.snapshot)?
      await read('snapshot/'+v.snapshot+'/?branches_from='+encodeURIComponent(ref)+'&branches_count=1'):{status:'not-checked'}
    const b=snapshot.data?.branches&&Object.hasOwn(snapshot.data.branches,ref)?snapshot.data.branches[ref]:null
    const release=b?.target_type==='release'&&SHA.test(b.target)?await read('release/'+b.target+'/'):{status:'not-checked'}
    records.push(composeArchiveEvidence(p,{visit,revision,file,snapshot,release},now(),ref))
  }
  return {schema:1,scope:'Bounded source provenance only; no proof, authorship, license, adoption or score inference.',records}
}
