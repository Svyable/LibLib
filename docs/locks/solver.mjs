// SPDX-License-Identifier: 0BSD
// Exact revision conflicts only. Caller supplies the observed Git packages.
export function keyOf(p) {
  const match = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/?$/i.exec(p.url);
  if (p.type !== 'git' || !match || !/^[0-9a-f]{40}$/.test(p.rev) ||
      (p.subDir != null && typeof p.subDir !== 'string') || typeof p.inherited !== 'boolean')
    throw new Error('Unsupported pin');
  return match[1].toLowerCase().replace(/\.git$/, '') + (p.subDir ? '#' + p.subDir : '');
}

export function pins(row, direct = false) {
  const map = new Map();
  for (const p of row.packages) {
    if (direct && p.inherited) continue;
    const key = keyOf(p);
    if (map.has(key) && map.get(key) !== p.rev) throw new Error('Conflicting revisions within ' + row.repo);
    map.set(key, p.rev);
  }
  return map;
}

export function differences(a, b) {
  const conflicts = [];
  for (const [key, left] of a) {
    const right = b.get(key);
    if (right && left !== right) conflicts.push({key, left, right});
  }
  return conflicts;
}

export function graph(rows, direct = false) {
  const table = rows.map(row => pins(row, direct));
  const edges = [], adj = rows.map(() => new Set());
  for (let i = 0; i < rows.length; i++) {
    for (let j = i + 1; j < rows.length; j++) {
      if (differences(table[i], table[j]).length) {
        edges.push([i,j]);
        adj[i].add(j);
        adj[j].add(i);
      }
    }
  }
  return {vertices: rows.map(r => r.repo), table, edges, adj};
}

// Color the relation, highest saturation first. Each block avoids that relation.
// A greedy coloring is only an upper bound until the opposite witness is found.
function partition(ids, hit) {
  const left = new Set(ids), blocks = [];
  const forbidden = new Map(ids.map(i => [i, new Set()]));
  const degree = new Map(ids.map(i => [i, ids.filter(j => hit(i,j)).length]));
  while (left.size) {
    let best, rank = -1;
    for (const i of left) {
      const value = forbidden.get(i).size * (ids.length + 1) + degree.get(i);
      if (value > rank) { best = i; rank = value; }
    }
    let color = 0;
    while (forbidden.get(best).has(color)) color++;
    (blocks[color] ??= []).push(best);
    left.delete(best);
    for (const j of left) if (hit(best,j)) forbidden.get(j).add(color);
  }
  return blocks;
}

// Select one per block, failing early on the blocks with fewest possible choices.
function transversal(blocks, hit, budget) {
  if (!blocks.length) return [];
  if (--budget.left < 0) return null;
  const [first, ...rest] = [...blocks].sort((a,b) => a.length - b.length);
  for (const i of first) {
    const next = rest.map(g => g.filter(j => hit(i,j)));
    if (next.some(g => !g.length)) continue;
    const tail = transversal(next, hit, budget);
    if (tail) return [i, ...tail];
    if (budget.left < 0) break;
  }
  return null;
}

export function bounds(adj, ids, conflict) {
  const hit = (a,b) => a !== b && adj[a].has(b) === conflict;
  const blocks = partition(ids, hit);
  const witness = transversal(blocks, hit, {left: 5000});
  if (witness) return {blocks, witness, exact: true};
  const lower = [];
  for (const x of ids) if (lower.every(i => hit(x,i))) lower.push(x);
  return {blocks, witness: lower, exact: false};
}

export function certify(rows) {
  const {vertices, edges, adj} = graph(rows);
  const ids = rows.map((_,i) => i);
  const a = bounds(adj, ids, false), b = bounds(adj, ids, true);
  if (!(a.exact && b.exact)) throw new Error('Bounds have not met. Do not publish as exact.');
  return {vertices, edges, cohort:a.witness, cliques:a.blocks,
    obstruction:b.witness, environments:b.blocks};
}

// A k-set needs k-1 neighbors in the complement. If k+1 vertices
// survive and only one edge remains, delete precisely one endpoint.
export function twoChoices(adj, k) {
  const eligible = adj.map((_,i) => i).filter(i => adj.length-adj[i].size >= k);
  if (eligible.length !== k + 1) return null;
  const conflicts = [];
  for (const i of eligible)
    for (const j of eligible) if (i < j && adj[i].has(j)) conflicts.push([i,j]);
  if (conflicts.length !== 1) return null;
  const alternatives = conflicts[0];
  return {fixed:eligible.filter(i => !alternatives.includes(i)), alternatives};
}
