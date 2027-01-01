// SPDX-License-Identifier: 0BSD
// The first six columns retain the v1 compact directory contract.
export const measures = {
  primary: [2, 'Primary PRs', 'All confirmed merges in tracked primary repositories.'],
  defaults: [13, 'Default branch', 'Primary PRs targeting each registered default branch. Historical branch changes may be unknown.'],
  shared: [14, 'Multi-author projects', 'Primary PRs in repositories with at least two observed primary PR authors. This does not establish review.'],
  repos: [6, 'Primary repositories', 'Distinct primary repositories with a merged PR.'],
  month: [8, 'Primary PRs · 30 days', 'Primary merges in the last 30 UTC dates including the snapshot date.'],
  quarter: [9, 'Primary PRs · 90 days', 'Primary merges in the last 90 UTC dates including the snapshot date.'],
  days: [7, 'Active days', 'Distinct UTC dates with at least one primary merge.'],
  outside: [10, 'Outside namespace', 'Primary merges outside the current account name. Ownership and independence are unverified.'],
  fork: [3, 'Fork PRs', 'Merged PRs in tracked forks, including non-default branches.'],
  work: [12, 'Credited works', 'Distinct work records in the curated GitHub credit ledger.'],
  credit: [5, 'Credits', 'Allocated shares in the curated GitHub credit ledger.'],
  world: [4, 'World projects', 'Distinct projects in the bounded World contributor sample.'],
  commits: [11, 'Sampled commits', 'Sum of GitHub contributor counts in sampled projects. The same commit can occur in several projects.']
}
export const formal = {
  files:[2,'Formal files'], decls:[3,'Declarations'], projects:[4,'Repositories'], papers:[5,'Papers']
}
export function outsideNamespace(login,repo){
  return repo.split('/')[0].toLowerCase()!==login.toLowerCase()
}
// Account attribution and catalog membership are independent observations.
export function externalProjects(a,catalog){
  if(!catalog)return null
  const names=new Map(catalog.repos.map(repo=>[repo.toLowerCase(),repo]))
  const profile=a.giga&&new Set(a.giga.rows.map(([repo])=>repo.toLowerCase()))
  const projects=new Map()
  let total=0,matched=0
  for(const [,repo,,fork] of a.merges){
    if(fork||!outsideNamespace(a.login,repo))continue
    const key=repo.toLowerCase(),name=names.get(key)
    if(!projects.has(key))projects.set(key,{repo,count:0,listed:profile?.has(key)??null,
      card:name?'https://github.com/ricfulop/mit-cba-gigalean/blob/'+catalog.revision+'/directory/by-repo/'+name.replace('/','__')+'.md':null})
    projects.get(key).count++
    total++
    if(name)matched++
  }
  return {total,matched,rows:[...projects.values()].sort((x,y)=>y.count-x.count||x.repo.localeCompare(y.repo))}
}
export function directoryRow(a,at){
  const repos=new Set(),days=new Set()
  let month=0,quarter=0,outside=0
  const end=Date.parse(new Date(at).toISOString().slice(0,10))
  for(const [day,repo,,fork] of a.merges){
    if(fork)continue
    days.add(day)
    repos.add(repo.toLowerCase())
    const age=(end-Date.parse(day))/86400000
    if(age>=0&&age<30)month++
    if(age>=0&&age<90)quarter++
    if(outsideNamespace(a.login,repo))outside++
  }
  const commits=a.world.reduce((sum,r)=>sum+r[2],0)
  return [a.id,a.login,a.main,a.fork,a.world.length,a.credit,repos.size,days.size,month,quarter,outside,commits,a.contributions.length,a.bases?.primary.default||0,a.shared||0]
}
// Compute the full cohort before applying link or display filters.
export function standings(rows,col){
  const values=rows.map(r=>r[col]).filter(v=>v>0).sort((a,b)=>b-a)
  const places=new Map()
  values.forEach((v,i)=>{if(!places.has(v))places.set(v,i+1)})
  return {size:values.length,place:v=>places.get(v)??null}
}
