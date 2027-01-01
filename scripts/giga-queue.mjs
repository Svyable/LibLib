// SPDX-License-Identifier: 0BSD
// Read-only overlap between the public GigaLean submission window and a pinned
// LibLib source scan. Never consumed by the scoring or identity pipeline.
import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'

const sha = /^[a-f0-9]{40}([a-f0-9]{24})?$/i
const part = /^[A-Za-z0-9_.-]+$/
const valid = s => typeof s === 'string' && part.test(s) && !['.', '..'].includes(s)
const repo = s => typeof s === 'string' && s.split('/').length === 2 && s.split('/').every(valid)
const canon = s => s.toLowerCase()
const full = s => typeof s === 'string' && sha.test(s)

/**
 * A receipt is evidence that someone submitted a repository revision.
 * It asserts nothing here about authorship, acceptance or later indexing.
 * Multiple receipts for the same pin form one row with distinct receipt links.
 */
export function compareQueue(scan, queue, owner) {
  if (!valid(owner) || !Array.isArray(scan?.projects) || !Array.isArray(queue?.submissions))
    throw Error('Expected an owner, scan.projects and queue.submissions')
  const owned = s => repo(s) && canon(s.split('/')[0]) === canon(owner)
  const pins = new Map()
  for (const p of scan.projects) {
    if (!owned(p?.repo)) continue
    const name = canon(p.repo)
    if (!full(p.sha) || pins.has(name)) throw Error('Ambiguous or invalid scan revision for ' + name)
    pins.set(name, canon(p.sha))
  }
  const grouped = new Map(), ids = new Map()
  let invalid = 0
  for (const s of queue.submissions) {
    if (s?.kind !== 'repository' || !owned(s.full_name)) continue
    const {full_name: name, submission_id: id, status, commit_sha: hash} = s
    if (s.host !== 'github.com' || s.repo_url !== 'https://github.com/' + name ||
        typeof id !== 'string' || !/^sub-[0-9a-f]{12}$/.test(id) || !full(hash) ||
        typeof status !== 'string' || !/^[a-z][a-z0-9_]{0,63}$/.test(status)) {
      invalid++
      continue
    }
    const project = canon(name), commit = canon(hash), key = project + '@' + commit
    const signature = key + ':' + status
    if (ids.has(id)) {
      if (ids.get(id) !== signature) throw Error('Conflicting receipt ' + id)
      continue
    }
    ids.set(id, signature)
    if (!grouped.has(key)) {
      const scanCommit = pins.get(project) ?? null
      const match = !scanCommit ? 'outside-scan' : scanCommit === commit ? 'same-pin' : 'other-pin'
      grouped.set(key, {project, commit, scanCommit, match, receipts: []})
    }
    grouped.get(key).receipts.push({id, status,
      url: 'https://api.gigalean.org/api/v1/submissions/' + id})
  }
  const rows = [...grouped.values()].sort((a,b) =>
    a.project.localeCompare(b.project) || a.commit.localeCompare(b.commit))
  for (const r of rows) r.receipts.sort((a,b) => a.id.localeCompare(b.id))
  return {schema: 1, owner, scanAt: scan.at ?? null, sampleSize: queue.submissions.length,
    invalid, receipts: ids.size, revisions: rows.length,
    projects: new Set(rows.map(r => r.project)).size, rows}
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , scan, queue, owner] = process.argv
  if (!scan || !queue || !owner) throw Error('Usage: node scripts/giga-queue.mjs SCAN QUEUE OWNER')
  const load = async path => JSON.parse(await readFile(path, 'utf8'))
  console.log(JSON.stringify(compareQueue(await load(scan), await load(queue), owner), null, 2))
}
