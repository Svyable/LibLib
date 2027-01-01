// SPDX-License-Identifier: 0BSD
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {fileURLToPath} from 'node:url'

const script=fileURLToPath(new URL('./profile-afp.py',import.meta.url))
const archive=JSON.parse(readFileSync(new URL('../docs/libraries/afp.json',import.meta.url)))
const bytes=readFileSync(new URL('../docs/profiles/afp-credits.json',import.meta.url))
const credits=JSON.parse(bytes)

test('AFP bylines cover the exact pinned library inventory in source order',()=>{
  const {source,revision,names,rows}=credits
  assert.equal(createHash('sha256').update(bytes).digest('hex'),
    '42e94baa34e12189976d973b7a9475f728f69bbc71fb823128c71d7f2bb90f69')
  assert.deepEqual([source,revision],[archive.source,archive.revision])
  assert.deepEqual(rows.map(r=>r[0]),archive.rows.map(r=>r[0]))
  const authors=[],contributors=[]
  for (const [id,a,c] of rows) {
    assert.notEqual(id,'Example-Submission')
    assert(a.length>0)
    assert.equal(new Set([...a,...c]).size,a.length+c.length)
    authors.push(...a)
    contributors.push(...c)
  }
  assert.deepEqual([rows.length,authors.length,contributors.length,rows.filter(r=>r[2].length).length],
    [1080,1972,31,25])
  assert.deepEqual([new Set(authors).size,new Set(contributors).size,Object.keys(names).length],[617,26,622])
  assert.deepEqual(Object.keys(names),[...new Set([...authors,...contributors])].sort())
  for (const [key,name] of Object.entries(names)) {
    assert.match(key,/^[a-z][a-z0-9]*$/)
    assert.equal(name.trim(),name)
    assert.doesNotMatch(name,/[@<>]|:\/\//)
  }
  assert.equal(names.hoelzl,'Johannes Hölzl')
  assert.deepEqual(rows.find(r=>r[0]==='Algebraic_Numbers'),
    ['Algebraic_Numbers',['thiemann','yamada','joosten'],['eberl']])
  assert.deepEqual(rows.find(r=>r[0]==='Incompleteness'),['Incompleteness',['paulson'],['bailitis']])
  assert(!authors.includes('bailitis'))
})

test('AFP projection rejects skew, unknown keys and role collisions, and drops contact fields',()=>{
  execFileSync('python3',['-B','-c',`
import runpy, sys, unittest
p = runpy.run_path(sys.argv[1])
check = unittest.TestCase()
index = dict(source=p['SOURCE'], revision=p['REV'], rows=[['A']])
people = {'x': dict(name='One', emails={'private': {}}), 'y': dict(name='One'), 'z': dict(name='Unused')}
entry = dict(authors={'x': dict(email='private')}, contributors={'y': {}}, notify={'z': 'private'})
entries = {p['TEMPLATE']: dict(statistics_ignore=True), 'A': entry}
check.assertEqual(p['project'](index, people, entries), dict(
    source=p['SOURCE'], revision=p['REV'], names={'x': 'One', 'y': 'One'}, rows=[['A', ['x'], ['y']]]))
for bad in (dict(index, revision='wrong'), dict(index, rows=[]), dict(index, rows=[['A'], ['A']])):
    check.assertRaises(ValueError, p['project'], bad, people, entries)
for bad in (dict(authors={}), dict(contributors={'unlisted': {}}), dict(contributors={'x': {}}),
            dict(statistics_ignore=True)):
    check.assertRaises(ValueError, p['project'], index, people, dict(entries, A=dict(entry, **bad)))
check.assertRaises(ValueError, p['project'], index, dict(people, x=dict(name='x@example.invalid')), entries)
`,script])
})

if (process.env.AFP_MIRROR) test('replay all AFP bylines against release metadata blobs',()=>{
  assert.deepEqual(execFileSync('python3',['-B',script,process.env.AFP_MIRROR]),bytes)
})
