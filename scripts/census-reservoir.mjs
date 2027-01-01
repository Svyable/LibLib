// SPDX-License-Identifier: 0BSD
// Read the index's pinned Git objects. Never visit or run any listed project.
import {execFileSync} from 'node:child_process'
import {pathToFileURL} from 'node:url'

export const revision='4095422a5b3472b205b97807fe6e24d0f27ed292'
const hash=s=>typeof s==='string'&&/^[0-9a-f]{40}$/.test(s)
const safe=s=>typeof s==='string'&&/^[a-z0-9-]{1,39}\/(?!\.{1,2}$)[a-z0-9._-]+$/i.test(s)
const packageName=s=>typeof s==='string'&&/^[a-z0-9-]{1,39}\/(?!\.{1,2}$)[a-z0-9._ -]+$/i.test(s)&&s.trim()===s
const check=(ok,where)=>{if(!ok)throw Error('Unexpected Reservoir record at '+where)}
const order=([a],[b])=>a.toLowerCase()<b.toLowerCase()?-1:a.toLowerCase()>b.toLowerCase()?1:0

// Accept the two explicit GitHub URL forms used by this index. Require an exact
// pin and an explicit direct dependency. Unknown transitivity stays uncounted.
export function direct(dep){
  if(dep?.type!=='git'||dep.transitive!==false||!hash(dep.rev)||typeof dep.url!=='string')return
  const repo=/^(?:https:\/\/github\.com\/|git@github\.com:)(.+?)(?:\.git)?\/?$/i.exec(dep.url)?.[1]
  if(safe(repo))return repo
}

export function project(files){
  const rows=[],aliases=[],sources=new Set(),ids=new Set(),packages=new Set(),hints=new Map()
  let directRecords=0,unmapped=0,versionRows=0,distinctPins=0
  for(const [path,p] of files){
    const folder=path.slice(0,path.lastIndexOf('/'))
    if(path.endsWith('/versions.json')){
      check(files.has(folder+'/metadata.json'),path)
      continue
    }
    if(!path.endsWith('/metadata.json')){
      const from=p.alias?.from,to=p.alias?.to
      check(packageName(from)&&packageName(to)&&from.toLowerCase()===path&&
        files.has(to.toLowerCase()+'/metadata.json')&&!files.has(path+'/metadata.json'),path)
      aliases.push([from,to])
      continue
    }
    check(packageName(p.fullName)&&p.fullName.toLowerCase()===folder&&
      Array.isArray(p.sources)&&p.sources.length===1,path)
    const s=p.sources[0]
    check(s.type==='git'&&s.host==='github'&&safe(s.fullName)&&
      s.repoUrl==='https://github.com/'+s.fullName&&typeof s.id==='string'&&/^[\w-]+=*$/.test(s.id),path)
    const key=s.fullName.toLowerCase()
    // Never silently attach a package to another project after an ID collision.
    check(!ids.has(s.id)&&!sources.has(key)&&!packages.has(folder),path)
    ids.add(s.id)
    sources.add(key)
    packages.add(folder)
    const source=folder+'/versions.json'
    const versions=files.has(source)?files.get(source).data:[]
    check(Array.isArray(versions),source)
    let latest=null
    const pins=new Set()
    for(const v of versions){
      check(hash(v.revision)&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(v.date)&&
        Number.isFinite(Date.parse(v.date))&&Array.isArray(v.dependencies??[]),source)
      pins.add(v.revision)
      const stamp=v.date+v.revision
      if(!latest||stamp>latest.stamp)latest={stamp,pin:v.revision}
      for(const dep of v.dependencies??[]){
        if(dep.type!=='git'||dep.transitive!==false)continue
        directRecords++
        const repo=direct(dep)
        if(!repo){unmapped++;continue}
        const k=repo.toLowerCase()
        const ref=hints.get(k)??{citers:new Set(),stamp:''}
        ref.citers.add(folder)
        const sortKey=[v.date,p.fullName,v.revision,dep.rev,repo].join('\n')
        if(sortKey>ref.stamp){
          ref.stamp=sortKey
          ref.row=[repo,dep.rev,p.fullName,v.revision]
        }
        hints.set(k,ref)
      }
    }
    versionRows+=versions.length
    distinctPins+=pins.size
    check(p.license===null||typeof p.license==='string'&&/^[a-z0-9.-]+$/i.test(p.license),path)
    rows.push([s.fullName,p.fullName,latest?.pin??null,versions.length,p.license,s.id])
  }
  const dependencies=[]
  for(const [k,ref] of hints)if(!sources.has(k))dependencies.push([...ref.row,ref.citers.size])
  const counts={versionRows,distinctPins,directRecords,unmapped}
  return {counts,rows:rows.sort(order),dependencies:dependencies.sort(order),aliases:aliases.sort(order)}
}

export function snapshot(dir){
  const git=(args,input)=>execFileSync('git',['--no-replace-objects','-C',dir,...args],
    {input,maxBuffer:64*1024*1024,env:{...process.env,GIT_NO_LAZY_FETCH:'1'}})
  const at=git(['show','--no-patch','--format=%cI',revision]).toString().trim()
  const entries=git(['ls-tree','-rz',revision]).toString().split('\0').filter(Boolean)
    .map(line=>{
      const [meta,path]=line.split('\t')
      const [mode,type,sha]=meta.split(' ')
      check(mode==='100644'&&type==='blob'&&hash(sha)&&path,meta)
      return {path,sha}
    }).filter(e=>!e.path.endsWith('/builds.json'))
  const data=git(['cat-file','--batch'],entries.map(e=>e.sha+'\n').join(''))
  let start=0
  const files=new Map()
  for(const {path,sha} of entries){
    const pos=data.indexOf(10,start)
    const [oid,type,length]=data.toString('utf8',start,pos).split(' ')
    const end=pos+1+Number(length)
    check(oid===sha&&type==='blob'&&data[end]===10&&!files.has(path),path)
    files.set(path,JSON.parse(data.toString('utf8',pos+1,end)))
    start=end+1
  }
  check(start===data.length,revision)
  return {schema:1,source:'leanprover/reservoir-index',revision,at,...project(files)}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  if(process.argv.length!==3)throw Error('Usage: node scripts/census-reservoir.mjs /path/to/reservoir-index')
  console.log(JSON.stringify(snapshot(process.argv[2])))
}
