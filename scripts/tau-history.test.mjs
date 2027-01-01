// SPDX-License-Identifier: 0BSD
import test from 'node:test'
import assert from 'node:assert/strict'
import {parseTauHistory,matchTau} from './tau-history.mjs'

// Public #75866 and commit 80b09c9. The fixture retains just the relevant
// subject, trailers and Git fields. The parent is shortened to a root.
// https://github.com/TauCetiProject/TauCeti/pull/75866#issuecomment-8226991622
const repo='TauCetiProject/TauCeti',lib={repo,branch:'main'}
const commit='80b09c9cd36f75e3c29177097b659746c14dc22f',accepted='9e2f82fa74b130d074ebb67fd1dcba1225d3e4ca'
const parent='22a3ff244875977a011ebbd8f6a0a461ef486e1b',tree='2a02153c94b8318b3848dd77ee0f68877f08a096'
const priorTree='019c45f604f84880e8647b9b96b84955e14041a0'
const title='feat(RepresentationTheory): Cartan matrices and Tits forms of species'
const trailer='Source-PR: '+repo+'#75866\nAccepted-Head: '+accepted
const landing=[commit,parent,tree,1798637964,title+' (#75866)\n\n'+trailer+'\n\0'].join('\t')
const root=[parent,'',priorTree,1798631000,'Earlier commit\n\0'].join('\t')
const history=parseTauHistory(landing+root)
const raw={number:75866,base:{ref:'main',repo:{full_name:repo}},state:'closed',
  merged_at:null,closed_at:'2026-12-30T16:14:46Z',title:'[Merged by Bors] - '+title,head:{sha:accepted}}
const at='2026-12-30T20:36:53.922Z'
test('Tau Ceti PR and its specific canonical queue landing agree',()=>{
  assert.equal(history.head,commit)
  assert.equal(history.commits,2)
  assert.deepEqual(matchTau(lib,raw,history,at),{method:'tauceti-queue',at:'2026-12-30T13:39:24.000Z',commit})
})
test('Tau Ceti refuses unrelated, open, native, missing, future and stale evidence',()=>{
  for(const patch of [{title},{title:raw.title+'other'},{number:75865},{state:'open'},{merged_at:at},
    {merged_at:undefined},{head:null},{head:{sha:parent}},{closed_at:'bad'},{closed_at:'2026-12-22'},
    {closed_at:'2026-12-31'},{base:{ref:'dev'}},{base:{ref:'main',repo:{full_name:'Other/TauCeti'}}}])
    assert.equal(matchTau(lib,{...raw,...patch},history,at),null)
  assert.equal(matchTau({repo:'Other/TauCeti'},raw,history,at),null)
  assert.equal(matchTau(lib,raw,null,at),null)
  assert.equal(matchTau(lib,raw,history,'bad'),null)
  assert.equal(matchTau(lib,raw,history,'2026-12-29'),null)
})
test('Tau Ceti rejects repeated or mismatched trailers and ambiguous Git ancestry',()=>{
  for(const replacement of [trailer+'\nrepair',trailer+'\n'+trailer,trailer.replace(repo,'Other/TauCeti'),
    trailer.replace('75866','75865'),trailer.replace(accepted,'bad'),'','source-pr: bad\n'+trailer])
    assert.equal(parseTauHistory(landing.replace(trailer,replacement)+root).candidates.size,0)
  for(const row of [landing.replace(tree,priorTree),landing.replace(parent,parent+' '+accepted)])
    assert.equal(parseTauHistory(row+root).candidates.size,0)
  assert.equal(parseTauHistory(landing+root.replace('Earlier commit','Earlier (#75866)')).candidates.size,0)
  assert.equal(parseTauHistory(landing+root.replace('Earlier commit','Other (#75867)\n\n'+trailer.replace('75866','75867'))).candidates.size,0)
  for(const input of ['',landing,landing+root.replace(parent,accepted),landing+root.slice(0,-1)])
    assert.throws(()=>parseTauHistory(input))
})
