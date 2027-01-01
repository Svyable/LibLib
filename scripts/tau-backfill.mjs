// SPDX-License-Identifier: 0BSD
// Ask only for already observed closed PR numbers with a matching queue commit.
// GitHub separates native merges from queue landings that closed without a native merge.
export const tauRepo='TauCetiProject/TauCeti'
const batchSize=80
const valid=n=>Number.isSafeInteger(n)&&n>0
const week=7*86400000

export function queryFor(ids){
  if(!ids.length||ids.length>batchSize||!ids.every(valid)||new Set(ids).size!==ids.length)
    throw Error('Invalid queue batch')
  return 'query LibLibQueue { rateLimit { remaining } '+
    'repository(owner:"TauCetiProject",name:"TauCeti"){ nameWithOwner '+
    ids.map(n=>'p'+n+':pullRequest(number:'+n+'){ ...Receipt }').join(' ')+' }} '+
    'fragment Receipt on PullRequest { number title state mergedAt closedAt baseRefName headRefOid '+
    'author { __typename login ... on User { databaseId } } }'
}

export function parseBatch(data,ids){
  const repo=data?.data?.repository
  if(data?.errors?.length||repo?.nameWithOwner!==tauRepo)throw Error('Incomplete GitHub queue response')
  const rows=[]
  for(const number of ids){
    const pr=repo['p'+number]
    if(!pr||pr.number!==number)throw Error('Missing or mismatched pull request')
    if(pr.state!=='CLOSED'||pr.mergedAt!==null||pr.author?.__typename!=='User'||
       !valid(pr.author.databaseId)||!/^[-a-z0-9]{1,39}$/i.test(pr.author.login||''))continue
    rows.push({number,state:'closed',merged_at:null,base:{ref:pr.baseRefName,repo:{full_name:tauRepo}},
      head:{sha:pr.headRefOid},title:pr.title,closed_at:pr.closedAt,
      user:{login:pr.author.login,id:pr.author.databaseId}})
  }
  return rows
}

export async function fetchQueue(ids,token,request=fetch){
  const res=await request('https://api.github.com/graphql',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(20000),
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify({query:queryFor(ids)})
  })
  if(!res.ok)throw Error('HTTP '+res.status)
  const data=await res.json()
  const rows=parseBatch(data,ids)
  return {rows,remaining:data.data.rateLimit?.remaining}
}

// The historical scan has its own cursor. Never advance it on a failed request.
// The usual 48-hour REST pass runs independently and continues to pick up new activity.
export async function backfill({previous,history,unresolved,observedAt,readBatch,accept,
                               deadline=Date.now()+360000,maxBatches=480}){
  const old=previous?.queueScan
  const now=Date.parse(observedAt)
  const recent=Number.isFinite(Date.parse(old?.finishedAt))&&now>=Date.parse(old.finishedAt)&&now-Date.parse(old.finishedAt)<week
  const before=valid(old?.before)&&!old.finishedAt?old.before:Infinity
  const pending=[...unresolved].filter(n=>valid(n)&&history.candidates.has(n)).sort((a,b)=>b-a)
  const ids=pending.filter(n=>n<before&&(!recent||n>(old.highest||0)))
  const progress={highest:Math.max(old?.highest||0,ids[0]||0),before:before===Infinity?null:before,
    matched:0,checked:0,batches:0,candidates:pending.length,finishedAt:null}
  // Keep the original weekly retry date when checking only the newest candidates.
  if(recent&&!ids.length)return {...progress,finishedAt:old.finishedAt}
  let offset=0
  while(offset<ids.length&&progress.batches<maxBatches&&Date.now()<deadline){
    const batch=ids.slice(offset,offset+batchSize)
    try{
      const {rows,remaining}=await readBatch(batch)
      if(!Array.isArray(rows)||rows.some(x=>!batch.includes(x.number)))throw Error('Invalid batch')
      for(const pr of rows)if(unresolved.has(pr.number)&&accept(pr))progress.matched++
      progress.before=batch.at(-1)
      progress.batches++
      progress.checked+=batch.length
      offset+=batch.length
      if(remaining!=null&&remaining<55)break
    }catch(e){
      console.warn('Tau Ceti historical lookup deferred:',String(e.message).slice(0,100))
      progress.deferred=true
      break
    }
  }
  if(offset===ids.length){
    progress.finishedAt=recent?old.finishedAt:observedAt
    progress.before=null
  }
  return progress
}
