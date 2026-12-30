// SPDX-License-Identifier: 0BSD
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {canonical,validate} from '../docs/credit/ledger.mjs'
const read=name=>JSON.parse(readFileSync('docs/credit/'+name+'.json','utf8'))

// Construct API paths only from validated public GitHub work identifiers.
function path(source){
  const m=source.match(/^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/(pull|issues)\/([1-9]\d*)(?:#pullrequestreview-([1-9]\d*))?$/)
  assert(m&&canonical(source)===source)
  const [,repo,type,num,review]=m
  return 'repos/'+repo+'/'+(type==='pull'?'pulls':'issues')+'/'+num+(review?'/reviews/'+review:'')
}
export function reconcile(data,receipts){
  validate(data)
  const github=data.events.filter(e=>e.source.startsWith('https://github.com/'))
  assert.deepEqual(new Set(Object.keys(receipts)),new Set(github.map(e=>e.source)))
  for(const e of github){
    const r=receipts[e.source]
    path(e.source)
    assert.deepEqual(Object.keys(e.shares),['gh-'+r.author])
    assert(Number.isSafeInteger(r.id)&&r.id>0&&Number.isFinite(Date.parse(r.at)))
    if(e.source.includes('#pullrequestreview-')){
      assert.equal(r.type,'review')
      assert(e.source.endsWith('#pullrequestreview-'+r.id))
      assert.match(r.commit,/^[a-f0-9]{40}$/)
      const pr=receipts[e.citation]
      assert(r.at>=pr.at&&r.at<=pr.merged)
    }else if(e.source.includes('/pull/')){
      assert.equal(r.type,'pull')
      assert.match(r.head,/^[a-f0-9]{40}$/)
      assert(Date.parse(r.merged)>=Date.parse(r.at))
      const tips=data.events.filter(t=>t.citation===e.source&&t.source.startsWith('https://x.com/'))
      assert.deepEqual((r.citations||[]).map(canonical).sort(),tips.map(t=>t.source).sort())
      for(const t of tips)assert(e.links.includes(t.id))
    }else assert.equal(r.type,'issue')
  }
}

export function matchReceipt(url,r,x){
  assert.equal(x.html_url,url)
  assert.equal(x.id,r.id)
  assert.equal(x.user.type,'User')
  assert.equal(x.user.id,r.author)
  assert.equal(r.type==='review'?x.submitted_at:x.created_at,r.at)
  if(r.type==='review')assert.equal(x.commit_id,r.commit)
  if(r.type==='pull'){
    assert.equal(x.base.repo.private,false)
    assert.equal(x.head.sha,r.head)
    assert.equal(x.merged_at,r.merged)
    const cited=[...(x.body||'').matchAll(/https:\/\/(?:(?:www|mobile)\.)?(?:twitter|x)\.com\/\w{1,15}\/status\/[1-9]\d{0,19}\b/gi)].map(m=>canonical(m[0]))
    for(const post of r.citations||[])assert(cited.includes(canonical(post)),'Missing citation on '+url)
  }
}

async function replay(){
  const data=read('v1'),receipts=read(data.release+'-sources')
  reconcile(data,receipts)
  const headers=process.env.GH_TOKEN?{Authorization:'Bearer '+process.env.GH_TOKEN}:{}
  for(const [url,r] of Object.entries(receipts)){
    const response=await fetch('https://api.github.com/'+path(url),{headers,redirect:'error',signal:AbortSignal.timeout(20000)})
    if(!response.ok)throw Error(url+' returned HTTP '+response.status)
    matchReceipt(url,r,await response.json())
  }
  console.log('Rechecked GitHub sources',Object.keys(receipts).length,'cited X posts',Object.values(receipts).flatMap(r=>r.citations||[]).length)
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await replay()
