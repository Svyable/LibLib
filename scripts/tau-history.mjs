// SPDX-License-Identifier: 0BSD
// The canonical landing and the GitHub PR are independent inputs. Git authors,
// committers, co-author trailers and title markers alone confer no credit.
import {execFile,spawn} from 'node:child_process'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {promisify} from 'node:util'

const run=promisify(execFile)
const repo='TauCetiProject/TauCeti'
const sha=/^[a-f0-9]{40}$/
const week=7*86400000
// Detach retained substrings from large Git output chunks.
const copy=s=>Buffer.from(s).toString()
const gitOptions={timeout:180000,env:{...process.env,GIT_TERMINAL_PROMPT:'0',GIT_NO_REPLACE_OBJECTS:'1'}}
const format='tformat:%H%x09%P%x09%T%x09%ct%x09%B'

// git log --first-parent --no-show-signature -z --format='tformat:%H%x09%P%x09%T%x09%ct%x09%B' main
// Consume newest to oldest, checking each commit against its actual first parent.
// Do not retain full messages, authors or other free-form data after parsing.
function builder(){
  const candidates=new Map(),counts=new Map(),heads=new Set(),ambiguous=new Set()
  let head=null,previous=null,commits=0,buffer=''
  function row(raw){
    const fields=/^([a-f0-9]{40})\t((?:[a-f0-9]{40}(?: [a-f0-9]{40})*)?)\t([a-f0-9]{40})\t(\d+)\t/.exec(raw)
    if(!fields)throw Error('Malformed Tau Ceti Git record')
    const [,commit,parents,tree,stamp]=fields
    const at=new Date(Number(stamp)*1000).toISOString()
    if(previous){
      if(previous.parents.split(' ')[0]!==commit)throw Error('Broken Tau Ceti first-parent chain')
      if(previous.entry&&previous.parents===commit&&previous.tree!==tree)
        candidates.set(previous.number,previous.entry)
    }else head=copy(commit)
    previous={parents,tree}
    commits++
    const message=raw.slice(fields[0].length).replace(/\r\n/g,'\n').trimEnd()
    const subject=/^([^\n]+) \(#([1-9]\d*)\)(?:\n|$)/.exec(message)
    if(!subject)return
    const number=Number(subject[2])
    if(!Number.isSafeInteger(number))return
    // Count duplicate suffixes even on merges, empty commits or failed parses.
    counts.set(number,(counts.get(number)||0)+1)
    const lines=message.split('\n')
    if(lines.length<4||lines[1]!==''||lines.at(-2)!=='Source-PR: '+repo+'#'+number)return
    const accepted=/^Accepted-Head: ([0-9a-f]{40})$/.exec(lines.at(-1))?.[1]
    if(!accepted||lines.filter(s=>/^\s*(Source-PR|Accepted-Head)\s*:/i.test(s)).length!==2)return
    if(heads.has(accepted))ambiguous.add(copy(accepted))
    heads.add(copy(accepted))
    previous.number=number
    previous.entry={commit:copy(commit),at,accepted:copy(accepted),title:copy(subject[1].trim())}
  }
  return {
    write(chunk){
      const parts=(buffer+chunk).split('\0')
      buffer=parts.pop()
      for(const part of parts)row(part)
    },
    finish(){
      if(buffer||!head||previous.parents)throw Error('Incomplete Tau Ceti history')
      for(const [number,entry] of candidates)
        if(counts.get(number)!==1||ambiguous.has(entry.accepted))candidates.delete(number)
      return {head,commits,candidates}
    }
  }
}
export function parseTauHistory(text){
  const parser=builder()
  parser.write(text)
  return parser.finish()
}

export async function readTauHistory(directory){
  const git=async args=>(await run('git',['-C',directory,...args],gitOptions)).stdout.trim()
  const head=await git(['rev-parse','--verify','refs/heads/main'])
  if(!sha.test(head)||await git(['rev-parse','--is-shallow-repository'])!=='false')
    throw Error('A full Tau Ceti main history is required')
  const parser=builder()
  const child=spawn('git',['-C',directory,'log','--first-parent','--no-show-signature','-z','--format='+format,head],
    {...gitOptions,stdio:['ignore','pipe','inherit']})
  const finished=new Promise(resolve=>{
    child.once('error',err=>resolve(err))
    child.once('close',code=>resolve(code===0?null:Error('Tau Ceti git log failed')))
  })
  try{
    child.stdout.setEncoding('utf8')
    for await(const chunk of child.stdout)parser.write(chunk)
  }finally{
    if(child.exitCode===null&&!child.stdout.readableEnded)child.kill()
    const error=await finished
    if(error)throw error
  }
  const history=parser.finish()
  if(history.head!==head)throw Error('Inconsistent Tau Ceti history head')
  return history
}

export async function loadTauHistory(){
  const folder=await mkdtemp(join(tmpdir(),'liblib-tau-'))
  try{
    await run('git',['clone','--quiet','--filter=tree:0','--no-checkout','--single-branch','--branch','main','--no-tags',
      'https://github.com/TauCetiProject/TauCeti.git',folder],gitOptions)
    return await readTauHistory(folder)
  }finally{
    await rm(folder,{recursive:true,force:true})
  }
}

export function matchTau(lib,raw,history,observedAt){
  if(lib?.repo!==repo||raw?.state!=='closed'||raw.merged_at!==null||raw.base?.ref!=='main'||
    (raw.base.repo&&raw.base.repo.full_name!==repo)||!Number.isSafeInteger(raw.number)||raw.number<1)return null
  const item=history?.candidates?.get(raw.number)
  if(!item||raw.head?.sha!==item.accepted||!sha.test(item.accepted)||!sha.test(item.commit))return null
  const title=/^\[Merged by Bors\] - (.+)$/.exec(raw.title||'')
  if(!title||title[1].trim()!==item.title)return null
  const close=Date.parse(raw.closed_at),landed=Date.parse(item.at),cutoff=Date.parse(observedAt)
  if(![close,landed,cutoff].every(Number.isFinite)||close>cutoff||landed>cutoff||Math.abs(close-landed)>week)return null
  return {commit:item.commit,at:item.at,method:'tauceti-queue'}
}
