// SPDX-License-Identifier: 0BSD
// External merge receipts: only a closed PR matched to an exact canonical history subject/time.
// Do not infer a merge from a PR title marker by itself.
const strip=s=>String(s??'').replace(/^\[Merged by Bors\]\s*-\s*/i,'').trim();
const day=86400000;
export function parseHistory(text){
 const map=new Map();
 for(const line of text.split('\n')){
  const [commit,stamp,...rest]=line.split('\t'),subject=rest.join('\t');
  const m=subject.match(/^(.*) \(#([1-9][0-9]*)\)$/);
  if(!m||! /^[0-9a-f]{40,64}$/.test(commit??'')||!/^\d+$/.test(stamp??''))continue;
  const number=Number(m[2]),at=new Date(Number(stamp)*1000).toISOString();
  if(!Number.isSafeInteger(number))continue;
  const item={commit,at,title:m[1].trim()};
  if(map.has(number))map.set(number,null); // multiple matching PR suffixes: do not guess
  else map.set(number,item);
 }
 return map;
}
export function matchBors(lib,p,history,observedAt){
 if(lib.repo.toLowerCase()!=='leanprover-community/mathlib4'||p?.merged_at||p.state!=='closed'||p.base?.ref!=='master')return null;
 const commit=history?.get(p.number),marker=/^\[Merged by Bors\]\s*-/.test(p.title??'');
 if(!commit)return marker?{unresolved:true}:null;
 const closed=Date.parse(p.closed_at),when=Date.parse(commit.at);
 if(!Number.isFinite(closed)||!Number.isFinite(when)||when>Date.parse(observedAt)||Math.abs(when-closed)>7*day||strip(p.title)!==commit.title)return {unresolved:true};
 return {commit:commit.commit,at:commit.at,method:'bors-canonical-history'};
}
