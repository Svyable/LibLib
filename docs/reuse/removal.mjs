// SPDX-License-Identifier: 0BSD
// Recompute only scoped, one-at-a-time removal results. The browser checks
// the snapshot and its joins. Lean performs proof checking in the replay job.
import {summarizePilot} from './model.mjs';

const std = new Set(['propext', 'Classical.choice', 'Quot.sound']);
const audit = xs => Array.isArray(xs) && xs.every(x => std.has(x)) && new Set(xs).size === xs.length;
const fingerprint = x => typeof x === 'string' && /^[0-9]{1,20}$/.test(x) && BigInt(x) < 2n**64n;
const moduleName = source => source.path.slice(0,-5).replaceAll('/','.');
const outcomes = new Set(['pass', 'fail', 'timeout', 'inconclusive', 'skipped']);
const requireThat = (ok, message) => { if (!ok) throw Error(message); };
const key = (client, provider, declaration) => JSON.stringify([client, provider, declaration]);
export const removalKey = (client, edge) => key(client.number, edge.provider.number, edge.declaration);
export const removalAnchor = (client, edge) => 'use-'+client.number+'-'+edge.provider.number+'-'+edge.declaration;

function partition(entries) {
  const confirmed = entries.filter(x => x.verified);
  const original = confirmed.filter(x => !x.adapted).length;
  return {total: entries.length, verified: confirmed.length, original, adapted: confirmed.length - original};
}

// Only original, verified proof bodies enter the dependency graph. Equal
// names at different source revisions do not establish a transitive link.
export function originalReach(rows) {
  const accounts = new Set(), repositories = new Set(), graph = new Map();
  for (const {receipt:r, client, edge, verified, adapted} of rows) {
    if (!verified || adapted) continue;
    const repo = client.repository.toLowerCase();
    accounts.add(client.actor.id);
    repositories.add(repo);
    const caller = JSON.stringify([repo, r.head, r.module, r.caller]);
    const donor = JSON.stringify([edge.provider.repository.toLowerCase(), r.revision, r.donorModule, r.declaration]);
    if (!graph.has(caller)) graph.set(caller, new Set());
    graph.get(caller).add(donor);
  }
  const visiting = new Set(), memo = new Map();
  function depth(proof) {
    if (!graph.has(proof)) return 0;
    if (memo.has(proof)) return memo.get(proof);
    requireThat(!visiting.has(proof), 'Cycle in the removal graph');
    visiting.add(proof);
    let longest = 0;
    for (const donor of graph.get(proof)) longest = Math.max(longest, 1 + depth(donor));
    visiting.delete(proof);
    memo.set(proof, longest);
    return longest;
  }
  let chain = 0;
  for (const proof of graph.keys()) chain = Math.max(chain, depth(proof));
  return {proofs: graph.size, accounts: accounts.size, repositories: repositories.size, chain};
}

export function summarizeRemoval(pilot, results) {
  const stats = summarizePilot(pilot);
  requireThat(results?.schemaVersion === 1 && Array.isArray(results.rows)
    && /^[0-9]{4}-[0-9]{2}-[0-9]{2}T.*Z$/.test(results.observedAt) && Date.parse(results.observedAt) >= Date.parse(pilot.observedAt),
    'Missing or invalid removal snapshot');
  requireThat(results.toolchain === 'leanprover/lean4:v4.36.0'
    && results.manifestSHA256 === '13c6a21db21494e3a6474f1fce9f2b2c440cf8fbe8d8612746829e1a5d03a232',
    'Different Lean toolchain or manifest');
  const source = new Map();
  for (const {client, edges} of pilot.groups) {
    requireThat(client.repository === 'matheconlib/matheconlib', 'Outside the MathEconLib pilot');
    for (const edge of edges) source.set(removalKey(client, edge), {client, edge});
  }
  const rows = new Map();
  for (const r of results.rows) {
    const k = key(r.client, r.provider, r.declaration);
    const pair = source.get(k);
    requireThat(pair && !rows.has(k), 'Unknown or duplicate removal');
    const {client, edge} = pair;
    // The imported definition can predate a documentation-only provider head.
    requireThat(r.head === client.head && r.revision === edge.definition.revision && r.line === edge.use.line,
      'Removal source pins do not match');
    requireThat([r.baseline, r.removed, r.control, r.restored].every(x => outcomes.has(x))
      && typeof r.direct === 'boolean' && typeof r.replay === 'boolean'
      && Array.isArray(r.axioms) && r.axioms.every(x => typeof x === 'string'),
      'Malformed removal record');
    // The anonymous regression is checked in an extracted, named example.
    // Never promote a witness from that scope to a replay of the client file.
    const adapted = edge.clientSite.startsWith('anonymous example ');
    requireThat(r.scope === (adapted ? 'named-example-narrow-imports' : 'original-module'),
      'Mismatched replay scope');
    const callerName = adapted ? 'site131' : edge.clientSite.split(' ').at(-1);
    const verified = r.baseline === 'pass' && r.removed === 'fail' && r.control === 'pass'
      && r.restored === 'pass' && r.direct && r.replay && audit(r.axioms) && audit(r.donorAxioms)
      && r.typeCheckedWithoutDonor === true && r.errorKind === 'unknownConstant' && r.missing === r.declaration
      && r.controlName === 'List.reverse_reverse' && r.controlName !== r.caller && r.controlName !== r.declaration
      && typeof r.caller === 'string' && r.caller.endsWith('.'+callerName) && r.caller !== r.declaration
      && r.module === (adapted ? 'StationarySite131' : moduleName(edge.use))
      && r.donorModule === moduleName(edge.resolvedDefinition) && /^[a-f0-9]{64}$/.test(r.sourceSHA256)
      && [r.proofHash64, r.typeHash64, r.controlTypeHash64, r.donorTypeHash64].every(fingerprint);
    rows.set(k, {receipt: r, verified, adapted, client, edge});
  }
  requireThat(rows.size === stats.declarationEdges && rows.size > 0, 'Incomplete removal snapshot');
  const entries = [...rows.values()];
  return {observedAt: results.observedAt, rows, reach: originalReach(entries), ...partition(entries)};
}

// A profile may provide one declaration while consuming another. Count its
// own eligible source records separately in each direction, keyed by account ID.
export function profileRemovals(report, id, direction) {
  if (!report) return null;
  const matches = [...report.rows.values()].filter(({client, edge}) =>
    direction === 'reuseOut' ? edge.provider.actor.id === String(id)
      : direction === 'reuseIn' && client.actor.id === String(id));
  if (!matches.length) return null;
  return {...partition(matches), day: report.observedAt.slice(0,10)};
}

// Preserve source-only views on stale deploys, failed reads or unavailable Web Crypto.
// The pinned report also commits to the original pilot file, both as raw bytes.
const parse = bytes => JSON.parse(new TextDecoder().decode(bytes));
const receiptPin = '3b432890655060faae9d4816c32dfc2bb311b70cbebaf59f44460909e19f655f';
async function digest(bytes) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    n => n.toString(16).padStart(2, '0')).join('');
}
export async function readPinnedRemoval(source, bytes) {
  requireThat(await digest(bytes) === receiptPin, 'Removal snapshot checksum mismatch');
  const receipts = parse(bytes);
  requireThat(await digest(source) === receipts.pilotSHA256, 'Source snapshot checksum mismatch');
  return summarizeRemoval(parse(source), receipts);
}

let snapshots;
export function loadReuse(fetchSource = () => fetch(new URL('./pilot.json', import.meta.url), {cache:'no-cache'})) {
  return snapshots ??= (async () => {
    const response = await fetchSource();
    if (!response.ok) throw Error('Source evidence unavailable');
    const source = await response.arrayBuffer();
    const reuse = parse(source);
    summarizePilot(reuse);
    try {
      const r = await fetch(new URL('./removal.json', import.meta.url), {cache:'no-cache'});
      if (r.ok) return {reuse, removal: await readPinnedRemoval(source, await r.arrayBuffer())};
    } catch { /* Only the original source observations remain eligible. */ }
    return {reuse, removal:null};
  })();
}
