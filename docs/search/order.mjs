// SPDX-License-Identifier: 0BSD
// Shared by the finder, the project catalog and both Lock Atlas pickers.
import {signals} from './quick.mjs';

export const major = [
  ['leanprover-community/mathlib4','Mathlib','Mathlib4 mathematics'],
  ['leanprover-community/physlib','Physlib','physics'],
  ['matheconlib/matheconlib','MathEconLib','MEL mathematical economics'],
  ['TauCetiProject/TauCeti','Tau Ceti','TauCeti'],
  ['google-deepmind/formal-conjectures','Formal Conjectures','FC Erdős Erdos'],
  ['FormalChem/FormalChem','FormalChem','chemistry'],
  ['leanprover/lean4','Lean 4','Lean compiler'],
];
const byRepo = new Map(major.map(row => [row[0].toLowerCase(),row]));
export const featured = slug => byRepo.has(slug.toLowerCase());
export const nameOf = slug => byRepo.get(slug.toLowerCase())?.[1] ?? slug;
export function fold(value) {
  return value.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[\s._/+:–—-]+/g,' ').trim();
}
export function words(slug) {
  return fold((byRepo.get(slug.toLowerCase()) ?? [slug]).join(' '));
}
export function matches(slug, query) {
  const q = fold(query), hay = words(slug);
  return q.split(' ').every(t => hay.includes(t)) ||
    hay.replaceAll(' ','').includes(q.replaceAll(' ',''));
}

// Each signal has a ceiling. One additional file changes breadth by at most
// 1/16, regardless of its size. A repeated dependency within one lock counts once.
export function score(files, counts, consumers = 0) {
  if (files == null) return -1;
  const spread = Math.min(12, counts.reduce((sum,n) => sum + Math.min(16,n) / 16,0));
  return Math.log2(1 + Math.min(4095,files)) + spread + 2*Math.log2(1 + Math.min(31,consumers));
}
export function relevance(slug, query) {
  const q = fold(query);
  if (!q) return 0;
  const parts = byRepo.get(slug.toLowerCase());
  const keys = [slug,slug.split('/').at(-1),...(parts ? [parts[1],parts[2].split(' ')[0]] : [])].map(fold);
  if (keys.some(k => k === q)) return 3;
  if (keys.some(k => k.startsWith(q))) return 2;
  return 1;
}
export const compareText = (a,b) => a < b ? -1 : a > b ? 1 : 0;
export function orderRepos(slugs, q='') {
  const rank = slug => {
    const item = signals[slug.toLowerCase()];
    return item ? score(...item) : -1;
  };
  return [...slugs].sort((a,b) => relevance(b,q) - relevance(a,q) ||
    Number(featured(b)) - Number(featured(a)) || rank(b) - rank(a) ||
    compareText(a.toLowerCase(),b.toLowerCase()));
}
