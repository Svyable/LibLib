// SPDX-License-Identifier: 0BSD
// Deterministic UTF-16 trigram Bloom filter. Hash collisions only add candidates.
export const BITS=32768, BYTE_COUNT=BITS/8, SEEDS=[2166136261,2246822519,3266489917];
function hash3(s,i,seed){
  let h=Math.imul(seed^s.charCodeAt(i),16777619);
  h=Math.imul(h^s.charCodeAt(i+1),16777619);
  h=Math.imul(h^s.charCodeAt(i+2),16777619);
  return ((h^(h>>>16))>>>0)&(BITS-1);
}
export function addNormalized(bits,s){
  for(let i=0;i+2<s.length;i++)for(const seed of SEEDS){
    const h=hash3(s,i,seed);bits[h>>3]|=1<<(h&7);
  }
}
export function maybeContains(bits,term){
  // Short/unindexable terms are never a reason to skip a partition.
  if(!(bits instanceof Uint8Array)||bits.length!==BYTE_COUNT||term.length<3)return true;
  for(let i=0;i+2<term.length;i++)for(const seed of SEEDS){
    const h=hash3(term,i,seed);
    if(!(bits[h>>3]&(1<<(h&7))))return false;
  }
  return true;
}
export function maybeMatches(bits,terms){return terms.every(term=>maybeContains(bits,term));}
