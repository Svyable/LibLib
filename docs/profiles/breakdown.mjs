// SPDX-License-Identifier: 0BSD
// Sparse counts for the same eligible GitHub IDs as the full primary standings.
export function breakdown(people){
  const projects=new Map(),canonical=new Map(),methods=new Map()
  const increment=(m,k)=>m.set(k,(m.get(k)||0)+1)
  for(const a of people){
    for(const [day,repo,number,fork,method] of a.merges){
      if(fork)continue
      if(!projects.has(repo))projects.set(repo,new Map())
      increment(projects.get(repo),a.id)
      if(method){
        increment(canonical,a.id)
        increment(methods,method)
      }
    }
  }
  return {projects:[...projects].map(([repo,counts])=>[repo,[...counts]]),
    canonical:[...canonical],methods:[...methods]}
}

// Hold the rule fixed across the entire cohort, recomputing ties and membership.
export function excluding(index,id,removed){
  const counts=new Map(removed)
  if(counts.size!==removed.length)throw Error('Repeated exclusion')
  let n=0,rank=1,score,larger=0,total=0
  const subject=index.find(r=>r[0]===id)
  if(!subject)throw Error('Unknown account')
  score=subject[2]-(counts.get(id)||0)
  for(const [uid,,amount] of index){
    if(!amount&&!counts.has(uid))continue
    const drop=counts.get(uid)??0
    if(!Number.isSafeInteger(drop)||drop<0||drop>amount)throw Error('Conflicting account count')
    counts.delete(uid)
    const value=amount-drop
    if(value>0)n++
    if(value>score)larger++
    total+=drop
  }
  if(counts.size)throw Error('Unknown exclusion')
  return {score,rank:score?rank+larger:null,n,total}
}

export function concentration(a,d,{node,box,line,link,fmt}){
  const part=d.breakdown
  if(!a.main||!part?.projects?.length)return null
  const totals=part.projects.map(([repo,rows])=>({repo,rows,
    count:rows.find(([id])=>id===a.id)?.[1]||0,total:rows.reduce((n,r)=>n+r[1],0)}))
  totals.sort((x,y)=>y.count-x.count||y.total-x.total||x.repo.localeCompare(y.repo))
  const first=totals[0]
  if(totals.reduce((n,r)=>n+r.count,0)!==a.main)throw Error('Coverage totals disagree')
  const section=node('details','','rank-check')
  section.id='sensitivity'
  const pct=(100*first.count/a.main).toFixed(1)
  section.append(node('summary','Rank sensitivity · '+pct+'% of primary PRs in '+first.repo))
  const picker=node('select')
  picker.setAttribute('aria-label','Repository to exclude for every account')
  for(const {repo,count} of totals){
    const option=node('option',repo+(count?' · '+fmt(count):''))
    option.value=repo
    picker.append(option)
  }
  const output=box('line')
  output.setAttribute('role','status')
  function draw(){
    const {repo,rows}=totals[picker.selectedIndex]
    const result=excluding(d.index,a.id,rows)
    const rank=result.rank?'#'+fmt(result.rank)+' of '+fmt(result.n):'No remaining primary merges'
    output.replaceChildren(node('strong',rank),node('span',fmt(result.score)+' remaining for '+a.login),
      link('Inspect history →','../census/?q='+encodeURIComponent(repo)+'#results'))
  }
  picker.onchange=draw
  draw()
  const native=excluding(d.index,a.id,part.canonical)
  const count=part.methods.map(([kind,n])=>(kind==='tauceti-queue'?'Tau Ceti':'Mathlib')+' '+fmt(n)).join(' · ')
  section.append(node('p','Exclude one repository for everyone. Each rank uses accounts with a positive remaining count. Ties share a place.'),
    picker,output,node('p','GitHub-native merges only, across all primary projects'),
    line(node('strong',native.rank?'#'+fmt(native.rank)+' of '+fmt(native.n):'No native primary merges'),
      node('span',fmt(native.score)+' native · '+fmt(a.main-native.score)+' matched via canonical history')),
    node('small','Canonical history across eligible accounts · '+(count||'no matches in this snapshot')))
  return section
}
