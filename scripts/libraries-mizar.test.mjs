// SPDX-License-Identifier: 0BSD
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import test from 'node:test'
import {fileURLToPath} from 'node:url'

const bytes=readFileSync(new URL('../docs/libraries/mizar.json',import.meta.url))
const mizar=JSON.parse(bytes)
const script=fileURLToPath(new URL('./libraries-mizar.py',import.meta.url))
const build=dir=>execFileSync('python3',['-B',script,dir],{stdio:'pipe'})

test('Mizar source and HTML file pairs stay separate from the official article count',()=>{
  assert.equal(createHash('sha256').update(bytes).digest('hex'),
    '481e0216f94f15e16def67492970cae7166bf0d166e929314c41a68c96a8ce5c')
  assert.equal(mizar.revision,'8.1.15_5.106.1517')
  assert.equal(mizar.source,'https://mizar.uwb.edu.pl/version/'+mizar.revision+'/')
  assert.equal(mizar.bibliography,'https://mizar.uwb.edu.pl/fm/fm.bib')
  assert.equal(mizar.numberOfArticles,1517)
  assert.deepEqual(Object.keys(mizar.sha256),['mml_','html_','mml.ini','fm.bib'])
  for(const digest of Object.values(mizar.sha256))assert.match(digest,/^[0-9a-f]{64}$/)
  const labels=new Map(mizar.rows)
  assert.equal(labels.size,1525)
  assert.equal(mizar.rows.length,labels.size)
  assert.deepEqual([...labels.keys()],[...labels.keys()].sort())
  assert.equal(mizar.rows.filter(([,title])=>title!==null).length,1468)
  for(const row of mizar.rows){
    const [slug,title]=row
    assert.equal(row.length,2)
    assert.match(slug,/^[a-z0-9_]+$/)
    if(title!==null){
      assert(title.length>0&&title.trim()===title)
      assert.doesNotMatch(title,/[{}$<>\\\r\n]/)
    }
  }
  assert.equal(labels.get('tarski'),'Tarski Grothendieck Set Theory')
  assert.equal(labels.get('tarski_0'),null)
  assert.equal(labels.get('binari_6'),'Binary Representation of Natural Numbers')
  assert.match(labels.get('groeb_3'),/^Construction of Gröbner Bases: Avoiding/)
  assert.match(labels.get('goedelcp'),/^Gödel/)
})

test('generator rejects mismatched listings, malformed paths and ambiguous bibliography IDs',t=>{
  const dir=mkdtempSync(join(tmpdir(),'liblib-mizar-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const write=(name,content)=>writeFileSync(join(dir,name),content)
  write('mml.ini','[Mizar verifier]\nMizarReleaseNbr=8\nMizarVersionNbr=1\nMizarVariantNbr=15\n[MML]\nNumberOfArticles=1517\nMMLVersion=5.106\n')
  const listing=(folder,path)=>'<title>Index of /version/'+mizar.revision+'/'+folder+'</title><a href="'+path+'">file</a>'
  const record='@ARTICLE{PAIR.ABS,\n TITLE = {An {E}xample},\n YEAR = {2026}}\n'
  write('mml_',listing('mml','pair.miz'))
  write('html_',listing('html','pair.html'))
  write('fm.bib',record.replace('PAIR.ABS','PAIR.REMOVED.ABS'))
  assert.deepEqual(JSON.parse(build(dir)).rows,[['pair',null]])
  write('fm.bib',record)
  assert.deepEqual(JSON.parse(build(dir)).rows,[['pair','An Example']])
  write('html_',listing('html','different.html'))
  assert.throws(()=>build(dir),/Unpaired/)
  write('html_',listing('html','../pair.html'))
  assert.throws(()=>build(dir),/Unsafe/)
  write('html_',listing('html','pair.html'))
  write('fm.bib',record+record)
  assert.throws(()=>build(dir),/Ambiguous/)
})

if(process.env.MIZAR_RELEASE)test('replay Mizar directories, release metadata and bibliography',()=>{
  assert.deepEqual(build(process.env.MIZAR_RELEASE),bytes)
})
