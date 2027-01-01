// SPDX-License-Identifier: 0BSD
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import test from 'node:test'

const read = path => JSON.parse(readFileSync(new URL('../docs/' + path, import.meta.url)))
const index = read('profiles/web-index.json')
const palomar = read('registrations/registrations.json')
const refs = index.records.filter(row => row.kind === 'reference')
const registry = index.records.filter(row => row.kind === 'registration')
const blob = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/blob\/([a-f0-9]{40})\/([\w./-]+)#L([1-9]\d*)$/
const pdf = 'https://hexagonmath.org/pdf/2612.08639v1#page=41'

test('one reference per document, each linked to a recorded public repository', () => {
  assert.equal(index.schemaVersion, 1)
  assert.equal(index.login, 'Svyable')
  assert.equal(index.githubId, 129682319)
  const sources = new Map(index.sources.map(s => [s.id, s]))
  assert.equal(sources.size, index.sources.length)
  assert.deepEqual(new Set(index.records.map(r => r.source)), new Set(sources.keys()))
  const projects = new Set()
  for (const {repo, id, ownerId, url} of index.repositories) {
    assert.equal(ownerId, index.githubId)
    assert.match(repo, /^Svyable\/[\w.-]+$/)
    assert.equal(url, 'https://github.com/' + repo)
    assert.ok(Number.isSafeInteger(id) && id > 0)
    projects.add(repo.toLowerCase())
  }
  assert.equal(projects.size, index.repositories.length)
  assert.equal(new Set(index.repositories.map(r => r.id)).size, projects.size)
  assert.deepEqual(new Set(index.records.map(r => r.repo.toLowerCase())), projects)
  for (const row of index.records) {
    assert.ok(row.title.trim())
    const path = row.witness.match(/^https:\/\/github\.com\/(Svyable\/[\w.-]+)(?:\/[\w./-]+)?$/i)
    assert.equal(path?.[1].toLowerCase(), row.repo.toLowerCase())
    assert.equal(row.kind, row.source === 'palomar' ? 'registration' : 'reference')
  }
  const documents = new Set()
  for (const row of refs) {
    if (row.source === 'hexagon') {
      assert.equal(row.url, pdf)
      assert.equal(row.witness, 'https://github.com/Svyable/500')
      assert.equal(row.pin, 'e60b9c958e7ea8b3a88c5f734a7757458ab47434')
      documents.add(pdf)
      continue
    }
    const [, project, , file] = row.url.match(blob)
    assert.ok(!project.toLowerCase().startsWith('svyable/'))
    assert.ok(!file.split('/').includes('..'))
    const source = sources.get(row.source)
    assert.equal(project, row.source === 'plasma' ? 'plasma-ai/erdos' : source.url.replace('https://github.com/', ''))
    documents.add((project + '/' + file).toLowerCase())
  }
  assert.equal(documents.size, refs.length)
  assert.equal(refs.length, 19)
})

test('preserve exact Palomar IDs, versions, dates and original source commits', () => {
  assert.equal(palomar.revision, 4680)
  const expected = palomar.entries.filter(r => r.batch === 'svyable-query' && /^Svyable\//i.test(r.source.repository))
  assert.equal(expected.length, 8)
  assert.equal(registry.length, expected.length)
  for (const r of expected) {
    const url = 'https://palomar-registry.org/entry?id=' + r.id + '&version=' + r.version
    const match = registry.find(row => row.url === url)
    assert.equal(match.repo.toLowerCase(), r.source.repository.toLowerCase())
    assert.equal(match.witness, 'https://github.com/' + r.source.repository + '/commit/' + r.source.commit)
    assert.equal(match.pin, r.source.commit)
    assert.equal(match.title, r.title)
    assert.equal(match.date, r.publishedAt.slice(0, 10))
  }
})

// The optional replay downloads public source documents only. No credentials.
if (process.env.WEB_INDEX_REPLAY === '1') {
  const get = url => execFileSync('curl', ['-fsSL', '--max-time', '30', '--retry', '1', url], {maxBuffer: 12 * 1024 * 1024})
  for (const row of refs) test(row.title, () => {
    if (row.url === pdf) {
      const page = execFileSync('pdftotext', ['-f','41','-l','41','-','-'], {input:get(pdf),encoding:'utf8'})
      assert.ok(page.includes(row.witness + ',') && page.includes('novel/erdos-327-height') && page.includes('commit ' + row.pin.slice(0,7)))
      return
    }
    const [, project, pin, file, line] = row.url.match(blob)
    const raw = get('https://raw.githubusercontent.com/' + project + '/' + pin + '/' + file)
    const links = raw.toString().split('\n')[line - 1].match(/https:\/\/github\.com\/Svyable\/[\w./-]+/gi)
    assert.ok(links?.includes(row.witness), row.url)
  })
}
