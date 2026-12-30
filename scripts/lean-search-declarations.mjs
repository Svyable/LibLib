// SPDX-License-Identifier: 0BSD
// Offline. SOURCE is an unpacked copy of the GigaLean revision below.
//   node scripts/lean-search-declarations.mjs --check         # local bundle integrity
//   node scripts/lean-search-declarations.mjs SOURCE          # full projection replay
//   node scripts/lean-search-declarations.mjs --write SOURCE
// Compare the uncompressed projection, allowing different zlib versions.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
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
  }
];
const kinds = new Set(['def','lemma','theorem','instance','structure','axiom','inductive','class','opaque','abbrev']);
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const unpack = bytes => gunzipSync(bytes, {maxOutputLength: 64 * 1024 * 1024});
const decode = bytes => new TextDecoder('utf-8', {fatal:true}).decode(bytes);

function input(dir, file, blob) {
  const bytes = readFileSync(resolve(dir, file));
  const check = createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
  assert.equal(check, blob, 'Unexpected GigaLean blob ' + file);
  return bytes;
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
const write = args[0] === '--write';
const local = !args.length || args[0] === '--check';
const dir = write ? args[1] : args[0];
assert.ok(write ? args.length === 2 : args.length <= 1, 'Use --check, SOURCE or --write SOURCE');
const manifest = local ? null : JSON.parse(decode(input(dir, source.manifest, source.blob)));
if (manifest) assert.equal(manifest.checked_at_utc, source.checkedAt);
const projects = [];
if (write) mkdirSync(new URL('decls/', root), {recursive:true});
for (const pin of pins) {
  const file = 'decls/' + pin.id + '.bin';
  const path = new URL(file, root);
  const expected = manifest && project(dir, manifest, pin);
  const compressed = write ? gzipSync(expected, {level:9}) : readFileSync(path);
  const raw = unpack(compressed);
  if (expected) assert.ok(raw.equals(expected), 'Projection mismatch in ' + file);
  const stats = validate(raw, pin);
  projects.push({...pin, file, ...stats, bytes:compressed.length, sha256:sha256(compressed),
    jsonSha256:sha256(raw)});
  if (write) writeFileSync(path, compressed);
  console.log(pin.repo, stats.count, 'declaration rows,', stats.paths, 'paths,', compressed.length, 'bytes');
}
const snapshot = {
  schemaVersion: 1, source,
  attribution: 'GigaLean, MIT CBA / Ric Fulop (2026), MIT license. Upstream source files retain their own licenses.',
  license: 'https://github.com/' + source.repo + '/blob/' + source.revision + '/LICENSE',
  scope: 'Parsed declaration locations at the indicated source revisions. Names can recur. The index includes definitions, instances and axioms. It does not certify proofs, completeness, attribution or current status.',
  format: 'Gzip JSON with paths and rows. Each row contains the reported name, kind, zero-based path index and one-based line. Identical tuples within a project collapse. No proof bodies or documentation are copied.',
  count: projects.reduce((n,p) => n + p.count, 0), projects
};
if (write) writeFileSync(metadata, JSON.stringify(snapshot, null, 2) + '\n');
else assert.deepEqual(snapshot, JSON.parse(readFileSync(metadata)));
