// SPDX-License-Identifier: 0BSD
export const roles = ['Observation','Replication','Tool','Proof','Correction','Review','Explanation','Data','Question','Reuse']
const requireThat = (ok,why) => { if (!ok) throw Error(why) }
export function canonical(s){
  const u=new URL(s.trim())
  requireThat(u.protocol==='https:'&&!u.username&&!u.password&&!u.port,'Use a public HTTPS source')
  const host=u.hostname.replace(/^(www|mobile)\./,'')
  const m=u.pathname.match(/^\/([a-zA-Z0-9_]{1,15})\/status\/([1-9]\d{0,19})\/?$/)
  if(['x.com','twitter.com'].includes(host)&&m)return 'https://x.com/'+m[1]+'/status/'+m[2]
  if(host==='github.com'&&/^\/[\w.-]+\/[\w.-]+\/(pull|issues)\/[1-9]\d*\/?$/.test(u.pathname))
    return 'https://github.com'+u.pathname.replace(/\/$/,'')+
      (u.pathname.includes('/pull/')&&/^#pullrequestreview-[1-9]\d*$/.test(u.hash)?u.hash:'')
  if(host==='arxiv.org'&&/^\/abs\/\d{4}\.\d{4,5}$/.test(u.pathname))return u.origin+u.pathname
  if(host==='doi.org'&&/^\/10\.\d{4,9}\/.+/.test(u.pathname))return u.origin+u.pathname
  throw Error('Provide an X status, GitHub PR or issue, DOI or arXiv URL')
}
export function key(s){
  const url=canonical(s)
  return url.replace(/^https:\/\/x.com\/[^/]+\//,'x/').replace('/issues/','/pull/').toLowerCase()
}
export function validate({version,profiles,events}){
  requireThat(version===1,'Unknown schema')
  const ids=new Map(), seen=new Set(), names=new Set()
  const slug=s=>/^[a-z][a-z0-9-]*$/.test(s)
  for(const [id,[platform,name]] of Object.entries(profiles)){
    const label=platform+':'+name.toLowerCase()
    requireThat(slug(id)&&name.trim()&&!names.has(label)&&
      ((platform==='GitHub'&&/^gh-[1-9]\d*$/.test(id))||
      (platform==='X'&&id==='x-'+name.toLowerCase().replaceAll('_','-'))||
      (platform==='Paper'&&id.startsWith('paper-'))),'Invalid or duplicate identity')
    names.add(label)
  }
  for(const e of events){
    const k=key(e.source)+'#'+e.role
    requireThat(slug(e.id)&&!ids.has(e.id)&&!seen.has(k)&&roles.includes(e.role)&&
      e.source===canonical(e.source)&&e.title.trim()&&e.field.trim()&&
      new URL(e.citation).protocol==='https:','Invalid or duplicate work')
    let sum=0
    for(const [id,n] of Object.entries(e.shares)){
      requireThat(Object.hasOwn(profiles,id)&&Number.isSafeInteger(n)&&n>0,'Invalid share')
      sum+=n
    }
    requireThat(sum===1000,'Unbalanced work')
    if(e.source.startsWith('https://x.com/')){
      requireThat(e.source!==e.citation&&Object.keys(e.shares).some(id=>
        profiles[id][0]==='X'&&profiles[id][1]===new URL(e.source).pathname.split('/')[1]),'Missing X attribution')
    }
    requireThat(Array.isArray(e.links)&&new Set(e.links).size===e.links.length&&
      e.links.every(i=>ids.has(i)),'Missing or cyclic parent')
    if(e.context!==undefined){
      requireThat(Array.isArray(e.context)&&e.context.every(c=>{
        const u=new URL(c.url)
        return c.label.trim()&&u.protocol==='https:'&&!u.username&&!u.password
      }),'Invalid context link')
    }
    if(e.source.includes('#pullrequestreview-')){
      const pr=ids.get(e.links[0])
      const author=Object.keys(e.shares)
      requireThat(e.role==='Review'&&pr&&e.links.length===1&&pr.source===e.source.split('#')[0]&&
        e.citation===pr.source&&author.length===1&&author[0].startsWith('gh-')&&
        !Object.hasOwn(pr.shares,author[0]),'Expected review of a linked PR by a distinct account')
    }
    requireThat(['pending','documented','reviewed','disputed','withdrawn'].includes(e.status),'Unknown state')
    if(e.status==='reviewed'){
      const r=e.review
      requireThat(r&&Object.hasOwn(profiles,r.by)&&!Object.hasOwn(e.shares,r.by)&&
        key(r.source).split('#')[0]!==key(e.source).split('#')[0]&&r.note.trim()&&r.independent===true,'Independent review required')
    }
    ids.set(e.id,e)
    seen.add(k)
  }
}
export function rank(data,{field,role,platform,reviewed}={}){
  validate(data)
  const rows=new Map()
  for(const e of data.events){
    if(!(e.status==='reviewed'||(!reviewed&&e.status==='documented'))||
       (field&&e.field!==field)||(role&&e.role!==role))continue
    for(const [id,n] of Object.entries(e.shares)){
      const [via,name]=data.profiles[id]
      if(platform&&platform!==via)continue
      const row=rows.get(id)||{id,via,name,total:0,works:[]}
      row.total+=n
      row.works.push(e.id)
      rows.set(id,row)
    }
  }
  const result=[...rows.values()].sort((a,b)=>b.total-a.total||a.id.localeCompare(b.id,'en'))
  let position=0
  result.forEach((r,i)=>{if(result[i-1]?.total!==r.total)position=i+1
    r.rank=position})
  return result
}

// Only accepted work is traversable. Compute shortest distances first, then
// present parents before children in the original validated ledger order.
export function ancestry(data,roots){
  validate(data)
  const accepted=data.events.filter(e=>e.status==='documented'||e.status==='reviewed')
  const index=new Map(accepted.map(e=>[e.id,e]))
  const distance=new Map(),queue=[]
  function visit(id,d){
    if(!index.has(id)||distance.has(id))return
    distance.set(id,d)
    queue.push(id)
  }
  for(const id of roots)visit(id,0)
  for(const id of queue)for(const parent of index.get(id).links)visit(parent,distance.get(id)+1)
  return accepted.filter(e=>distance.has(e.id)).map(e=>({...e,distance:distance.get(e.id)}))
}
