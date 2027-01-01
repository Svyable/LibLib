// SPDX-License-Identifier: 0BSD
import {compareQueue} from './giga-queue.mjs'
import {describe,test} from 'node:test'
import assert from 'node:assert/strict'
import {collectInventory,leanFiles} from './profile-inventory.mjs'

const at='2026-12-30T10:00:00.000Z',sha='f'.repeat(40)
const owner={id:129682319,login:'Svyable',type:'User'}
const repo=(name,extra={})=>({owner,name,full_name:'Svyable/'+name,default_branch:'main',
  archived:false,fork:false,private:false,visibility:'public',...extra})
const file=(path,mode='100644')=>({path,type:'blob',mode})
const tree=(...rows)=>({sha,truncated:false,tree:rows})
const json=(data,opts)=>Response.json(data,opts)
const collect=fetchImpl=>collectInventory({fetchImpl,at,token:'offline-secret'})

test('count only regular Lean paths outside build and dependency directories',()=>{
  assert.equal(leanFiles(tree(file('One.lean'),file('One.lean'),file('工程/Two.lean','100755'),
    file('symlink.lean','120000'),file('lakefile.lean'),file('abc/lakefile.lean'),file('a.lean.bak'),
    {type:'tree',path:'Source.lean'},{type:'commit',path:'Submodule.lean'},
    ...['.lake','lake-packages','vendor','third-party','deps','build','node_modules']
      .map(d=>file('nested/'+d+'/Foo.lean')))),2)
  for(const bad of [{...tree(),truncated:true},{...tree(),sha:'main'},tree(null),tree(file('Bad.lean','bad'))])
    assert.throws(()=>leanFiles(bad))
})

test('pin public human owner and default branch, never request private or unrelated trees',async()=>{
  const calls=[]
  const list=[repo('500'),repo('500'),repo('Demo',{default_branch:'release/v2'}),repo('Docs'),
    repo('WrongID',{owner:{...owner,id:999}}),repo('Bot',{owner:{...owner,type:'Bot'}}),
    repo('Private',{private:true}),repo('Internal',{visibility:'internal'}),repo('Fork',{fork:true}),
    repo('Archived',{archived:true}),repo('Disabled',{disabled:true}),repo('..'),
    repo('Moved',{full_name:'other/Moved'}),repo('bad?query')]
  const d=await collect(async (url,options)=>{
    calls.push([url,options.headers.Authorization,options.redirect])
    if(url.includes('/users/'))return json(list)
    if(url.includes('/Docs/'))return json(tree(file('README.md')))
    return json(tree(file('First.lean')))
  })
  assert.deepEqual(calls.map(c=>c[0]),[
    'https://api.github.com/users/Svyable/repos?type=owner&sort=full_name&direction=asc&per_page=100&page=1',
    ...['500/git/trees/main','Demo/git/trees/release%2Fv2','Docs/git/trees/main']
      .map(path=>'https://api.github.com/repos/Svyable/'+path+'?recursive=1')])
  assert.ok(calls.every(([,auth,redirect])=>auth==='Bearer offline-secret'&&redirect==='error'))
  assert.deepEqual(d,{at,owner:owner.id,login:'Svyable',projects:['500','Demo'].map(name=>({repo:'Svyable/'+name,sha,files:1})),
    errors:[],eligible:3,scanned:3,omitted:0,requests:4,complete:true})
})

test('partial trees, invalid responses and network failures never become measured zeros',async()=>{
  const d=await collect(async url=>{
    if(url.includes('/users/'))return json(['Good','Truncated','Bad','Network','Malformed'].map(n=>repo(n)))
    if(url.includes('/Truncated/'))return json({...tree(file('Partial.lean')),truncated:true})
    if(url.includes('/Network/'))throw Error('offline-secret')
    if(url.includes('/Bad/'))return new Response('',{status:503})
    if(url.includes('/Malformed/'))return json({tree:[]})
    return json(tree(file('OK.lean')))
  })
  assert.equal(d.scanned,1)
  assert.equal(d.omitted,4)
  assert.equal(d.errors.length,4)
  assert.equal(d.complete,false)
  assert.deepEqual(d.projects,[{repo:'Svyable/Good',files:1,sha}])
  assert.ok(!JSON.stringify(d).includes('offline-secret'))
  const failed=await collect(async()=>{throw Error('offline-secret')})
  assert.equal(failed.complete,false)
  assert.deepEqual(failed.projects,[])
  assert.equal(failed.errors.length,1)
})

test('page public repositories, bound requests, prioritize known and Lean projects',async()=>{
  const entries=[...Array.from({length:193},(_,i)=>repo('Doc'+i)),
    ...['500','AgriLib','EnergyLib','FraudLib','WaveLib','LibLib'].map(n=>repo(n)),repo('Zoo',{language:'Lean'})]
  let requests=0,busy=0,high=0
  const d=await collect(async url=>{
    requests++
    if(url.includes('/users/')){
      const start=(Number(new URL(url).searchParams.get('page'))-1)*100
      return json(entries.slice(start,start+100))
    }
    high=Math.max(high,++busy)
    await Promise.resolve()
    busy--
    return json(tree(file('A.lean')))
  })
  assert.equal(requests,180)
  assert.ok(high<=3)
  assert.equal(d.requests,requests)
  assert.equal(d.eligible,200)
  assert.equal(d.scanned,177)
  assert.equal(d.omitted,23)
  assert.equal(d.complete,false)
  for(const r of entries.slice(193))assert.ok(d.projects.some(p=>p.repo===r.full_name))
})

test('retain an earlier page on listing failure and stop on a rate limit',async()=>{
  const entries=Array.from({length:100},(_,i)=>repo('Repo'+i))
  const d=await collect(async url=>url.endsWith('&page=1')?json(entries):
    url.endsWith('&page=2')?new Response('',{status:503}):json(tree(file('Proof.lean'))))
  assert.equal(d.projects.length,100)
  assert.equal(d.complete,false)
  assert.match(d.errors[0],/page 2/)
  const limited=await collect(async url=>url.includes('/users/')?json(entries.slice(0,90)):new Response('',{status:429}))
  assert.ok(limited.requests<=4)
  assert.equal(limited.complete,false)
  assert.equal(limited.omitted,90)
  assert.ok(limited.errors.some(e=>e.includes('limit')))
})

test('recognize explicit empty repositories and 64-digit revisions, hold unknown conflicts',async()=>{
  const d=await collect(async url=>{
    if(url.includes('/users/'))return json([repo('Empty'),repo('Long'),repo('Unknown')])
    if(url.includes('/Empty/'))return json({message:'Git Repository is empty.'},{status:409})
    if(url.includes('/Unknown/'))return json({message:'Conflict'},{status:409})
    return json({...tree(file('Proof.lean')),sha:'a'.repeat(64)})
  })
  assert.equal(d.scanned,2)
  assert.equal(d.omitted,1)
  assert.equal(d.projects[0].files,1)
  assert.equal(d.projects[0].sha.length,64)
})

describe('GigaLean submission window against profile inventory',()=>{
  const pin = 'a'.repeat(40)
  const older = 'b'.repeat(40)
  const long = pin + 'c'.repeat(24)
  const scan = {projects:[{repo:'Lab/one',sha:pin},{repo:'Lab/two',sha:long}]}
  const row = (id = 1, hash = pin, name = 'Lab/one') => ({
    kind:'repository', full_name:name, host:'github.com', repo_url:'https://github.com/' + name,
    commit_sha:hash, status:'pending_review', submission_id:'sub-' + String(id).padStart(12,'0')
  })
  const run = (...submissions) => compareQueue(scan,{submissions},'lab')

  test('one project can have multiple revisions and distinct receipts', () => {
    const r = run(row(1),row(1),row(2,pin,'lab/ONE'),row(3,older))
    assert.deepEqual([r.projects,r.revisions,r.receipts,r.sampleSize],[1,2,3,4])
    assert.deepEqual(r.rows.map(r=>r.match),['same-pin','other-pin'])
    assert.equal(r.rows[0].receipts.length,2)
    assert.deepEqual(r,run(row(3,older),row(2,pin,'lab/ONE'),row(1),row(1)))
  })

  test('full 64-digit Git IDs are accepted without prefix comparison', () => {
    const r = run(row(1,long,'Lab/two'),row(2,pin,'Lab/two'))
    assert.equal(r.rows.find(r=>r.commit === long).match,'same-pin')
    assert.equal(r.rows.find(r=>r.commit === pin).match,'other-pin')
  })

  test('a fork outside the scan is visible without inferring absence from the index', () => {
    const r = run(row(1,pin,'Lab/three'),row(2,pin,'Else/one'),{...row(3),kind:'proof_snippet'})
    assert.equal(r.rows.length,1)
    assert.equal(r.rows[0].match,'outside-scan')
    assert.equal(r.rows[0].scanCommit,null)
    assert.equal(r.rows[0].receipts[0].status,'pending_review')
    assert.equal('credit' in r.rows[0],false)
  })

  test('mismatched links, invalid hosts, short pins, malformed IDs and status are excluded', () => {
    const r = run({...row(),repo_url:'https://github.com/Else/one'},
      {...row(),host:'else.invalid'},row(3,'abc'),{...row(),submission_id:'bad'},
      {...row(),status:'?unknown'})
    assert.equal(r.receipts,0)
    assert.equal(r.invalid,5)
  })

  test('conflicting receipt or scan identity fails closed', () => {
    assert.throws(()=>run(row(),row(1,older)),/Conflicting/)
    assert.throws(()=>run(row(),{...row(),status:'t0_rejected'}),/Conflicting/)
    assert.throws(()=>compareQueue({projects:[...scan.projects,{repo:'LAB/ONE',sha:older}]},
      {submissions:[]},'lab'),/Ambiguous/)
    assert.throws(()=>compareQueue(null,{},'lab'))
  })
})
