// SPDX-License-Identifier: 0BSD
// Pipe public GitHub REST pull request objects (one JSON array) through stdin.
// The status path is an attribution lead only. No remote posts are fetched.
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {canonical,key} from '../docs/credit/ledger.mjs'
export function candidates(pulls){
  const seen=new Set(),records=[]
  for(const pr of pulls){
    if(!pr.merged_at||!Number.isFinite(Date.parse(pr.merged_at))||
       !Number.isSafeInteger(pr.user?.id)||!pr.user.login||pr.user.type==='Bot')continue
    const source=canonical(pr.html_url)
    if(!source.startsWith('https://github.com/')||!source.includes('/pull/'))continue
    for(const [raw] of (pr.body||'').matchAll(/https:\/\/(?:(?:www|mobile)\.)?(?:twitter|x)\.com\/\w{1,15}\/status\/[1-9]\d{0,19}\b/gi)){
      const post=canonical(raw)
      const pair=key(source)+' '+key(post)
      if(seen.has(pair))continue
      seen.add(pair)
      records.push({source,post,githubId:String(pr.user.id),login:pr.user.login,status:'pending'})
    }
  }
  return records
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(candidates(JSON.parse(readFileSync(0,'utf8'))),null,2))
