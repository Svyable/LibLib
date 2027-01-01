// SPDX-License-Identifier: 0BSD
// Project the canonical, already-qualified profile events; never award a new score.
const slug=/^[\w.-]+\/[\w.-]+$/;
const key=s=>s.toLowerCase();
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const fail=m=>{throw Error(m)};
const validDate=s=>typeof s==='string'&&Number.isFinite(Date.parse(s));
export function galaxy(directory,account,registry){
  if(directory.version!==3||!validDate(directory.at)||!Array.isArray(directory.tracking)||
    !Array.isArray(directory.histories)||!Array.isArray(directory.breakdown?.projects)||
    !Array.isArray(directory.index)||!integer(account.id)||!account.id||!Array.isArray(account.merges))fail('Incomplete canonical profile snapshot');
  const profile=directory.index.find(r=>r[0]===account.id);
  if(!profile||profile[2]!==account.main||profile[3]!==account.fork)fail('Profile and directory snapshots disagree');
  const rows=new Map();
  function row(repo){
    if(typeof repo!=='string'||!slug.test(repo))fail('Invalid repository');
    const k=key(repo);
    if(!rows.has(k))rows.set(k,{repo,primary:0,fork:0,events:[],reuse:[],role:null,status:'untracked',rank:null});
    return rows.get(k);
  }
  for(const [repo,role,status] of directory.tracking){
    const r=row(repo);
    if(r.role||!['primary','fork'].includes(role))fail('Duplicate or invalid tracking');
    Object.assign(r,{repo,role,status});
  }
  for(const [repo,receipts,authors,unresolved] of directory.histories){
    const r=row(repo);
    if(r.history||!r.role||!(receipts===null||integer(receipts))||!integer(authors)||!integer(unresolved))fail('Invalid history denominator');
    r.history={receipts,authors,unresolved};
  }
  for(const l of registry.libraries){
    const r=rows.get(key(l.repo));
    if(r)r.name=l.name||r.repo;
  }
  const ids=new Set();
  for(const [day,repo,number,fork] of account.merges){
    const r=row(repo),id=key(repo)+'#'+number;
    if(ids.has(id)||!integer(number)||!number||!validDate(day)||Date.parse(day)>Date.parse(directory.at)||
      ![0,1].includes(fork)||r.role!==(fork?'fork':'primary'))fail('Invalid accepted merge event');
    ids.add(id);r[fork?'fork':'primary']++;r.events.push({day,number});
  }
  if([...rows.values()].reduce((s,r)=>s+r.primary,0)!==account.main||
    [...rows.values()].reduce((s,r)=>s+r.fork,0)!==account.fork)fail('Merge totals differ');
  for(const [repo,counts] of directory.breakdown.projects){
    const r=row(repo),people=new Map(counts);
    if(r.rankObserved||r.role!=='primary'||people.size!==counts.length||counts.some(([id,n])=>!integer(id)||!id||!integer(n)||!n))fail('Invalid primary cohort');
    const own=people.get(account.id)||0;
    if(own!==r.primary)fail('Primary count disagrees with cohort');
    r.rankObserved={place:own?1+counts.filter(([,n])=>n>own).length:null,size:counts.length};
  }
  for(const r of rows.values()){
    // Complete means the canonical ingestion considers this tracked history complete,
    // not that all possible external contributions have been counted.
    r.complete=r.status==='complete'&&integer(r.history?.receipts)&&r.history.unresolved===0;
    if(r.primary&&!r.rankObserved)fail('Missing primary breakdown');
    if(r.complete&&r.role==='primary'&&r.history.authors&&!r.rankObserved)fail('Missing complete cohort');
    if(r.complete&&r.role==='primary'&&r.rankObserved){
      if(r.history.authors!==r.rankObserved.size)fail('Cohort denominator disagrees');
      r.rank=r.rankObserved;
    }
  }
  for(const [repo,files,decls,role] of account.giga?.rows||[]){
    if(!integer(files)||!integer(decls))fail('Invalid GigaLean coverage');
    const r=row(repo);if(r.giga)fail('Repeated GigaLean repository');
    r.giga={files,decls,role};
  }
  for(const p of account.inventory?.projects||[]){
    if(!integer(p.files)||!p.files||!/^[0-9a-f]{40,64}$/.test(p.sha))fail('Invalid owned inventory pin');
    const r=row(p.repo);if(r.owned)fail('Repeated owned inventory');
    r.owned={files:p.files,sha:p.sha};
  }
  // Existing profile compiler validates pinned source reuse through reuseLane.
  // Distinct independently authored consumer PRs only; never infer causality.
  for(const relation of account.evidence?.reuse||[]){
    if(String(relation.provider?.id)!==String(account.id)||String(relation.consumer?.id)===String(account.id))continue;
    for(const c of relation.clients||[]){
      if(String(c.actor?.id)!==String(relation.consumer.id)||!slug.test(c.repository)||
        !integer(c.number)||!c.number||c.url!=='https://github.com/'+c.repository+'/pull/'+c.number||
        typeof c.merged!=='boolean'||(c.merged&&(c.state!=='closed'||!/^[0-9a-f]{40}$/.test(c.mergeCommit))))fail('Invalid reuse client');
      const r=row(c.repository),old=r.reuse.find(x=>x.number===c.number);
      if(old&&old.merged!==c.merged)fail('Conflicting reuse client');
      if(!old)r.reuse.push({number:c.number,merged:c.merged,url:c.url,at:relation.observedAt});
    }
  }
  const all=[...rows.values()];
  all.sort((a,b)=>b.primary-a.primary||b.fork-a.fork||Number(!!b.owned)-Number(!!a.owned)||
    Number(!!b.giga)-Number(!!a.giga)||a.repo.localeCompare(b.repo));
  return {at:directory.at,revision:directory.revision,gigaAt:directory.gigaAt,inventoryAt:account.inventory?.at,
    inventoryComplete:account.inventory?.complete,all,counts:{primary:account.main,fork:account.fork,
      primaryRepos:all.filter(r=>r.primary).length,
      outsidePrimary:all.filter(r=>key(r.repo.split('/')[0])!==key(account.login))
        .reduce((n,r)=>n+r.primary,0),owned:all.filter(r=>r.owned).length,
      giga:all.filter(r=>r.giga).length,tracked:all.filter(r=>r.role).length,complete:all.filter(r=>r.complete).length}};
}
export function mergeLabel(r,role){
  if(r.role!==role)return '—';
  const n=r[role];
  return r.complete?String(n):n?'≥'+n:'Unknown';
}
export function filterRows(rows,q='',mode='all'){
  const term=q.trim().toLowerCase();
  return rows.filter(r=>(!term||[r.repo,r.name].some(s=>s?.toLowerCase().includes(term)))&&
    (mode==='all'||mode==='merged'&&r.primary>0||mode==='forks'&&r.role==='fork'||
    mode==='targets'&&r.role==='primary'&&!r.primary||mode==='owned'&&r.owned||
    mode==='reuse'&&r.reuse.length));
}
