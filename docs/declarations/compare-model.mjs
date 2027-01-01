// SPDX-License-Identifier: 0BSD
// Bounded, read-only exact-name comparison. No corpus mirror, scoring or author inference.
import {API,readAPI,sourceLink,exactDeclaration} from './model.mjs';
const need=(ok,msg)=>{if(!ok)throw Error(msg)};
const sha=x=>typeof x==='string'&&/^[0-9a-f]{40}$/.test(x);
const pos=x=>Number.isSafeInteger(x)&&x>0;
const safeRepo=x=>typeof x==='string'&&/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(x)&&x.split('/').every(s=>!['.','..'].includes(s));
const safeName=x=>typeof x==='string'&&x.length<=200&&/^[\p{L}_][\p{L}\p{N}_'!?₀-₉]*([.][\p{L}_][\p{L}\p{N}_'!?₀-₉]*)*$/u.test(x);
const shaOrEmpty=x=>!x||sha(x);
const snapshot=x=>typeof x==='string'&&x.length>0&&x.length<=256;
const toolchainVersion=x=>typeof x==='string'?x.replace(/^leanprover\/lean4:v/,'').replace(/^v/,''):'';
export function matchName(name,q){return safeName(name)&&safeName(q)&&(q.includes('.')?name===q:name.split('.').at(-1)===q);}
export function parseComparison({q='',repos='',commit='',leanVersion=''}={}){
 q=q.trim();commit=commit.trim();leanVersion=leanVersion.trim();
 const list=Array.isArray(repos)?repos:repos.trim()?repos.split(',').map(s=>s.trim()):[];
 need(safeName(q),'Enter an exact Lean declaration name or terminal identifier (plain dotted names).');
 need(list.length<=4&&list.every(safeRepo)&&new Set(list.map(x=>x.toLowerCase())).size===list.length,'Use at most four distinct owner/repo scopes.');
 need(shaOrEmpty(commit)&&(!commit||list.length===1),'A complete 40-character commit pin requires exactly one repository.');
 need(!leanVersion||/^4\.\d+\.\d+(?:-[A-Za-z0-9.-]+)?$/.test(leanVersion),'Enter a Lean 4 version such as 4.36.0.');
 return {q,repos:list,commit,leanVersion};
}
const key=x=>[x.repo.toLowerCase(),x.head_sha,x.path,x.line,x.name].join('\u0000');
export function comparisonURL(filter,repo,limit,pin=''){
 const u=new URL(API+'/api/v1/typesearch');
 const params={q:'"'+filter.q+'"',repo,commit_sha:filter.commit,lean_version:filter.leanVersion,snapshot_id:pin,include_upstream:'false',exclude_private:'true',sorry_free:'false',limit:String(limit)};
 for(const [k,v] of Object.entries(params))if(v)u.searchParams.set(k,v);
 return u;
}
export function normalizeComparison(data,{filter,repo='',limit=100,pin=''}){
 need(data&&Array.isArray(data.hits)&&data.hits.length<=limit&&snapshot(data.snapshot_id),'Invalid or excessive provider response.');
 need(!pin||data.snapshot_id===pin,'Provider snapshot changed; do not combine different snapshots.');
 const hits=[];let omitted=0,related=0;
 for(const x of data.hits){
  if(!x||!safeName(x.name)||!matchName(x.name,filter.q)){related++;continue;}
  if(x.source!=='gigalean_decls'||x.is_private===true||x.pinned!==true||typeof x.kind!=='string'||(x.type_sig!=null&&typeof x.type_sig!=='string')||!safeRepo(x.repo)||!sha(x.head_sha)||!pos(x.line)||typeof x.decl_id!=='string'||!x.decl_id||x.decl_id.length>4096||(repo&&x.repo.toLowerCase()!==repo.toLowerCase())||(filter.commit&&x.head_sha!==filter.commit)||(x.snapshot_id&&x.snapshot_id!==data.snapshot_id)){omitted++;continue;}
  const reported=toolchainVersion(x.lean_toolchain);
  if(filter.leanVersion&&reported&&reported!==filter.leanVersion){omitted++;continue;}
  try{hits.push({...x,url:sourceLink(x),snapshot_id:data.snapshot_id,versionConfirmed:!filter.leanVersion||reported===filter.leanVersion});}catch{omitted++;}
 }
 const count=Number.isSafeInteger(data.count)&&data.count>=0?data.count:null;
 return {hits,omitted,related,repo:repo||'All indexed repositories',snapshot:data.snapshot_id,returned:data.hits.length,providerCount:count,limit,capped:data.hits.length>=limit||(count!==null&&count>data.hits.length),indexedAt:data.index_stats?.built_at_utc??null};
}
export function groupMatches(rows){
 const map=new Map(),seen=new Map();
 for(const r of rows){
  const id=key(r),old=seen.get(id);
  if(old){need(old.decl_id===r.decl_id&&old.kind===r.kind&&old.type_sig===r.type_sig,'Conflicting duplicate source identity; search again.');continue;}
  seen.set(id,r);
  if(!map.has(r.name))map.set(r.name,[]);
  map.get(r.name).push(r);
 }
 return [...map].sort(([a],[b])=>a.localeCompare(b)).map(([name,hits])=>({name,hits,repositories:new Set(hits.map(h=>h.repo.toLowerCase())).size}));
}
// Four explicit repository scopes at most, 100 provider rows total. Every response
// after the first must use its exact serving snapshot. No partial mixed results on error.
export async function compareDeclarations(input,opts={}){
 const filter=parseComparison(input),scopes=filter.repos.length?filter.repos:[''],limit=Math.floor(100/scopes.length),responses=[];
 let pin='';
 for(const repo of scopes){
  const data=await readAPI(comparisonURL(filter,repo,limit,pin),opts);
  const result=normalizeComparison(data,{filter,repo,limit,pin});
  pin=result.snapshot;responses.push(result);
 }
 return {snapshot:pin,responses,groups:groupMatches(responses.flatMap(r=>r.hits)),query:filter.q};
}
export async function loadExactHeader(hit,opts={}){return exactDeclaration(hit,opts);}
export function fixtureLinks(row){
 const pinned=sourceLink({repo:row.repo,head_sha:row.commit,path:row.path,line:row.line});
 const base='https://github.com/'+row.repo+'/blob/'+row.commit+'/';
 return {source:pinned+'-L'+row.end,imports:base+row.path.split('/').map(encodeURIComponent).join('/')+'#L1',license:base+'LICENSE',toolchain:base+'lean-toolchain'};
}
export function validateFixture(d){
 need(d&&d.schema===1&&Number.isFinite(Date.parse(d.observedAt))&&typeof d.scope==='string'&&Array.isArray(d.rows)&&d.rows.length<=30,'Invalid selected source fixture.');
 const seen=new Set();
 for(const r of d.rows){
  need(safeRepo(r.repo)&&pos(r.repositoryId)&&sha(r.commit)&&sha(r.blob)&&sha(r.toolchainBlob)&&sha(r.licenseBlob)&&safeName(r.name)&&pos(r.line)&&pos(r.end)&&r.end>=r.line&&r.end-r.line<=30&&r.kind==='theorem'&&r.license==='Apache-2.0'&&typeof r.header==='string'&&r.header.length<5000&&r.header.startsWith('theorem ')&&typeof r.namespace==='string'&&typeof r.leanToolchain==='string'&&typeof r.distinction==='string'&&Array.isArray(r.imports)&&r.imports.every(i=>pos(i.line)&&typeof i.text==='string'&&i.text.startsWith('import ')),'Invalid selected source receipt.');
  const id=[r.repositoryId,r.commit,r.path,r.line].join(':');need(!seen.has(id),'Duplicate selected source receipt.');seen.add(id);fixtureLinks(r);
 }
 return d;
}
export function fixtureMatches(d,q){validateFixture(d);return d.rows.filter(r=>matchName(r.name,q));}
