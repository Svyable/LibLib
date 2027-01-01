// SPDX-License-Identifier: 0BSD
// Offline. SOURCE is an unpacked copy of the GigaLean revision below.
//   node scripts/lean-search-declarations.mjs --check         # local bundle integrity
//   node scripts/lean-search-declarations.mjs SOURCE          # full projection replay
//   node scripts/lean-search-declarations.mjs --write SOURCE
//   node scripts/lean-search-declarations.mjs --extend SOURCE # preserve existing compressed bytes
//   node scripts/lean-search-declarations.mjs --fetch SOURCE  # fetch exact public source shards
// Compare the uncompressed projection, allowing different zlib versions.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';

const root = new URL('../docs/search/', import.meta.url);
const metadata = new URL('declarations.json', root);
const source = {
  repo: 'ricfulop/mit-cba-gigalean',
  revision: 'f93da79ad0e0a372f30e41940da80744e41315c9',
  manifest: 'index/decls_manifest.json',
  blob: '831e5b2a261f3e4b2d22c4ac0108597ee0a53fd2',
  checkedAt: '2026-12-08T15:45:40Z'
};
// Each head is the declaration source revision. Module pins can differ.
const pins = [
  {
    id: 'mathlib', repo: 'leanprover-community/mathlib4',
    head: '9f5e3ee2890d150b4b0cd169c90365256c03287b', inputCount: 238351,
    blobs: ['07ef5892314eb336ff36b2ba48baaf48d598d534', '7334d1ffa46fb7cfbeef6c446daab582aad543f6',
      '7cd10d6ef15bf8ff69536ab8d6a13bf3ac460a2f', 'ec51677b053ba07df2c2d8130092c5f5f1c3229e',
      'd78ab1949cff0ace84903c58becf0639f9f21dec']
  },
  {
    id: 'physlib', repo: 'leanprover-community/physlib',
    head: 'd0fd66544a9d230412656f15c2f90395c37bba67', inputCount: 28118,
    blobs: ['54d423d12263ef6ead4dad798fdd9e76fca4d9b5']
  },
  {
    id: 'mel', repo: 'matheconlib/matheconlib',
    head: '6795adb2db3a7ee7295d4c6481c13b06a95d4527', inputCount: 4379,
    blobs: ['6fb0b74a95eba793c3515132925fa6ee46ae3cd4']
  },
  {
    id: 'fc', repo: 'google-deepmind/formal-conjectures',
    head: '599cfdfc8758de33186b134b3da34563305b7e9c', inputCount: 14462,
    blobs: ['ac014ce0b18b05d8f6b5db405f11705b698eef55']
  },
  {
    id: 'equational', repo: 'teorth/equational_theories',
    head: '3cd33898195c4ac283b3e6fa98619110da1d7f72', inputCount: 14473,
    blobs: ['9549a8bc0f1723073dd956532524257546461aca']
  },
  {
    id: 'tensorlean', repo: 'TensorLean/TensorLean',
    head: '2f70cfcd6bdf9ef804e23318dd339e2d5136addd', inputCount: 11917,
    blobs: ['815f289c88867536a6e84183c96f556692857859']
  },
  {
    id: 'pnt', repo: 'AlexKontorovich/PrimeNumberTheoremAnd',
    head: '471f10c8164d59ed782680c5cd5d884e632e43c9', inputCount: 8934,
    blobs: ['61fd430da2004ac35ae77a93ca3b2d63b49c34cd']
  },
  {
    id: 'tau', repo: 'TauCetiProject/TauCetiRoadmap',
    head: 'f5d7192e22afd03119a99cb3df07bdd00febb89b', inputCount: 29608,
    blobs: ['7f78b8c5747ab68e6183d2df41b43cfb7b5ef9c7', 'bf91b1e607bf953f309e037959850ad76468578b']
  },
  {
    id: 'qeclean', repo: 'QECLean/QECLean',
    head: '47876ae4e0e204e850ae30993d12a3c22c6e4511', inputCount: 2903,
    blobs: ['439dadb9f21e8dd04be492542e4d4c80fc9a1bb0']
  },
  {
    id: 'quantuminfo', repo: 'Timeroot/Lean-QuantumInfo',
    head: '56e83a9288a3c616285038748e273b3c0e1a36bf', inputCount: 2314,
    blobs: ['39c85f33b0eeb1f72b315c4b93872d9d7d2ef337']
  }
];
// Counts come from the exact manifest blob above; they are not the live API.
const manifestTotals = {repositories:31, inputRows:4367585};
const kinds = new Set(['def','lemma','theorem','instance','structure','axiom','inductive','class','opaque','abbrev']);
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const unpack = bytes => gunzipSync(bytes, {maxOutputLength: 64 * 1024 * 1024});
const decode = bytes => new TextDecoder('utf-8', {fatal:true}).decode(bytes);

function checkBlob(bytes, file, blob) {
  const check = createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
  assert.equal(check, blob, 'Unexpected GigaLean blob ' + file);
  return bytes;
}

function input(dir, file, blob) {
  return checkBlob(readFileSync(resolve(dir, file)), file, blob);
}

function readManifest(bytes) {
  const manifest = JSON.parse(decode(bytes));
  assert.equal(manifest.checked_at_utc, source.checkedAt);
  assert.equal(manifest.repo_count, manifestTotals.repositories);
  assert.equal(manifest.decl_count, manifestTotals.inputRows);
  assert.equal(manifest.repositories.length, manifestTotals.repositories);
  assert.equal(manifest.repositories.reduce((n,p) => n + p.decl_count, 0), manifestTotals.inputRows);
  assert.equal(new Set(manifest.repositories.map(p => p.repo.toLowerCase())).size,
    manifestTotals.repositories);
  return manifest;
}

// Fetch only the selected, digest-pinned public metadata files. No donor code
// is executed; each bounded response is checked before writing it to SOURCE.
function fetchSource(dir) {
  function fetchFile(file, blob) {
    assert.ok(file.split('/').every(p => p && p !== '.' && p !== '..') &&
      !/[\\\x00-\x1f]/.test(file), 'Unsafe manifest path');
    const url = 'https://raw.githubusercontent.com/' + source.repo + '/' +
      source.revision + '/' + file.split('/').map(encodeURIComponent).join('/');
    const got = spawnSync('curl', ['--fail','--silent','--show-error','--location',
      '--max-time','90','--max-filesize','8388608',url], {maxBuffer:9*1024*1024});
    assert.equal(got.status, 0, 'Unable to fetch pinned source ' + file + ': ' + got.stderr);
    const bytes = checkBlob(got.stdout, file, blob);
    const dest = resolve(dir,file);
    mkdirSync(dirname(dest),{recursive:true});
    writeFileSync(dest,bytes);
    return bytes;
  }
  const manifest = readManifest(fetchFile(source.manifest,source.blob));
  for (const pin of pins) {
    const item = manifest.repositories.find(x => x.repo === pin.repo);
    assert.equal(item.head_sha,pin.head);
    assert.equal(item.decl_count,pin.inputCount);
    assert.equal(item.shard_files.length,pin.blobs.length);
    let total = 0;
    for (const [i,file] of item.shard_files.entries())
      total += fetchFile(file,pin.blobs[i]).length;
    assert.equal(total,item.gz_bytes);
  }
  console.log('Fetched and blob-verified the exact manifest and selected source shards.');
}

function project(dir, manifest, pin) {
  const item = manifest.repositories.find(x => x.repo === pin.repo);
  assert.equal(item.head_sha, pin.head);
  assert.equal(item.decl_count, pin.inputCount);
  assert.equal(item.shard_files.length, pin.blobs.length);
  const paths = new Map(), rows = [], seen = new Set();
  let count = 0, bytes = 0;
  for (const [i,file] of item.shard_files.entries()) {
    const shard = input(dir, file, pin.blobs[i]);
    bytes += shard.length;
    for (const line of decode(unpack(shard)).trimEnd().split('\n')) {
      const {r, n, k, p, l} = JSON.parse(line);
      assert.equal(r, pin.repo);
      count++;
      if (!paths.has(p)) paths.set(p, paths.size);
      const row = [n, k, paths.get(p), l];
      const key = JSON.stringify(row);
      if (!seen.has(key)) {
        seen.add(key);
        rows.push(row);
      }
    }
  }
  assert.equal(count, item.decl_count);
  assert.equal(bytes, item.gz_bytes);
  return Buffer.from(JSON.stringify({paths:[...paths.keys()], rows}));
}

function validate(raw, pin) {
  const {paths, rows} = JSON.parse(decode(raw));
  assert.equal(new Set(paths).size, paths.length);
  for (const p of paths) {
    assert.ok(typeof p === 'string' && p.endsWith('.lean') && !/[\\\x00-\x1f]/.test(p)
      && p.split('/').every(x => x && x !== '.' && x !== '..'), 'Invalid Lean path');
  }
  const seen = new Set(), used = new Set();
  for (const row of rows) {
    assert.ok(Array.isArray(row) && row.length === 4);
    const [name, kind, index, line] = row;
    assert.ok(typeof name === 'string' && name.trim() && !/[\x00-\x1f]/.test(name));
    assert.ok(kinds.has(kind) && Number.isSafeInteger(line) && line >= 1);
    assert.ok(Number.isSafeInteger(index) && index >= 0 && index < paths.length);
    used.add(index);
    seen.add(JSON.stringify(row));
  }
  assert.equal(used.size, paths.length);
  assert.equal(seen.size, rows.length);
  assert.ok(rows.length > 0 && rows.length <= pin.inputCount);
  return {count: rows.length, paths: paths.length};
}

const args = process.argv.slice(2);
if (args[0] === '--fetch') {
  assert.equal(args.length,2,'Use --fetch SOURCE');
  fetchSource(args[1]);
  process.exit(0);
}
const extend = args[0] === '--extend';
const write = args[0] === '--write' || extend;
const local = !args.length || args[0] === '--check';
const dir = write ? args[1] : args[0];
assert.ok(write ? args.length === 2 : args.length <= 1,
  'Use --check, SOURCE, --write SOURCE, --extend SOURCE or --fetch SOURCE');
const manifest = local ? null : readManifest(input(dir, source.manifest, source.blob));
const prior = extend ? JSON.parse(readFileSync(metadata)) : null;
const existing = new Map(prior?.projects.map(p => [p.id,p]) || []);
if (prior) {
  assert.deepEqual(prior.source,source,'Cannot extend a different source revision');
  assert.equal(existing.size,prior.projects.length);
  assert.ok([...existing.keys()].every(id => pins.some(p => p.id === id)),
    'Extension would drop an existing project');
}
const projects = [], pending = [];
for (const pin of pins) {
  const file = 'decls/' + pin.id + '.bin';
  const path = new URL(file, root);
  const expected = manifest && project(dir, manifest, pin);
  const unchanged = extend && existing.has(pin.id);
  const compressed = write && !unchanged ? gzipSync(expected, {level:9}) : readFileSync(path);
  const raw = unpack(compressed);
  if (expected) assert.ok(raw.equals(expected), 'Projection mismatch in ' + file);
  const stats = validate(raw, pin);
  const row = {...pin, file, ...stats, bytes:compressed.length, sha256:sha256(compressed),
    jsonSha256:sha256(raw)};
  if (unchanged) assert.deepEqual(row,existing.get(pin.id),'Existing project receipt changed');
  projects.push(row);
  if (write && !unchanged) pending.push([path,compressed]);
  console.log(pin.repo, stats.count, 'declaration rows,', stats.paths, 'paths,', compressed.length, 'bytes');
}
const snapshot = {
  schemaVersion: 1, source,
  attribution: 'GigaLean, MIT CBA / Ric Fulop (2026), MIT license. Upstream source files retain their own licenses.',
  license: 'https://github.com/' + source.repo + '/blob/' + source.revision + '/LICENSE',
  scope: 'Parsed declaration locations at the indicated source revisions. Names can recur. The index includes definitions, instances and axioms. It does not certify proofs, completeness, attribution or current status.',
  format: 'Gzip JSON with paths and rows. Each row contains the reported name, kind, zero-based path index and one-based line. Identical tuples within a project collapse. No proof bodies or documentation are copied.',
  count: projects.reduce((n,p) => n + p.count, 0),
  coverage: {providerProjects:manifestTotals.repositories, providerRows:manifestTotals.inputRows,
    indexedProjects:projects.length, indexedInputRows:projects.reduce((n,p) => n + p.inputCount, 0)},
  projects
};
if (write) {
  mkdirSync(new URL('decls/',root),{recursive:true});
  for (const [path,bytes] of pending) writeFileSync(path,bytes);
  writeFileSync(metadata, JSON.stringify(snapshot, null, 2) + '\n');
}
else assert.deepEqual(snapshot, JSON.parse(readFileSync(metadata)));
