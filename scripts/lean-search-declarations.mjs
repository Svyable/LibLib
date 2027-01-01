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
import {buildLawEntry,declarationFormat} from './lean-search-law-production.mjs';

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
  },
  {
    id: 'mlir', repo: 'opencompl/lean-mlir',
    head: 'b8c4a771319a044854a4bbb49b8821381ef86ff8', inputCount: 50529,
    blobs: ['59e15dea1777cd000684b509b545add57de31317']
  },
  {
    id: 'ethlib', repo: 'ethereum/EthLib',
    head: '7e7d0b9cbde480c8803e66105ac00db44158208f', inputCount: 42777,
    blobs: ['030ad5eb52f70074fd667aad06d98546f7cd8ab3', '2217223c2d878bcebdb999d2f1be24989533e731']
  },
  {
    id: 'vulnology', repo: 'chainreactors/vulnology',
    head: '5aaa33bf76b3eaeca3f837f0a5a1cbb79ea7f5ee', inputCount: 35832,
    blobs: ['2e234a6dbaf3e4aa3ce2ecc37343e075d08da76e']
  },
  {
    id: 'exotic-s4', repo: 'kim-em/exotic-s4',
    head: 'b25fcaac56529a4e400c359288e4dd34d2f8a077', inputCount: 33667,
    blobs: ['d1dbb27f852cd660d92ae1353c850fd8d52d1e4c']
  },
  {
    id: 'vcvio', repo: 'Verified-zkEVM/VCVio',
    head: '258e173ccae3e1bca659f69e4bd9a4b5cd7787f0', inputCount: 28574,
    blobs: ['1ad80fdcc3fc7a9214779c1d726ef8d7998d47af']
  },
  {
    id: 'rh', repo: 'leanprover-community/riemann-hypothesis',
    head: 'a00e38b8deff48295e52b93edf48168fa7529ce9', inputCount: 24505,
    blobs: ['f0aee7f8cda6b439d7cd4e2a0d0cbbfdee995aaa']
  },
  {
    id: 'arklib', repo: 'Verified-zkEVM/ArkLib',
    head: '30b8a9bbe53b192bede1b8e1a2940512073ffa4b', inputCount: 23717,
    blobs: ['39b5388785d64759a88c8155303d0ec3bb4bb975']
  },
  {
    id: 'torchlean', repo: 'lean-dojo/TorchLean',
    head: '9231d5792134706d66f8837a0330413ef36b4d4f', inputCount: 22239,
    blobs: ['3073fe00fee02e5c9e0faaf2fe5d8174ef6b2412']
  },
  {
    id: 'con-leche', repo: 'leanprover/con-leche',
    head: 'e43b32ccf03c6528d4cb4802bbd9f340377692e4', inputCount: 16938,
    blobs: ['d1570f4ea655126d51186ba02869d097c2f68a59']
  },
  {
    id: 'fuzzy-gravity', repo: 'ricfulop/fuzzy-null-cone-gravity',
    head: '1dcaa9a66d27dddeccf051bb9dc58b0efc1e0bbb', inputCount: 16120,
    blobs: ['cc1c60e78486a65bec43fb00128975fd8252e586']
  },
  {
    id: 'sparkle', repo: 'Verilean/sparkle',
    head: 'd572f1c82f7793d07c037e976622464e40782517', inputCount: 13564,
    blobs: ['7a00193616993ca727122830df2aaab363cb3d81']
  },
  {
    id: 'clean', repo: 'Verified-zkEVM/clean',
    head: 'f8b5502aa4d96a9c06a0e8ae1261e869ecc3fb6f', inputCount: 7467,
    blobs: ['e4684c827f3173b9b050705f5802c6936830eb89']
  },
  {
    id: 'cedar', repo: 'cedar-policy/cedar-spec',
    head: '7e39b9363271d6adc71780a793a41dc762c9cd3f', inputCount: 4522,
    blobs: ['2c2cba0390903e608aef9ecea533cd2883eb3dbb']
  },
  {
    id: 'flt', repo: 'ImperialCollegeLondon/FLT',
    head: '9b206551518fab091d7c5170fece4e0f414646cc', inputCount: 3029,
    blobs: ['980d9e8a7ae431bcf405c402e3811d5a3c9c3300']
  },
  {
    id: 'carleson', repo: 'fpvandoorn/carleson',
    head: 'cda88b755539ed32a86b5af7de69cd04f80750e0', inputCount: 2816,
    blobs: ['0cb33040df27ee4ff9fa55cd2375c52c2c21f206']
  },
  {
    id: 'formalbook', repo: 'mo271/FormalBook',
    head: '7df264a4d5e57f9036acdf85f7a2702b3ad82a06', inputCount: 2520,
    blobs: ['462df9d6d8708d46b2f62b3ef81102e8477d4c73']
  },
  {
    id: 'leanncd', repo: 'mit-zardini-lab/leanncd',
    head: '6aa907970b5a133527ce37142153bd8286736c94', inputCount: 2441,
    blobs: ['2c27f9140396dc721c152eb9220290298d52f4ad']
  },
  {
    id: 'batteries', repo: 'leanprover-community/batteries',
    head: '647da92a5d4481809bf0f1d3fbe6165a219efbe2', inputCount: 2319,
    blobs: ['0990aacabc726ebf8f00be4bacddceb67f869f15']
  },
  {
    id: 'pfr', repo: 'teorth/pfr',
    head: '33488bffbe72da5f8939701e89d1ccc0d6954ce6', inputCount: 1009,
    blobs: ['42cfe99252cb9ac5beb302757e698ca9e03109c8']
  },
  {
    id: 'cam-combi', repo: 'YaelDillies/cam-combi',
    head: '844be46b115ffc0b8a72bec5e0423cf5397ee67a', inputCount: 107,
    blobs: ['7d0effb56e08760ed3f82077addd404c49531e53']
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
  assert.ok([...existing.keys()].every(id => id==='law'||pins.some(p => p.id === id)),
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
const law=buildLawEntry();
if(extend)assert.deepEqual(law,existing.get(law.id),'Existing legal receipt changed');
projects.push(law);
const snapshot = {
  schemaVersion: 1, source,
  attribution: 'GigaLean, MIT CBA / Ric Fulop (2026), MIT license. Upstream source files retain their own licenses.',
  license: 'https://github.com/' + source.repo + '/blob/' + source.revision + '/LICENSE',
  scope: 'Parsed declaration locations at the indicated source revisions. Names can recur. The index includes definitions, instances and axioms. It does not certify proofs, completeness, attribution or current status.',
  format: declarationFormat,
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
