// SPDX-License-Identifier: 0BSD
// Offline benchmark. No network, no ranking changes, no proof claims.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
const hash=(algorithm,b)=>createHash(algorithm).update(b).digest('hex')
const gitHash=b=>hash('sha1',Buffer.concat([Buffer.from('blob '+b.length+'\0'),b]))
const lower=s=>{assert.equal(typeof s,'string');return s.toLowerCase()}
const distinct=(xs,label)=>{const s=new Set(xs);assert.equal(s.size,xs.length,label+' duplicate');return s}
const union=(...sets)=>new Set(sets.flatMap(s=>[...s]))
const minus=(a,b)=>[...a].filter(x=>!b.has(x)).sort()
const overlap=(a,b)=>a.size-minus(a,b).length
const subset=(a,b)=>assert.deepEqual(minus(a,b),[])
const equal=(a,b)=>{subset(a,b);subset(b,a)}
const raw=(d,k)=>{const b=readFileSync(join(d,k+'.data'));return b}
export function legacyNames(text){
  const names=[];let name=null
  for (const line of text.split(/\r?\n/)){
    const top=/^([a-zA-Z0-9_.-]+):$/.exec(line)
    if(top)name=top[1]
    const org=/^  organization: '([a-zA-Z0-9_.-]+)'$/.exec(line)
    if(org){assert.ok(name);names.push(lower(org[1]+'/'+name));name=null}
  }
  return distinct(names,'legacy repo')
}
export function evaluate(d){
  const G=distinct(d.giga.repositories.filter(x=>x.proof_assistant==='lean4').map(x=>lower(x.full_name)),'Giga Lean4 name')
  const P=distinct(d.projects.map(x=>lower(x[0])),'search project')
  const C=distinct(d.census.rows.map(x=>lower(x.repo)),'census name')
  const T=distinct(d.census.rows.filter(x=>x.track).map(x=>lower(x.repo)),'tracked')
  const D=union(P,new Set(d.census.rows.filter(x=>['pkg','tree','giga','track'].some(k=>k in x)).map(x=>lower(x.repo))))
  const H=union(P,C)
  const R=distinct(d.reservoir.rows.map(x=>lower(x[0])),'Reservoir source name')
  distinct(d.reservoir.rows.map(x=>x[5]),'Reservoir opaque source ID')
  const B=distinct(d.reservoir.dependencies.map(x=>lower(x[0])),'historical dependency name')
  const L=legacyNames(d.lean3)
  const GP=distinct(d.gigaProfiles.profiles.map(x=>lower(x.handle)),'Giga profile handle')
  const LP=distinct(d.profiles.directory.map(x=>lower(x[0])),'LibLib provider handle')
  const accounts=distinct(d.profiles.index.map(x=>x[0]),'numeric GitHub ID')
  for(const id of accounts)assert.ok(Number.isSafeInteger(id)&&id>0)
  // Record exact provider-name coverage, not an inferred identity or proof link.
  equal(G,P);subset(G,D);subset(R,D);equal(GP,LP)
  const M=new Map(d.declarationManifest.repositories.map(r=>[lower(r.repo),r]))
  assert.equal(M.size,d.declarationManifest.repositories.length)
  const LS=distinct(d.declarations.projects.map(r=>lower(r.repo)),'local declaration repo')
  subset(LS,new Set(M.keys()))
  for(const r of d.declarations.projects){
    const expected=M.get(lower(r.repo))
    assert.equal(r.head,expected.head_sha)
    assert.equal(r.inputCount,expected.decl_count)
  }
  const omitted=minus(new Set(M.keys()),LS)
  const PP=distinct(d.palomarPilot.entries.map(x=>x.id),'Palomar pilot ID')
  const FP=distinct(d.palomarPage.entries.map(x=>x.id),'Palomar first-page ID')
  assert.equal(d.palomarPilot.revision,d.palomarPage.revision)
  assert.equal(d.palomarPilot.release,d.palomarPage.release);subset(FP,PP)
  return {
    directory:{live:D.size,rawCensus:C.size,heldProjection:H.size,liveBeyondGiga:minus(D,G).length,heldBeyondGiga:minus(H,G).length,tracked:T.size,complete:d.census.rows.filter(x=>x.track?.[1]==='complete').length,partial:d.census.rows.filter(x=>x.track?.[1]==='partial').length,unavailable:d.census.rows.filter(x=>x.track?.[1]==='unavailable').length},
    gigaLean:{reportedAllAssistants:d.giga.repositories.length,lean4:G.size,otherAssistants:d.giga.repositories.length-G.size,liveDirectory:overlap(G,D),heldProjection:overlap(G,H),tracked:overlap(G,T),gitlab:[...G].filter(x=>x.startsWith('gitlab.com:')).length,rawCensusMissing:minus(G,C).length},
    reservoir:{packages:R.size,liveDirectory:overlap(R,D),heldProjection:overlap(R,H),tracked:overlap(R,T),overlapGiga:overlap(R,G),outsideGiga:minus(R,G).length,aliases:d.reservoir.aliases.length,unknownLicense:d.reservoir.rows.filter(x=>x[4]===null).length,dependencies:B.size,dependenciesLive:overlap(B,D),dependenciesHeld:overlap(B,H),dependenciesTracked:overlap(B,T)},
    lean3:{listed:L.size,live:overlap(L,D),held:overlap(L,H),missingLive:minus(L,D),missingHeld:minus(L,H)},
    profiles:{providerHandles:GP.size,liblibProviderHandles:LP.size,intersection:overlap(GP,LP),numericGitHubAccounts:accounts.size,linkedProviderRecords:d.profiles.matched,primaryMergeAuthors:d.profiles.primary},
    declarations:{manifestRepos:M.size,manifestParsedRows:d.declarationManifest.repositories.reduce((n,x)=>n+x.decl_count,0),localRepoHeads:d.declarations.projects.length,localLocationRows:d.declarations.projects.reduce((n,x)=>n+x.count,0),missingManifestRepos:omitted,missingManifestRows:omitted.reduce((n,k)=>n+M.get(k).decl_count,0)},
    palomar:{revision:d.palomarPage.revision,release:d.palomarPage.release,providerCurrentIDs:d.palomarPage.totals.results,providerSourceRepos:d.palomarPage.totals.projects,liveHistoricalPilotIDs:PP.size}
  }
}
export function checkExpected(observed,expected){
  for(const [axis,actual] of Object.entries(observed))
    for(const [metric,value] of Object.entries(actual))assert.deepEqual(value,expected[axis][metric],axis+'.'+metric)
}
if(process.argv[1]&&process.argv[1].endsWith('/coverage-benchmark.mjs')){
  const dir=process.argv[2]
  if(!dir)throw Error('Usage: node scripts/coverage-benchmark.mjs INPUT_DIR')
  const ledger=JSON.parse(readFileSync(new URL('../docs/recon/coverage-benchmark.json',import.meta.url)))
  const data={}
  for(const [key,input] of Object.entries(ledger.inputs)){
    const b=raw(dir,key)
    if(input.sha256)assert.equal(hash('sha256',b),input.sha256,key+' exact bytes changed')
    if(input.gitBlob)assert.equal(gitHash(b),input.gitBlob,key+' exact Git blob changed')
    data[key]=key==='lean3'?b.toString('utf8'):JSON.parse(b)
  }
  assert.equal(data.census.at,ledger.observedAt)
  assert.equal(data.profiles.at,ledger.observedAt)
  const seen=evaluate(data);checkExpected(seen,ledger.results)
  console.log(JSON.stringify(seen,null,2))
  console.log('Exact dated input and set assertions passed; held projection remains undeployed.')
}
