// SPDX-License-Identifier: 0BSD
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import test from 'node:test'
import {fileURLToPath} from 'node:url'

const index = JSON.parse(readFileSync(new URL('../docs/libraries/mizar.json', import.meta.url)))
const bytes = readFileSync(new URL('../docs/profiles/mizar-credits.json', import.meta.url))
const script = fileURLToPath(new URL('./profile-mizar.py', import.meta.url))
const project = (...args) => execFileSync('python3', ['-B', script, ...args], {stdio: 'pipe'})
const digest = data => createHash('sha256').update(data).digest('hex')

test('Mizar bylines preserve key coverage, order, typography and institutional labels', () => {
  const data = JSON.parse(bytes)
  assert.equal(digest(bytes), '4c585352395ef79b748a09661e43e33a9b0c8eb1f96090259430dffcbb9656f5')
  for (const key of ['source', 'revision', 'bibliography']) assert.equal(data[key], index[key])
  assert.equal(data.sha256, index.sha256['fm.bib'])
  assert.deepEqual(data.rows.map(([key]) => key),
    index.rows.filter(([, title]) => title !== null).map(([key]) => key))
  const entries = new Map(data.rows)
  assert.equal(entries.size, 1468)
  assert.equal(index.rows.length - entries.size, 57)
  assert.equal(entries.has('tarski_0'), false)
  assert.deepEqual(entries.get('tarski'), ['Andrzej Trybulec'])
  assert.deepEqual(entries.get('struct_0'), ['Library Committee of the Association of Mizar Users'])
  assert.deepEqual(entries.get('group_6'), ['Wojciech A. Trybulec', 'Michał J. Trybulec'])
  assert.deepEqual(entries.get('euclid_2'), ['Kanchun', 'Yatsuka Nakamura'])
  assert.equal(entries.get('fib_num2')[0], 'Magdalena Jastrzȩbska')
  assert.equal(entries.get('fib_num4')[0], 'Magdalena Jastrzębska')
  const bylines = data.rows.flatMap(([, names]) => {
    assert(names.length && names.length === new Set(names).size)
    for (const name of names) assert.match(name, /^[\p{L} '.-]+$/u)
    return names
  })
  assert.equal(bylines.length, 2368)
  assert.equal(new Set(bylines).size, 276)
})

test('Mizar replay rejects changed bytes, titles, links, keys and ambiguous bylines', t => {
  const dir = mkdtempSync(join(tmpdir(), 'liblib-mizar-byline-'))
  t.after(() => rmSync(dir, {recursive: true, force: true}))
  const bib = join(dir, 'fm.bib')
  const snapshot = join(dir, 'index.json')
  const build = (text, sha = digest(text)) => {
    writeFileSync(bib, text)
    writeFileSync(snapshot, JSON.stringify({
      ...index, rows: [['pair', 'A title'], ['unknown', null]], sha256: {'fm.bib': sha}
    }))
    return JSON.parse(project(bib, '--index', snapshot)).rows
  }
  const row = '@ARTICLE{PAIR.ABS,\n AUTHOR = {Name, Given and Other, A.},\n' +
    ' TITLE = {A title},\n MML = {https://example.org/pair.miz},\n YEAR = {1995}}\n'
  assert.deepEqual(build(row + row.replace('PAIR.ABS', 'UNKNOWN.REMOVED.ABS')),
    [['pair', ['Given Name', 'A. Other']]])
  assert.throws(() => build(row + ' ', digest(row)), /digest differs/)
  assert.throws(() => build(row.replace('A title', 'New title')), /coverage mismatch/)
  assert.throws(() => build(row.replace('pair.miz', 'wrong.miz')), /Ambiguous/)
  assert.throws(() => build(row + row), /Ambiguous/)
  assert.throws(() => build(row.replace('AUTHOR', 'EDITOR')), /author field/)
  assert.throws(() => build(row.replace('Other, A.', 'Name, Given')), /Duplicate byline/)
  assert.throws(() => build(row.replace('Other, A.', '\\latex, A.')), /unrecognized byline/)
  assert.throws(() => build(row.replace('Other, A.', 'Unreviewed group')), /unrecognized byline/)
})

if (process.env.MIZAR_RELEASE) test('regenerate bylines from the pinned fm.bib', () => {
  assert.deepEqual(project(join(process.env.MIZAR_RELEASE, 'fm.bib')), bytes)
})
