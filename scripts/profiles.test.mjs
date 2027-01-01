// SPDX-License-Identifier: 0BSD
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {compile,crosswalk,footprint,projectCatalog} from './profiles.mjs'
import {gigaURL} from '../docs/profiles/links.mjs'
import {directoryRow,standings,externalProjects} from '../docs/profiles/metrics.mjs'
import './profile-evidence.test.mjs'
import './review-sample.test.mjs'
import './profile-submissions.test.mjs'
import './web-index.test.mjs'
import './profile-research.test.mjs'
import './profile-identity.test.mjs'
import './profile-bylines.test.mjs'
import './impact.test.mjs'
const person=(id=3)=>({id,login:'Ada',names:['Ada']})
const p={handle:'different-handle',entity_type:'researcher',avatar_url:'https://avatars.githubusercontent.com/u/3?v=4',
  connected_accounts:[{provider:'github',external_url:'https://github.com/Ada',external_handle:'Ada'}],
  attributions:[{role:'repo_owner',repo:'ada/Project',file_count:12,decl_count:47,paper_id:'a'}]}
function map(profiles,people=[person()]){
  return crosswalk({profiles},new Map(people.map(a=>[a.id,a]))).links
}
test('unique public repository match uses actual GigaLean handle',()=>{
  assert.deepEqual(map([p]),{3:p.handle})
  assert.equal(gigaURL(p.handle),'https://gigalean.org/@different-handle')
  assert.equal(gigaURL('../admin'),null)
  assert.equal(gigaURL('x?redirect=evil'),null)
})
test('shared accounts, mismatches, lookalikes and recycled names stay unlinked',()=>{
  assert.deepEqual(map([p,{...p,handle:'ada'}]),{})
  assert.deepEqual(map([p],[person(4)]),{})
  assert.deepEqual(map([p],[person(),person(4)]),{})
  assert.deepEqual(map([{...p,attributions:[]}]),{})
  assert.deepEqual(map([{...p,connected_accounts:[]}]),{})
  assert.deepEqual(map([{...p,connected_accounts:[{...p.connected_accounts[0],external_url:'https://github.com.bad/Ada'}]}]),{})
})
test('repository totals and paper IDs are distinct and independent of role multiplicity',()=>{
  const stats=footprint({...p,attributions:[...p.attributions,...p.attributions,{paper_id:'b'}]})
  assert.deepEqual([stats.rows.length,stats.files,stats.decls,stats.papers.length],[1,12,47,2])
})
test('deduplicate receipts and split primary activity, forks, review and world sampling',()=>{
  const row={actor:'Ada',actorId:3,library:'x',id:'a/p#1',kind:'merge',status:'confirmed',mergedAt:'2026-02-01T00:00:00Z',url:'https://github.com/a/p/pull/1'}
  const d=compile({registry:{libraries:[{id:'x',repo:'a/p'},{id:'y',repo:'b/p',role:'fork'}]},
    receipts:{observedAt:'2026-02-03',coverage:[],records:[row,row,{...row,id:'b/p#1',library:'y',url:'https://github.com/b/p/pull/1'}]},
    world:{groups:[{repo:'a/p',rows:[[3,'Ada',32]]}],pulls:[{id:7,login:'Bob',approval:{by:'Cal',id:9,source:'https://github.com/a/p/pull/1#pullrequestreview-20'}}]},
    ledger:{version:1,profiles:{},events:[]},seed:{profiles:[p]}})
  assert.deepEqual(d.index[0],[3,'Ada',1,1,1,0,1,1,1,1,1,32,0,0,0])
  assert.equal(d.shards[9][9].reviews.length,1)
  assert.equal(d.shards[3][3].merges.length,2)
  assert.deepEqual(d.shards[3][3].bases.primary,{default:0,other:0,unknown:1})
  assert.equal(d.meta.accounts,3)
})

test('primary windows count inclusive UTC days, keep fork activity out and preserve the v1 prefix',()=>{
  const a={id:7,login:'Ada',main:5,fork:1,credit:375,world:[['a/p','x',10],['b/p','y',5]],contributions:[{}],
    merges:[['2026-12-30','ada/A',3,0],['2026-12-30','ADA/a',4,0],['2026-12-01','proj/B',1,0],
      ['2026-11-30','proj/B',2,0],['2026-10-02','Ada/C',3,0],['2026-12-02','x/D',1,1]]}
  assert.deepEqual(directoryRow(a,'2026-12-30T00:00:01Z'),[7,'Ada',5,1,2,375,3,4,3,5,2,15,1,0,0])
  assert.deepEqual(directoryRow(a,'2026-12-31T00:00:00Z').slice(8,10),[2,4])
})
test('rank before filtering, share tied places and omit unobserved accounts',()=>{
  const rank=standings([[0],[5],[1],[5],[7],[]],0)
  assert.equal(rank.size,4)
  assert.deepEqual([7,5,1,0,undefined].map(rank.place),[1,2,4,null,null])
})
test('pending coverage and repeated World and approval records remain distinguishable',()=>{
  const pull={id:7,login:'Bob',approval:{by:'Ada',id:3,source:'https://github.com/a/p/pull/1#pullrequestreview-20'}}
  const d=compile({registry:{libraries:[{id:'x',repo:'a/p'},{id:'z',repo:'c/p',role:'fork'}]},
    receipts:{observedAt:'2026-02-03',coverage:[{library:'x',status:'partial'}],records:[]},
    world:{groups:['a/p','A/P'].map(repo=>({repo,rows:[[3,'Ada',32]]})),pulls:[pull,pull]},
    ledger:{version:1,profiles:{},events:[]},seed:{profiles:[p]}})
  assert.deepEqual(d.meta.tracking,[['a/p','primary','partial'],['c/p','fork','pending']])
  assert.equal(d.index[0][4],1)
  assert.equal(d.index[0][11],32)
  assert.equal(d.shards[3][3].reviews.length,1)
  assert.equal(d.shards[3][3].place,null)
})

test('multi-author scope counts distinct eligible authors per repository and never promotes a fork',()=>{
  const make=(id,n,repo='ada/one')=>({library:repo,actorId:id,actor:id===3?'Ada':'Bob',
    id:repo+'#'+n,kind:'merge',status:'confirmed',mergedAt:'2026-01-02T04:00:00Z',baseRef:'main',
    url:'https://github.com/'+repo+'/pull/'+n})
  const libraries=['ada/one','ada/solo','bob/fork'].map((repo,i)=>({repo,id:repo,branch:'main',role:i===2?'fork':'primary'}))
  const records=[make(3,1),make(3,1),make(7,2),make(3,1,'ada/solo'),make(3,1,'bob/fork'),make(7,2,'bob/fork')]
  const d=compile({registry:{libraries},receipts:{observedAt:'2026-01-03',records,
    coverage:[{library:'ada/one',status:'partial',unresolvedBors:100,recordsCount:2}]},
    world:{groups:[]},ledger:{version:1,profiles:{},events:[]},seed:{profiles:[]}})
  assert.deepEqual(d.index[0].slice(13),[2,1])
  assert.deepEqual(d.index[1].slice(13),[1,1])
  assert.equal(d.index[0][10],0)
  assert.equal(d.index[1][10],1)
  assert.deepEqual(d.meta.histories[0],['ada/one',2,2,100])
})

test('catalog cards use validated search pins and exclude tracked forks and missing cards',()=>{
  const read=name=>JSON.parse(readFileSync(new URL('../docs/'+name+'.json',import.meta.url)))
  const snapshot=read('search/breadth'),registry=read('registry'),locks=read('locks/discovery')
  const {repos,revision,at}=projectCatalog(snapshot,registry,locks)
  assert.equal(revision,snapshot.source.revision)
  assert.equal(at,snapshot.source.checkedAt)
  const projects=read('search/projects').map(([repo])=>repo.toLowerCase())
  const expected=registry.libraries.filter(l=>l.role!=='fork'&&projects.includes(l.repo.toLowerCase()))
  assert.deepEqual(repos,expected.map(l=>l.repo))
  snapshot.libraries.find(l=>l.status!=='missing').source='https://github.com/example/fake'
  assert.throws(()=>projectCatalog(snapshot,registry,locks),/Bad source/)
})
test('outside primary PRs join existing cards without assigning profile credit',()=>{
  const date='2026-12-30',catalog={revision:'a'.repeat(40),repos:['Org/Math','Elsewhere/Math','Ada/Math']}
  const a={id:3,login:'Ada',main:4,fork:1,credit:0,world:[],contributions:[],
    merges:[[date,'org/Math',1,0],[date,'org/Math',2,0],[date,'ADA/Math',1,0],
      [date,'Elsewhere/Math',5,1],[date,'Other/Math',1,0]]}
  const original=structuredClone(a),rank=directoryRow(a,date)
  assert.equal(externalProjects(a,undefined),null)
  const {rows,total,matched}=externalProjects(a,catalog)
  assert.equal(total,rank[10])
  assert.equal(matched,2)
  assert.deepEqual(rows,[{repo:'org/Math',count:2,listed:null,
    card:'https://github.com/ricfulop/mit-cba-gigalean/blob/'+catalog.revision+'/directory/by-repo/Org__Math.md'},
    {repo:'Other/Math',count:1,listed:null,card:null}])
  assert.deepEqual(a,original)
  const linked={...a,giga:{rows:[['OTHER/math',1,1,'author']]}}
  assert.deepEqual(externalProjects(linked,catalog).rows.map(r=>r.listed),[false,true])
  assert.deepEqual(directoryRow(linked,date),rank)
})
