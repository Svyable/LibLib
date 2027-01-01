// SPDX-License-Identifier: 0BSD
// Each source is its own namespace. Folding only affects search.
import {fold} from '../search/order.mjs'
import {validateCatalog} from '../registrations/catalog.mjs'
import {summarize,exactRecordURL} from '../registrations/model.mjs'

export const sources = new Map([
  ['lean',{name:'Mathlib',repo:'leanprover-community/mathlib4',roots:['Mathlib']}],
  ['mel',{name:'MathEconLib',repo:'matheconlib/matheconlib',roots:['MathEconLib']}],
  ['physlib',{name:'Physlib',repo:'leanprover-community/physlib',roots:['Physlib','PhyslibAlpha','QuantumInfo']}],
  ['formalchem',{name:'FormalChem',repo:'FormalChem/FormalChem',roots:['FormalChem']}],
  ['afp',{name:'Isabelle AFP'}],
  ['mizar',{name:'Mizar'}],
  ['palomar',{name:'Palomar'}]
])
const check=ok=>{if(!ok)throw Error('Byline source or record mismatch')}
const positive=n=>Number.isSafeInteger(n)&&n>0
const validName=n=>typeof n==='string'&&n.trim().length>0&&!/[@\x00-\x1f\x7f]/.test(n)
const compare=new Intl.Collator('en',{numeric:true,sensitivity:'base'}).compare
const nameCredit=name=>({key:name,name,role:'Author'})

function assemble(code,metadata,works){
  check(positive(metadata.total)&&works.length<=metadata.total)
  const profiles=new Map(),byWork=new Map()
  for(const w of works){
    check(w.id&&!byWork.has(w.id)&&w.credits.length&&typeof w.title==='string'&&w.title)
    byWork.set(w.id,w)
    const keys=new Set()
    w.search=fold([w.id,w.title,w.detail,...(w.tags??[])].join(' '))
    for(const c of w.credits){
      check(validName(c.name)&&c.key&&!keys.has(c.key))
      keys.add(c.key)
      if(!profiles.has(c.key))profiles.set(c.key,{
        key:c.key,name:c.name,search:fold(c.name+' '+c.key),items:[]
      })
      const p=profiles.get(c.key)
      check(c.name===p.name)
      p.items.push({work:w,role:c.role})
    }
  }
  return {code,...sources.get(code),...metadata,works,byWork,profiles}
}

export function headers(code,data,catalog){
  const {repo,roots}=sources.get(code)
  const pin=catalog.modules.filter(m=>m.repo===repo)
  const {revision,source,at,scanned,rows}=data
  check(pin.length===1&&pin[0].head===revision&&/^[a-f0-9]{40}$/.test(revision)&&source==='https://github.com/'+repo)
  check(Number.isFinite(Date.parse(at))&&positive(scanned))
  return assemble(code,{revision,total:scanned,unit:'files',date:at,
    note:'Names printed in file headers. Files can list groups or tools and can omit other contributors.',
    url:source+'/tree/'+revision,method:'lean-credits.md'},rows.map(([id,line,names])=>{
    const parts=id.split('/')
    check(roots.includes(parts[0])&&id.endsWith('.lean')&&positive(line)&&
      parts.every(p=>p&&p!=='.'&&p!=='..'&&!/[\\\x00-\x1f]/.test(p)))
    const title=id.slice(0,-5).replaceAll('/','.')
    return {id,title,detail:'Header · line '+line,credits:names.map(nameCredit),
      links:[['Author header',source+'/blob/'+revision+'/'+parts.map(encodeURIComponent).join('/')+'#L'+line]]}
  }))
}

export function archive(code,data,inventory){
  const {source,revision,rows}=data
  check(source===inventory.source&&revision===inventory.revision)
  const titles=new Map(inventory.rows.map(r=>[r[0],r]))
  check(titles.size===inventory.rows.length)
  if(code==='afp'){
    check(source==='https://github.com/isabelle-prover/mirror-afp-2026'&&/^[a-f0-9]{40}$/.test(revision)&&rows.length===titles.size)
    const credit=(key,role)=>{
      check(/^[a-z][a-z0-9]*$/.test(key)&&Object.hasOwn(data.names,key))
      return {key,name:data.names[key],role}
    }
    const index=assemble(code,{revision,total:titles.size,unit:'entries',date:inventory.at,method:'afp-credits.md',
      note:'AFP author IDs keep authors and additional contributors separate. Dates refer to entry submission.',
      url:source+'/blob/'+revision+'/metadata/authors.toml'},rows.map(([id,authors,contributors])=>{
      check(/^[a-zA-Z0-9_+-]+$/.test(id)&&titles.has(id)&&authors.length)
      const [,title,date,tags]=titles.get(id)
      return {id,title,tags,detail:id+' · Submitted '+date,
        credits:[...authors.map(k=>credit(k,'Author')),...contributors.map(k=>credit(k,'Contributor'))],
        links:[['Entry metadata',source+'/blob/'+revision+'/metadata/entries/'+id+'.toml'],
          ['AFP entry','https://isa-afp.org/entries/'+id+'.html']]}
    }))
    check(index.profiles.size===Object.keys(data.names).length)
    return index
  }
  check(code==='mizar'&&/^[0-9._]+$/.test(revision)&&source==='https://mizar.uwb.edu.pl/version/'+revision+'/'&&
    data.bibliography==='https://mizar.uwb.edu.pl/fm/fm.bib'&&data.bibliography===inventory.bibliography&&
    /^[0-9a-f]{64}$/.test(data.sha256)&&data.sha256===inventory.sha256['fm.bib'])
  check(rows.length===inventory.rows.filter(([,title])=>title).length)
  return assemble(code,{revision,total:titles.size,unit:'file pairs',method:'mizar-credits.md',
    digest:data.sha256,url:data.bibliography,
    note:'Publication bylines from Formalized Mathematics. The bibliography can change independently of the Mizar release.'},
  rows.map(([id,names])=>{
    check(/^[a-z0-9_]+$/.test(id)&&titles.get(id)?.[1])
    return {id,title:titles.get(id)[1],detail:id.toUpperCase()+'.ABS',credits:names.map(nameCredit),
      links:[['Mizar article',source+'html/'+id+'.html'],['Bibliography',data.bibliography]]}
  }))
}

export function registrations(catalog,sample=false){
  if(sample){
    check(catalog.revision===4680&&catalog.release==='2c6f2044352446f36a536f6e76d9d359c28e316905a039c869a38c50232e46a2'&&
      catalog.entries.length===34&&summarize(catalog.entries).ids.size===34)
  }else validateCatalog(catalog)
  const works=[]
  for(const r of catalog.entries){
    // Withhold contact-bearing labels. Keep a visible indication of omitted names.
    const names=[...new Set(r.authors.filter(validName))]
    if(!names.length)continue
    const repo=r.source?.repository
    const links=[['Registration','https://palomar-registry.org/entry?id='+r.id+'&version='+r.version],
      ['Record JSON',exactRecordURL(r)]]
    if(repo)links.push(['Source','https://github.com/'+repo+'/tree/'+r.source.commit])
    works.push({id:r.id,title:r.title||r.id,detail:[r.id+' v'+r.version,repo,
      r.abbreviated?'Abbreviated record':'',names.length!==r.authors.length?'Some labels omitted':''].filter(Boolean).join(' · '),
      credits:names.map(nameCredit),links,tags:r.theoremNames||[]})
  }
  return assemble('palomar',{revision:String(catalog.revision),digest:catalog.release,
    total:sample?4677:catalog.reportedTotals.results,unit:'registrations',date:catalog.fetchedAt,
    status:sample?'Historical sample':catalog.status==='stale'?'Stale catalog':'Catalog',
    note:'Registry-listed authors. Versions of one result count once. Labels containing contact details are withheld.',
    url:'https://palomar-registry.org/',file:sample?'../registrations/registrations.json':'../registrations/catalog.json'},works)
}

export async function readSource(code,load){
  if(code==='palomar'){
    try{return registrations(await load('../registrations/catalog.json'))}
    catch{return registrations(await load('../registrations/registrations.json'),true)}
  }
  check(sources.has(code))
  const lean=sources.get(code).repo
  const [credits,catalog]=await Promise.all([load(code+'-credits.json'),
    load(lean?'../search/catalog.json':'../libraries/'+code+'.json')])
  return lean?headers(code,credits,catalog):archive(code,credits,catalog)
}

export function find(indexes,{q='',view='names',source='',role=''}={}){
  const query=fold(q),terms=query.split(' ').filter(Boolean),results=[]
  if(q.trim()&&!query)return results
  for(const index of indexes){
    if(source&&index.code!==source)continue
    const seen=new Set()
    for(const p of index.profiles.values()){
      const rest=terms.filter(t=>!p.search.includes(t))
      const matches=p.items.filter(({work,role:r})=>(!role||r===role)&&rest.every(t=>work.search.includes(t)))
      if(!matches.length)continue
      if(view==='works'){
        for(const {work} of matches){
          if(seen.has(work.id))continue
          seen.add(work.id)
          results.push({index,work,label:work.title,score:query&&[fold(work.id),fold(work.title)].includes(query)?0:1})
        }
      }else{
        const score=!query?0:rest.length?3:fold(p.name)===query||fold(p.key)===query?0:p.search.startsWith(query)?1:2
        results.push({index,profile:p,matches,label:p.name,score})
      }
    }
  }
  return results.sort((a,b)=>a.score-b.score||compare(a.label,b.label)||compare(a.index.code,b.index.code))
}

export function related(profile){
  const co=new Map()
  for(const {work} of profile.items)for(const {key,name} of work.credits){
    if(key===profile.key)continue
    if(!co.has(key))co.set(key,{key,name,count:0})
    co.get(key).count++
  }
  return [...co.values()].sort((a,b)=>b.count-a.count||compare(a.name,b.name))
}

export function filterWorks(profile,{q='',role='',withKey=''}={}){
  const terms=fold(q).split(' ').filter(Boolean)
  if(q.trim()&&!terms.length)return []
  return profile.items.filter(({work,role:r})=>(!role||role===r)&&
    (!withKey||work.credits.some(c=>c.key===withKey&&c.key!==profile.key))&&
    terms.every(t=>work.search.includes(t)||work.credits.some(c=>fold(c.name).includes(t))))
}

export function exportProfile(index,p){
  const {code,name,revision,digest,date,status,url,total,unit,note}=index
  return {schema:1,source:{code,name,revision,digest,date,status,url,total,unit,note},
    byline:{key:p.key,name:p.name},identity:'Source-specific label. No account association or rank.',
    records:p.items.map(({role,work:{id,title,detail,credits,links}})=>({id,title,detail,role,credits,links}))}
}
