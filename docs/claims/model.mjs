// SPDX-License-Identifier: 0BSD
import {summarize} from '../registrations/model.mjs'
import {sourceLink} from '../declarations/model.mjs'

export const scopes = {full:'Full solution',partial:'Partial result',variant:'Variant',
  counterexample:'Counterexample',alternative:'Alternative proof'}
export const axes = {statement:'Statement match',kernel:'Kernel replay',review:'Independent review',
  editorial:'Editorial acceptance',publication:'Publication'}
const pin = /^[a-f0-9]{40}$/
const slug = /^[a-z0-9-]+$/
const positive = n => Number.isSafeInteger(n) && n>0
const check = (ok,reason) => {if(!ok) throw Error('Claim graph · '+reason)}
const unique = xs => new Set(xs).size===xs.length
const words = x => typeof x==='string' && x.trim()
export const fold = s => s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/["#]/g,'').trim()
export const matches = (s,q) => fold(q).split(/\s+/).every(t=>fold(s).includes(t))
export const href = (p,c) => '../claims/?'+new URLSearchParams({problem:p.id,...(c?{claim:c.id}:{})})
export const negative = c => c.negative===true || c.scope==='counterexample'

function external(url) {
  const u=new URL(url)
  check(u.protocol==='https:'&&!u.username&&!u.password,'unsafe source')
}
function verifyFacts(facts=[]) {
  for(const f of facts) {
    check(Object.hasOwn(axes,f.axis)&&words(f.note),'unknown check')
    external(f.url)
  }
}
export function facts(proof){
  // Only checks of this artifact apply. Literature, other proofs and CI stay separate.
  const all=[...(proof.origin?.checks??[]),...(proof.checks??[])]
  return Object.keys(axes).map(axis=>({axis,records:all.filter(r=>r.axis===axis)}))
}
export const locationOf = (proof,line=proof.line) => sourceLink({
  repo:proof.origin.repo,head_sha:proof.origin.rev,path:proof.path,line
})
export function graph(input,registrations){
  check(input.version===1 && pin.test(input.corpusRevision),'unknown schema or corpus')
  const versions=summarize(registrations.entries).versions
  const sources=new Map(), seen=new Set(), bindings=new Map()
  for(const [key,s] of Object.entries(input.sources)){
    check(slug.test(key)&&/^[\w.-]+\/[\w.-]+$/.test(s.repo)&&pin.test(s.rev),'unversioned source')
    if(s.commitAuthor!=null) check(positive(s.commitAuthor),'commit account')
    const registration=versions.get(s.registration)
    if(s.registration){
      check(registration && registration.source.repository===s.repo &&
        registration.source.commit===s.rev && !bindings.has(s.registration),'registration mismatch')
      bindings.set(s.registration,0)
    }
    check(s.blobs&&Object.values(s.blobs).every(hash=>pin.test(hash)),'missing file hashes')
    if(s.digest) external(s.digest)
    if(s.ci) {
      external(s.ci)
      check(s.ci.startsWith('https://github.com/'+s.repo+'/actions/runs/')&&/\/\d+$/.test(s.ci),'CI repository')
    }
    verifyFacts(s.checks)
    sources.set(key,{...s,record:registration})
  }
  check(unique(input.problems.map(p=>p.id)),'duplicate problem')
  return input.problems.map(p=>{
    check(slug.test(p.id)&&words(p.title)&&words(p.discipline)&&p.claims.length,'invalid problem')
    if(p.number) check(p.id==='erdos-'+p.number && positive(p.number),'problem number')
    const ids=p.claims.map(c=>c.id)
    check(unique(ids),'duplicate claim')
    for(const n of p.notes??[]){external(n.url);check(words(n.title)&&words(n.text),'invalid note')}
    const claims=p.claims.map(c=>{
      check(slug.test(c.id)&&words(c.title)&&words(c.statement)&&Object.hasOwn(scopes,c.scope)&&c.proofs.length,'invalid claim')
      for(const r of c.related??[]) {external(r.url);verifyFacts(r.checks)}
      const proofs=c.proofs.map(t=>{
        verifyFacts(t.checks)
        if(!t.source){
          check(words(t.label)&&!t.uses&&!t.declaration,'invalid literature')
          external(t.url)
          return t
        }
        const origin=sources.get(t.source)
        check(origin && words(t.declaration)&&positive(t.line)&&positive(t.end)&&t.end>=t.line,'invalid proof')
        check(pin.test(origin.blobs[t.path]),'missing source blob')
        const url=locationOf({...t,origin})
        const key=[origin.repo.toLowerCase(),origin.rev,t.path,t.declaration].join(':')
        check(!seen.has(key),'duplicate proof target')
        seen.add(key)
        if(origin.registration){
          const n=bindings.get(origin.registration)+1
          check(n<=origin.record.theoremCount,'too many registered targets')
          bindings.set(origin.registration,n)
        }
        if(t.spec){external(t.spec);check(t.spec.startsWith('https://github.com/'+origin.repo+'/blob/'+origin.rev+'/'),'wrong challenge pin')}
        if(t.card)external(t.card)
        check(unique((t.uses??[]).map(e=>[e.line,e.name??e.claim].join(':'))),'duplicate application')
        for(const e of t.uses??[]){
          check(positive(e.line)&&e.line>=t.line&&e.line<=t.end&&words(e.reason),'missing proof site')
          check((e.kind==='application'&&ids.includes(e.claim)&&e.claim!==c.id&&!e.name)||
            (e.kind==='call'&&words(e.name)&&!e.claim),'unwarranted reuse')
        }
        return {...t,origin,url:url+'-L'+t.end}
      })
      return {...c,proofs}
    })
    const artifacts=claims.flatMap(c=>c.proofs)
    const records=[...new Set(artifacts.map(t=>t.origin?.record).filter(Boolean))]
    const digests=[...new Set(artifacts.map(t=>t.origin?.digest).filter(Boolean))]
    return {...p,claims,records,digests,artifacts}
  })
}
export function forDeclaration(problems,h){
  return problems.flatMap(p=>p.claims.flatMap(c=>c.proofs.flatMap(t=>
    t.origin?.repo.toLowerCase()===h.repo.toLowerCase() && t.path===h.path &&
    (t.declaration===h.name || t.declaration===h.qualified_name)
      ? [{p,c,t,exact:t.origin.rev===h.head_sha && t.line===h.line}]:[])))
}
export function forProfile(problems,id){
  return problems.flatMap(p=>{
    const claims=p.claims.filter(c=>c.proofs.some(t=>t.origin?.commitAuthor===id))
    return claims.length?[{p,claims}]:[]
  })
}
export function forRegistration(problems,r){
  if(!r?.source)return undefined // Complete Palomar listing summaries can omit source identity.
  return problems.find(p=>p.records.some(x=>x.id===r.id && x.version===r.version &&
    x.source.repository===r.source.repository && x.source.commit===r.source.commit))
}
export function searchable(c){
  return [c.title,c.statement,scopes[c.scope],...(c.related??[]).map(r=>r.label),
    ...c.proofs.flatMap(t=>[t.label,t.declaration,t.path,t.origin?.repo,t.origin?.rev,t.origin?.registration,
    t.origin?.record?.title,...(t.origin?.record?.authors??[]),...(t.uses??[]).map(e=>e.name??e.claim)])].join(' ')
}
export function validateCorpus(d,revision){
  check(d.version===1&&d.revision===revision&&pin.test(revision),'mixed corpus revisions')
  check(d.source==='https://github.com/plasma-ai/erdos'&&d.license==='https://creativecommons.org/licenses/by/4.0/','source')
  const numbers=new Set(d.problems.map(p=>p.number)), ids=new Set(d.theory.map(t=>t.id))
  check(numbers.size===d.problems.length&&ids.size===d.theory.length,'duplicate corpus record')
  for(const p of d.problems)check(positive(p.number)&&/^[a-z0-9_]+$/.test(p.topic)&&
    p.library.every(i=>Number.isInteger(i)&&typeof d.library[i]==='string'),'missing digest')
  for(const t of d.theory)check(t.dependsOn.every(id=>ids.has(id)&&id!==t.id),'missing dependency')
  for(const t of [...d.theory,...d.research])check(t.problems.every(n=>numbers.has(n)),'missing problem')
  return d
}
export async function read(path){
  const r=await fetch(new URL(path,import.meta.url))
  if(!r.ok)throw Error('Unavailable snapshot')
  return r.json()
}
let cache
export function loadGraph(){
  return cache??=Promise.all([read('evidence.json'),read('../registrations/registrations.json')])
    .then(([data,registry])=>({problems:graph(data,registry),revision:data.corpusRevision}))
}
