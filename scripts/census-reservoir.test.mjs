// SPDX-License-Identifier: 0BSD
import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {direct,project,revision,snapshot} from './census-reservoir.mjs'

const raw=readFileSync(new URL('../docs/census/reservoir.json',import.meta.url),'utf8')
const catalog=JSON.parse(raw)
const low=s=>s.toLowerCase()
const a='a'.repeat(40),b='b'.repeat(40),c='c'.repeat(40)
const dep=(url,rev=a)=>({type:'git',url,rev,transitive:false})
const metadata=(fullName,repo,id)=>({fullName,license:null,sources:[
  {type:'git',host:'github',id,fullName:repo,repoUrl:'https://github.com/'+repo}
]})
const version=(day,revision,...dependencies)=>({date:'2026-01-'+day+'T00:00:00Z',revision,dependencies})

test('all package and dependency rows are distinct, source-pinned and scoped',()=>{
  assert.equal(createHash('sha256').update(raw).digest('hex'),
    '9beed6cf13fb1ba5154b0403a168bdce512b2835d06c09f8ecaa762259fad710')
  const {rows,aliases,dependencies,counts}=catalog
  assert.equal(catalog.revision,revision)
  assert.deepEqual([rows.length,aliases.length,dependencies.length],[1030,600,281])
  assert.deepEqual(counts,{versionRows:6366,distinctPins:6222,directRecords:9762,unmapped:1})
  assert.equal(new Set([...rows,...dependencies].map(r=>low(r[0]))).size,1311)
  assert.equal(new Set(rows.map(r=>r[5])).size,rows.length)
  assert.equal(rows.filter(r=>low(r[0])!==low(r[1])).length,424)
  assert.equal(rows.reduce((n,r)=>n+r[3],0),counts.versionRows)
  assert.deepEqual(rows.filter(r=>!r[2]).map(r=>r[0]),['katzenpost/crypt_walker'])
  const packages=new Set(rows.map(r=>r[1]))
  assert.equal(packages.size,rows.length)
  assert(aliases.every(([alias,target])=>!packages.has(alias)&&packages.has(target)))
  for(const [,rev,citer,pin,n] of dependencies){
    assert(packages.has(citer))
    assert.match(rev,/^[a-f0-9]{40}$/)
    assert.match(pin,/^[a-f0-9]{40}$/)
    assert(Number.isSafeInteger(n)&&n>0)
  }
})

test('source URL, package name and aliases are distinct. Historical references count citing packages once',()=>{
  const d=dep('https://github.com/Gap/Repo.git')
  const f=new Map([
    ['pkg/a name/metadata.json',metadata('Pkg/A Name','Source/Correct','XYZ')],
    ['pkg/a name/versions.json',{data:[
      version('20',c,d,d,dep('https://github.com/source/correct')),
      version('12',a,dep('git@github.com:gap/repo.git',b)),
      version('24',b,{...d,transitive:true})
    ]}],
    ['pkg/another/metadata.json',metadata('Pkg/Another','Source/Other','ABC')],
    ['pkg/another/versions.json',{data:[version('01',b,d)]}],
    ['pkg/old',{alias:{from:'Pkg/Old',to:'Pkg/A Name'}}],
    ['pkg/empty/metadata.json',metadata('Pkg/Empty','Source/New','DEF')]
  ])
  const result=project(f)
  assert.deepEqual(result,project(new Map([...f].reverse())))
  assert.deepEqual(result.dependencies,[['Gap/Repo',a,'Pkg/A Name',c,2]])
  assert.deepEqual(result.rows[0],['Source/Correct','Pkg/A Name',b,3,null,'XYZ'])
  assert.deepEqual(result.rows[1],['Source/New','Pkg/Empty',null,0,null,'DEF'])
  assert.deepEqual(result.aliases,[['Pkg/Old','Pkg/A Name']])
})

test('reject uncertain links, guessed pins, conflicting package identities and unsupported metadata',()=>{
  const valid=dep('https://github.com/Alpha/Repo')
  assert.equal(direct(dep('git@github.com:Alpha/Repo.git')),'Alpha/Repo')
  for(const url of ['https://evil.example/Alpha/Repo','https://github.com/Alpha/..',
    'https://github.com/Alpha/Repo?x=1','https://github.com/Alpha/Repo/tree/main',
    'https://github.com@evil.example/Alpha/Repo','https://github.com/Alpha/%2e%2e']){
    assert.equal(direct(dep(url)),undefined)
  }
  for(const bad of [{rev:'main'},{type:'path'},{transitive:true},{transitive:null}]){
    assert.equal(direct({...valid,...bad}),undefined)
  }
  const f=new Map([['p/x/metadata.json',metadata('P/X','Q/Y','opaque')]])
  for(const bad of [metadata('P/Z','q/y','different'),metadata('P/Z','Q/Z','opaque'),
    metadata('P/Z','Q/..','new'),metadata('P/W','Q/Z','new'),
    {...metadata('P/Z','Q/Z','new'),sources:[]}]){
    f.set('p/z/metadata.json',bad)
    assert.throws(()=>project(f),/Unexpected Reservoir/)
  }
  f.delete('p/z/metadata.json')
  f.get('p/x/metadata.json').sources[0].repoUrl='https://example.org/Q/Y'
  assert.throws(()=>project(f),/Unexpected Reservoir/)
})

if(process.env.RESERVOIR_INDEX){
  test('independent source replay emits the exact pinned public bytes',()=>{
    assert.equal(JSON.stringify(snapshot(process.env.RESERVOIR_INDEX))+'\n',raw)
  })
}
