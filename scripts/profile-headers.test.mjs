// SPDX-License-Identifier: 0BSD
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {fileURLToPath} from 'node:url'
import {gunzipSync} from 'node:zlib'

const script=fileURLToPath(new URL('./profile-headers.py',import.meta.url))
const read=path=>readFileSync(new URL('../docs/'+path,import.meta.url))
const catalog=JSON.parse(read('search/catalog.json'))
const pins=[
  ['lean','leanprover-community/mathlib4',['Mathlib'],8805,8706,699,13731,
    '6ca81d2e2f13ce473e69340502491bc9165ff8764ba1864ac09e2d0886fadebd'],
  ['physlib','leanprover-community/physlib',['Physlib','PhyslibAlpha','QuantumInfo'],1975,1975,104,2582,
    'e251cf84d826e4f0bc37e4c7cc2bd1dc00023f1a8e59b00eb064e84641fb2bba'],
  ['mel','matheconlib/matheconlib',['MathEconLib'],296,296,31,434,
    'bfa5855822ade3ed4b2e5a6557fb54c628e06abeb5e8bef3d7ff7387bd319146'],
  ['formalchem','FormalChem/FormalChem',['FormalChem'],306,0,0,0,
    '2724a5467fa52ca561bcb0f98b470b1e5616876b26fe36f03414e55489a91000']
]

for(const [key,repo,roots,total,files,distinct,pairs,digest] of pins){
  const bytes=read('profiles/'+key+'-credits.json')
  test(repo+' bylines reconcile with the pinned Lean Search module inventory',()=>{
    const {source,revision,at,scanned,rows}=JSON.parse(bytes)
    const pin=catalog.modules.find(m=>m.repo===repo)
    assert.equal(createHash('sha256').update(bytes).digest('hex'),digest)
    assert.equal(source,'https://github.com/'+repo)
    assert.equal(revision,pin.head)
    assert(Number.isFinite(Date.parse(at)))
    const paths=JSON.parse(gunzipSync(read('search/'+pin.file)))
    const scope=new Set(paths.filter(p=>roots.includes(p.split('/')[0])))
    assert.equal(scanned,scope.size)
    assert.deepEqual(rows.map(r=>r[0]),[...new Set(rows.map(r=>r[0]))].sort())
    const labels=[]
    for(const [path,line,names] of rows){
      assert.match(path,/^(?:[a-zA-Z0-9_]+\/)+[a-zA-Z0-9_]+\.lean$/)
      assert(scope.has(path))
      assert(line===4||line===5)
      assert(names.length>0&&names.length===new Set(names).size)
      for(const label of names){
        assert(label&&label===label.trim())
        assert.doesNotMatch(label,/[@<>,&\x00-\x1f]|\b(?:using|based on|adapted for)\b/i)
        labels.push(label)
      }
    }
    assert.deepEqual([scanned,rows.length,new Set(labels).size,labels.length],[total,files,distinct,pairs])
    if(key==='lean'){
      assert(labels.includes('Joël Riou')&&labels.includes('Joel Riou'))
      assert(!rows.some(([path])=>path==='Mathlib/Data/Nat/ChineseRemainder.lean'))
    }
  })
  if(process.env.LEAN_MIRRORS) test(repo+' replays every byline from local Git objects',()=>{
    const mirror=process.env.LEAN_MIRRORS+'/'+repo.split('/')[1]
    assert.deepEqual(execFileSync('python3',['-B',script,mirror,'--repo',repo]),bytes)
  })
}

test('only unambiguous leading Authors fields and regular in-scope paths qualify',()=>{
  execFileSync('python3',['-B','-c',String.raw`
import runpy, sys, unittest
p = runpy.run_path(sys.argv[1])
check = unittest.TestCase()
byline, paths = p['byline'], p['paths']
start = '/-\nCopyright (c) 2026 One. All rights reserved.\nReleased under MIT license.\n'
header = start+'Authors: '
end = '\n-/\n'
example = header+"Joël, J. Example,\n  Re'em, Joël"+end
check.assertEqual(byline(example.encode()), (4, ['Joël','J. Example',"Re'em"]))
check.assertEqual(byline((header+'Team, Model 1.2'+end).encode()), (4, ['Team','Model 1.2']))
check.assertEqual(byline(example.replace('. All', '.\nAll').encode())[0], 5)
for x in ('A and B', 'A & B', 'A, , B', 'A,', 'A, using B', 'A. Adapted by B',
          'A\nB', 'A,\nAuthors: B', 'x@example.invalid', '<tag>', 'A,\n  based on code by B'):
    check.assertIsNone(byline((header+x+end).encode()), x)
for x in (start+end, 'module\n'+example, '/-\n'+example+end, example[:-3], example.replace('Authors:', 'Ported by:')):
    check.assertIsNone(byline(x.encode()), x)
def entry(path, mode='100644'):
    return (mode+' blob abc\t'+path+'\0').encode()
row = entry('Mathlib/OK.lean')
check.assertEqual(paths(row+entry('Mathlib/Link.lean','120000'), ['Mathlib']), [('Mathlib/OK.lean','abc')])
for other in (row,entry('Mathlib/../Bad.lean'),entry('Mathlib/A#L6.lean'),entry('MathlibTest/OK.lean')):
    check.assertRaises(ValueError,paths,row+other,['Mathlib'])
check.assertRaises(ValueError,paths,b'',['Mathlib'])
`,script])
})
