// SPDX-License-Identifier: 0BSD
// Public, read-only GigaLean REST client. No credentials, corpus mirroring, or proof claims.
export const API='https://api.gigalean.org';
const slug=/^[\w.-]+\/[\w.-]+$/,sha=/^[a-f0-9]{40}$/,kinds=['theorem','lemma','def','abbrev','structure','class','inductive','axiom','opaque','instance'];
const validPath=p=>typeof p==='string'&&p.endsWith('.lean')&&p.split('/').every(s=>s&&s!=='.'&&s!=='..'&&!/[\\\u0000-\u001f]/.test(s));
const positive=n=>Number.isSafeInteger(n)&&n>0;
const guard=(b,m)=>{if(!b)throw new Error(m)};
export function sourceLink(x){guard(slug.test(x.repo)&&sha.test(x.head_sha)&&validPath(x.path),'No immutable GitHub source location');return 'https://github.com/'+x.repo+'/blob/'+x.head_sha+'/'+x.path.split('/').map(encodeURIComponent).join('/')+(positive(x.line)?'#L'+x.line:'')}
export function searchURL({q,repo='',kind='',commit='',sorryFree=true}){
 q=q.trim();repo=repo.trim();commit=commit.trim();
 guard(q&&q.length<=500,'Enter a search query of at most 500 characters');
 guard(!repo||slug.test(repo),'Repository must be owner/name');
 guard(!kind||kinds.includes(kind),'Unknown declaration kind');
 guard(!commit||sha.test(commit),'Pin must be a full 40-character commit SHA');
 const u=new URL(API+'/api/v1/typesearch');
 for(const [k,v] of Object.entries({q,repo,kind,commit_sha:commit,include_upstream:'false',exclude_private:'true',sorry_free:String(sorryFree),limit:'20'}))if(v)u.searchParams.set(k,v);
 return u;
}
export function syntaxStatus(h){
 if(!['file_syntax','indexed_syntax_window'].includes(h.sorry_scan_scope))return 'Syntax scan unavailable';
 return (h.sorry_free===true?'No sorry/admit reported':h.sorry_free===false?'Provider reports sorry/admit':'Syntax status unknown')+' · '+(h.sorry_scan_scope==='file_syntax'?'file syntax':'indexed syntax window');
}
export function normalizeHits(d,{repo='',commit=''}={}){
 guard(d&&Array.isArray(d.hits)&&d.hits.length<=20&&typeof d.snapshot_id==='string','Search response missing snapshot or hits');
 let omitted=0;const hits=[];
 for(const x of d.hits){
  // Never rely on provider URL without a validated pin. Skip out-of-scope or private rows explicitly.
  if(x?.source!=='gigalean_decls'||x.is_private===true||typeof x.name!=='string'||!x.name||typeof x.kind!=='string'||(!slug.test(x.repo))||(repo&&x.repo.toLowerCase()!==repo.toLowerCase())||(commit&&x.head_sha!==commit)||(x.snapshot_id&&x.snapshot_id!==d.snapshot_id)){omitted++;continue}
  try{const url=sourceLink(x);guard(positive(x.line)&&x.pinned===true&&typeof x.decl_id==='string'&&x.decl_id.length<=4096,'Unpinned');hits.push({...x,url,snapshot_id:d.snapshot_id})}catch{omitted++}
 }
 return {hits,omitted,snapshot:d.snapshot_id,count:d.count,indexedAt:d.index_stats?.built_at_utc??null};
}
export function validateDetail(d,h){
 guard(d?.ok===true&&d.pinned===true&&d.decl_id===h.decl_id&&d.name===h.name&&d.repo===h.repo&&d.path===h.path&&d.head_sha===h.head_sha&&d.line===h.line&&d.snapshot_id===h.snapshot_id&&d.header_status==='complete'&&typeof d.source_header==='string'&&d.source_header.length>0,'Exact declaration is stale, mismatched or lacks a complete header; search again');
 return {...d,url:sourceLink(d)};
}
export function validateFile(d,h){
 guard(d?.repo===h.repo&&d.path===h.path&&d.head_sha===h.head_sha&&d.snapshot_id===h.snapshot_id&&Array.isArray(d.declarations)&&d.declarations.length<=20&&typeof d.truncated==='boolean'&&(!d.truncated||typeof d.next_cursor==='string'),'Current module index differs from selected pin; search again');
 return d;
}
export async function readAPI(url,{fetcher=fetch,signal}={}){
 const u=new URL(url);guard(u.origin===API,'Unexpected API origin');
 const timer=new AbortController();const timeout=setTimeout(()=>timer.abort(),20000);
 const stop=()=>timer.abort();signal?.addEventListener('abort',stop,{once:true});
 try{if(signal?.aborted)throw new Error('Cancelled');const r=await fetcher(u,{headers:{Accept:'application/json'},credentials:'omit',redirect:'error',signal:timer.signal});
 if(!r.ok){if(r.status===409)throw new Error('Provider snapshot changed; run the search again.');if(r.status===422)throw new Error('Provider cannot return a confident complete header.');if(r.status===429)throw new Error('Provider rate limit; please wait and retry.');throw new Error('Provider unavailable (HTTP '+r.status+').')}
 const body=await r.text();guard(body.length<=2_000_000,'Provider response exceeded local display budget');return JSON.parse(body);
 }catch(e){if(timer.signal.aborted)throw new Error('Provider request timed out or was cancelled.');throw e}finally{clearTimeout(timeout);signal?.removeEventListener('abort',stop)}
}
export async function searchDeclarations(q,opts={}){const filters={...q,repo:q.repo?.trim()??"",commit:q.commit?.trim()??""};return normalizeHits(await readAPI(searchURL(filters),opts),filters)}
export async function exactDeclaration(h,opts={}){const u=new URL(API+'/api/v1/decl');u.searchParams.set('decl_id',h.decl_id);return validateDetail(await readAPI(u,opts),h)}
export async function moduleHeaders(h,cursor=null,opts={}){const u=new URL(API+'/api/v1/decls');for(const [k,v] of Object.entries({repo:h.repo,path:h.path,max_decls:'20',cursor}))if(v)u.searchParams.set(k,v);return validateFile(await readAPI(u,opts),h)}
export function reuseMatches(pilot,h){return (pilot?.groups??[]).flatMap(g=>g.edges.filter(e=>e.declaration===h.name&&e.definition.repository.toLowerCase()===h.repo.toLowerCase()&&e.definition.path===h.path).map(e=>({client:g.client,edge:e,verification:g.verification,exactPin:e.definition.revision===h.head_sha||e.resolvedDefinition.revision===h.head_sha})))}
