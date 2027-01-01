// SPDX-License-Identifier: 0BSD
// Check the local file: node scripts/lean-search-breadth.mjs --check
// Rebuild from Git objects: node scripts/lean-search-breadth.mjs /path/to/mit-cba-gigalean [commit]
// Output is JSON on stdout. Review the diff before replacing docs/search/breadth.json.
// The extractor reads only the selected commit, even in a dirty checkout.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const data = relative => JSON.parse(readFileSync(new URL('../docs/' + relative, import.meta.url)));
// A lock sample can graduate to tracking. It keeps a single inventory card.
export function pickerTargets(registry, discovered) {
  const names = new Map();
  for (const {repo} of [...registry.libraries, ...discovered.libraries]) {
    const key = repo.toLowerCase();
    if (!names.has(key)) names.set(key, repo);
  }
  return [...names.values()];
}
const targets = () => pickerTargets(data('registry.json'), data('locks/discovery.json'));

const PIN = 'f93da79ad0e0a372f30e41940da80744e41315c9';
const UPSTREAM = 'ricfulop/mit-cba-gigalean';
const MANIFEST = 'index/manifest.json';
const sha = s => typeof s === 'string' && /^[0-9a-f]{40}$/.test(s);
const slug = s => typeof s === 'string' && /^[a-zA-Z0-9.-]+\/[a-zA-Z0-9_.-]+$/.test(s);
const positive = n => Number.isSafeInteger(n) && n > 0;
const count = s => Number(s.replaceAll(',', ''));
const pathFor = repo => 'directory/by-repo/' + repo.replace('/', '__') + '.md';
const url = (revision, path) => 'https://github.com/' + UPSTREAM + '/blob/' + revision + '/' + path;

function requireThat(ok, message) {
  if (!ok) throw new Error(message);
}

function readCard(shard, revision, card) {
  const {repo, head_sha: head, formal_files: files} = shard;
  const {content, sha: blob} = card;
  const lines = content.split('\n');
  const pin = lines[4]?.match(/^- \*\*Pinned Commit \(`[^`]+`\):\*\* `([0-9a-f]{40})`$/);
  const totals = lines[5]?.match(/^- \*\*Formal Proof Files:\*\* `([\d,]+)` \(out of `[\d,]+` total files; `truncated: (true|false)`\)$/);
  requireThat(lines[0] === '# ' + repo && lines[2] === '- **Upstream URL:** https://github.com/' + repo
    && shard.proof_assistant === 'lean4' && lines[3]?.includes('**Proof Assistant:** [`lean4`]')
    && pin?.[1] === head && totals && count(totals[1]) === files, 'Manifest/card mismatch for ' + repo);

  const domains = {};
  const subareas = [];
  function table(title) {
    const index = lines.indexOf('## ' + title);
    requireThat(index >= 0, 'Missing table: ' + repo + ' ' + title);
    const rows = [];
    for (let i = index + 3; lines[i]; i++) rows.push(lines[i]);
    return rows;
  }
  for (const row of table('Auto-Classified Domains')) {
    const m = row.match(/^\| \[`([a-z0-9-]+)`\]\(\.\.\/by-domain\/\1\.md\) \| ([0-9,]+) \|$/);
    requireThat(m && !Object.hasOwn(domains, m[1]), 'Invalid domain row for ' + repo);
    domains[m[1]] = count(m[2]);
  }
  for (const row of table('Top Subareas')) {
    const m = row.match(/^\| `([a-z0-9-]+)` \| `([^`]+)` \| ([\d,]+) \|$/);
    requireThat(m, 'Invalid subarea for ' + repo);
    subareas.push({domain: m[1], name: m[2], files: count(m[3])});
  }
  const tool = content.match(/^- \*\*Lean Toolchain:\*\* `([^`\n]+)`/m)?.[1];
  const status = totals[2] === 'true' ? 'truncated' : 'observed';
  return {repo, status, head, files, domains, subareas, toolchain: tool && tool !== 'n/a' ? tool : null,
    source: url(revision, pathFor(repo)), blob};
}

export function validate(snapshot, repos) {
  const {source, libraries} = snapshot;
  const {revision, checkedAt} = source;
  requireThat(snapshot.schemaVersion === 1 && source.repo === UPSTREAM && sha(revision)
    && sha(source.blob) && source.manifest === MANIFEST && Number.isFinite(Date.parse(checkedAt)),
    'Invalid GigaLean provenance');
  requireThat(libraries.length === repos.length && repos.every(slug)
    && new Set(repos.map(x => x.toLowerCase())).size === repos.length, 'Unexpected directory scope');
  for (const [i, r] of libraries.entries()) {
    const {repo, status, domains, files} = r;
    requireThat(repo === repos[i], 'Unexpected source at index ' + i);
    if (status === 'missing') {
      requireThat(r.source === url(revision, MANIFEST) && Object.keys(r).length === 3,
        'Missing coverage must carry no measurements for ' + repo);
      continue;
    }
    requireThat(['observed', 'truncated'].includes(status) && sha(r.head) && sha(r.blob)
      && r.source === url(revision, pathFor(repo)) && (r.toolchain === null || typeof r.toolchain === 'string'),
      'Bad source for ' + repo);
    requireThat(Number.isSafeInteger(files) && files >= 0 && !Array.isArray(domains)
      && Object.keys(domains).every(d => /^[a-z0-9-]+$/.test(d))
      && Object.values(domains).every(positive)
      && Object.values(domains).reduce((a, b) => a + b, 0) === files, 'Domain total mismatch for ' + repo);
    const seen = new Set();
    const left = {...domains};
    for (const {domain, name, files: n} of r.subareas) {
      const id = JSON.stringify([domain, name]);
      requireThat(typeof name === 'string' && name && !seen.has(id) && Object.hasOwn(left, domain)
        && positive(n) && n <= left[domain], 'Invalid or duplicate subarea for ' + repo);
      left[domain] -= n;
      seen.add(id);
    }
  }
  return snapshot;
}

export function extract(revision, repos, read) {
  requireThat(sha(revision) && repos.every(slug), 'Unsafe revision or repository slug');
  const {content, sha: blob} = read(MANIFEST);
  const {version, shards, checked_at_utc: checkedAt} = JSON.parse(content);
  requireThat(version === 2 && Array.isArray(shards) && shards.length, 'Invalid GigaLean index');
  const source = {repo: UPSTREAM, revision, checkedAt, manifest: MANIFEST, blob};
  const byName = new Map();
  const wanted = new Set(repos.map(x => x.toLowerCase()));
  for (const entry of shards) {
    const key = entry.repo.toLowerCase();
    if (!wanted.has(key)) continue;
    requireThat(!byName.has(key), 'Ambiguous repository ' + key);
    byName.set(key, entry);
  }
  const libraries = repos.map(repo => {
    const shard = byName.get(repo.toLowerCase());
    if (!shard) return {repo, status: 'missing', source: url(revision, MANIFEST)};
    requireThat(shard.repo === repo, 'Check changed spelling for ' + repo);
    return readCard(shard, revision, read(pathFor(repo)));
  });
  return validate({schemaVersion: 1, source, libraries}, repos);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [directory, revision = PIN] = process.argv.slice(2);
  if (directory === '--check') {
    const snapshot = validate(data('search/breadth.json'), targets());
    console.log('Checked ' + snapshot.libraries.length + ' GigaLean coverage records');
  } else {
    requireThat(directory, 'Supply a GigaLean checkout or --check');
    const git = (...args) => execFileSync('git', ['-C', directory, '--no-replace-objects', ...args],
      {encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, env: {...process.env, GIT_NO_LAZY_FETCH: '1'}});
    requireThat(sha(revision) && git('cat-file', '-t', revision).trim() === 'commit', 'Expected a complete commit SHA');
    const result = extract(revision, targets(), path => {
      const blob = git('rev-parse', '--verify', revision + ':' + path).trim();
      return {sha: blob, content: git('cat-file', 'blob', blob)};
    });
    console.log(JSON.stringify(result, null, 2));
  }
}
