// SPDX-License-Identifier: 0BSD
// Keep the original slug for receipt links. Never guess from a bare repository name.
export function primaryProjects({tracking=[],breakdown,histories=[],index}){
  const primary=new Map(),seen=new Set()
  const totals=new Map(index.map(([id,,n])=>[id,n]))
  const observed=new Map(histories.map(([repo,,authors])=>[repo,authors]))
  for(const [repo,track,status] of tracking){
    const key=repo.toLowerCase()
    if(seen.has(key))primary.delete(key)
    else if(track==='primary')primary.set(key,{repo,status:status||'unknown',counts:null})
    seen.add(key)
  }
  if(!Array.isArray(breakdown?.projects))return primary
  const matched=new Set()
  for(const [repo,rows] of breakdown.projects){
    const project=primary.get(repo.toLowerCase())
    if(!project)continue
    if(matched.has(project)||repo!==project.repo){
      project.counts=null
    }else if(Array.isArray(rows)){
      const counts=new Map(rows)
      const valid=rows.every(([id,n])=>Number.isSafeInteger(n)&&n>0&&n<=totals.get(id))
      if(valid&&counts.size===rows.length&&(!observed.has(repo)||observed.get(repo)===counts.size))
        project.counts=counts
    }
    matched.add(project)
  }
  // The generator omits projects without eligible authors from its sparse breakdown.
  for(const project of primary.values())
    if(!matched.has(project)&&observed.get(project.repo)===0)project.counts=new Map()
  return primary
}
