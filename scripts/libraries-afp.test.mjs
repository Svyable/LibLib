// SPDX-License-Identifier: 0BSD
import assert from 'node:assert/strict'
import test from 'node:test'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

const bytes=readFileSync(new URL('../docs/libraries/afp.json',import.meta.url))
const archive=JSON.parse(bytes)
const fileBytes=readFileSync(new URL('../docs/libraries/afp-files.json',import.meta.url))
const files=JSON.parse(fileBytes)

test('Isabelle AFP release entry IDs, submission dates and theory examples stay linked',()=>{
  assert.equal(createHash('sha256').update(bytes).digest('hex'),
    '7dd08b9fa9d6311de439b970d16046262cb578d522f68417369ab8f306a13734')
  assert.equal(archive.source,'https://github.com/isabelle-prover/mirror-afp-2026')
  assert.equal(archive.revision,'12a158b68c170b8c2eb38bf3b96b9bdf65a41d02')
  assert.equal(archive.at,'2026-12-28T16:59:01Z')
  const ids=new Set(),topics=new Set()
  let theories=0
  for(const row of archive.rows){
    assert.equal(row.length,7)
    const [id,title,date,tags,entry,path,n]=row
    assert.match(id,/^[a-zA-Z0-9_+-]+$/)
    assert(!ids.has(id)&&id!=='Example-Submission')
    ids.add(id)
    assert(title.trim().length>0)
    assert.equal(new Date(date).toISOString().slice(0,10),date)
    assert(date<=archive.at.slice(0,10))
    assert(tags.length>0&&new Set(tags).size===tags.length)
    tags.forEach(t=>topics.add(t))
    assert.equal(entry,'https://isa-afp.org/entries/'+id+'.html')
    assert(path.startsWith('thys/'+id+'/')&&path.endsWith('.thy'))
    assert(path.split('/').every(s=>/^[a-zA-Z0-9_+-][a-zA-Z0-9_+.-]*$/.test(s)))
    assert(Number.isSafeInteger(n)&&n>0)
    theories+=n
  }
  assert.deepEqual([ids.size,topics.size,theories],[1080,66,10866])
  assert.equal(new Set(archive.lgpl).size,27)
  assert(archive.lgpl.every(id=>ids.has(id)))
  assert.equal(archive.rows.find(r=>r[0]==='CoreC++')[5],'thys/CoreC++/CoreC++.thy')
  assert.match(archive.rows.find(r=>r[0]==='Goedel_Incompleteness')[1],/Gödel/)
})

test('AFP indexes each relative theory path once and includes every example',()=>{
  assert.equal(createHash('sha256').update(fileBytes).digest('hex'),
    'bb5c533378039f499eb67f8f17c5b32fe02667c5c8ac51901a83f64f802b66e9')
  assert.deepEqual(Object.keys(files).sort(),archive.rows.map(r=>r[0]))
  for(const [id,,,,,example,n] of archive.rows){
    const paths=files[id]
    assert.equal(paths.length,n)
    assert.deepEqual(paths,[...new Set(paths)].sort())
    assert(paths.some(p=>'thys/'+id+'/'+p===example))
    for(const path of paths){
      assert(path.endsWith('.thy'))
      assert(path.split('/').every(s=>/^[a-zA-Z0-9_+-][a-zA-Z0-9_+.-]*$/.test(s)))
    }
  }
})

if(process.env.AFP_MIRROR)test('replay the AFP metadata and theory tree from pinned Git objects',()=>{
  const script=fileURLToPath(new URL('./libraries-afp.py',import.meta.url))
  assert.deepEqual(execFileSync('python3',['-B',script,process.env.AFP_MIRROR]),bytes)
  assert.deepEqual(execFileSync('python3',['-B',script,'--files',process.env.AFP_MIRROR]),fileBytes)
})
