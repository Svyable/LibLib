// SPDX-License-Identifier: 0BSD
// Validate the bounded profile snapshot offline or recheck one named event.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'

const positive=n=>Number.isSafeInteger(n)&&n>0
const login=/^[a-zA-Z0-9-]{1,39}$/
const states=new Set(['COMMENTED','APPROVED','CHANGES_REQUESTED','DISMISSED'])
export const readSample=()=>JSON.parse(readFileSync(new URL('../docs/profiles/reviews.json',import.meta.url),'utf8'))

export function validateSample(sample){
  assert.equal(sample.version,1)
  assert.deepEqual(sample.reviewer,{id:129682319,login:'Svyable'})
  const {reviewer,observedAt,pulls,omitted,inspected,discovered}=sample
  assert(Number.isFinite(Date.parse(observedAt)))
  assert.equal(sample.query,'is:pr reviewed-by:'+reviewer.login+' -author:'+reviewer.login+' is:public')
  assert.equal(discovered,pulls.length+omitted.length)
  assert(Number.isSafeInteger(inspected)&&inspected>=pulls.length&&inspected<=discovered)
  const prs=new Set(),authors=new Set(),events=new Set(),counts={}
  for(const p of [...pulls,...omitted]){
    const {repo,number}=p,key=repo.toLowerCase()+'#'+number
    assert.match(repo,/^[a-zA-Z0-9-]+\/[a-zA-Z0-9_][a-zA-Z0-9._-]*$/)
    assert(positive(number))
    assert(!prs.has(key),'Repeated pull request')
    prs.add(key)
  }
  for(const p of omitted)assert(p.reason?.length)
  for(const p of pulls){
    assert.equal(p.url,'https://github.com/'+p.repo+'/pull/'+p.number)
    assert.notEqual(p.repo.split('/')[0].toLowerCase(),reviewer.login.toLowerCase())
    assert(positive(p.author.id)&&p.author.id!==reviewer.id,'Invalid or self-authored pull request')
    assert.match(p.author.login,login)
    assert(!['ghost',reviewer.login.toLowerCase()].includes(p.author.login.toLowerCase()))
    authors.add(p.author.id)
    assert(Array.isArray(p.events)&&p.events.length)
    for(const e of p.events){
      assert(positive(e.id)&&!events.has(e.id),'Invalid or repeated review ID')
      assert.equal(e.source,p.url+'#pullrequestreview-'+e.id)
      assert.match(e.commit,/^[a-f0-9]{40}$/)
      assert(states.has(e.state),'Unknown or pending review')
      assert(Date.parse(e.at)<=Date.parse(observedAt),'Missing or future submission')
      events.add(e.id)
      counts[e.state]=(counts[e.state]||0)+1
    }
  }
  return {pulls:pulls.length,authors:authors.size,events:events.size,states:counts}
}

export async function verifyEvent(sample,id,request=fetch){
  validateSample(sample)
  const p=sample.pulls.find(p=>p.events.some(e=>e.id===id))
  assert(p,'Review ID outside sample')
  const event=p.events.find(e=>e.id===id)
  async function get(path){
    const res=await request('https://api.github.com/repos/'+p.repo+'/pulls/'+p.number+path,
      {redirect:'error',signal:AbortSignal.timeout(15000),headers:{Accept:'application/vnd.github+json'}})
    assert(res.ok,'GitHub returned HTTP '+res.status)
    return res.json()
  }
  const pr=await get('')
  assert.equal(pr.base.repo.visibility,'public')
  assert.equal(pr.html_url,p.url)
  assert.equal(pr.user.id,p.author.id)
  assert.equal(pr.user.type,'User')
  const r=await get('/reviews/'+id)
  assert.equal(r.user.id,sample.reviewer.id)
  assert.equal(r.user.type,'User')
  assert.deepEqual({id:r.id,state:r.state,at:r.submitted_at,commit:r.commit_id,source:r.html_url},event)
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const sample=readSample()
  console.log(validateSample(sample))
  if(process.argv[2]){
    const id=Number(process.argv[2])
    await verifyEvent(sample,id)
    console.log('Matched event',id)
  }
}
