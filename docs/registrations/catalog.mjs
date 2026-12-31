// SPDX-License-Identifier: 0BSD
// Public Palomar CC0 current-results catalog; no OAuth, identities, or rank joins.
export const API='https://data.palomar-registry.org/api/v1/results';
export const PROTOCOL='https://palomar-registry.org/llms.txt';
export const LIMIT=400, MAX_BYTES=12*1024*1024;
const idOK=s=>typeof s==='string'&&/^PALOMAR-\d{4}-\d{2}-\d{2}-\d{6}$/.test(s);
const sha=(s,n)=>typeof s==='string'&&s.length===n&&/^[a-f0-9]+$/.test(s);
const repoOK=s=>typeof s==='string'&&/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(s)&&!s.toLowerCase().startsWith('palomararchive/')&&!s.split('/').some(x=>x==='.'||x==='..');
const positive=n=>Number.isSafeInteger(n)&&n>0;
const count=n=>Number.isSafeInteger(n)&&n>=0;
const str=s=>typeof s==='string';
const requireThat=(b,s)=>{if(!b)throw Error(s)};
const textArray=a=>Array.isArray(a)&&a.every(str);
export function projectRow(e){
  requireThat(idOK(e?.id)&&positive(e.version)&&positive(e.versions)&&e.status==='registered','invalid active result');
  requireThat(str(e.title)&&Array.isArray(e.authors)&&e.authors.every(a=>str(a?.name)),'invalid display fields');
  requireThat(e.path==='entries/'+e.id+'-v'+e.version+'.json','unexpected exact record path');
  const source=repoOK(e.source?.repository)&&sha(e.source?.commit,40)?
    {repository:e.source.repository,commit:e.source.commit,
      projectPath:str(e.source.project_path)?e.source.project_path:null}:null;
  const trust=['high','qualified'].includes(e.trust?.level)?e.trust.level:'unknown';
  return {id:e.id,version:e.version,reportedVersions:e.versions,status:'registered',title:e.title,
    authors:e.authors.map(a=>a.name),authorAccountVerification:'not-verified',
    source,publishedAt:str(e.published_at)?e.published_at:null,
    theoremNames:textArray(e.formalization?.theorem_names)?e.formalization.theorem_names:[],
    arxiv:textArray(e.classification?.arxiv)?e.classification.arxiv:[],
    msc:textArray(e.classification?.msc2020)?e.classification.msc2020:[],
    trust,abbreviated:e.abbreviated!==false,sourceOmitted:!source};
}
export function pageIdentity(p){
  requireThat(p?.schema_version===1&&count(p.revision)&&sha(p.release,64)&&count(p.totals?.results)&&count(p.totals?.projects),'invalid registry identity');
  requireThat(Array.isArray(p.entries)&&p.entries.length<=25&&Array.isArray(p.dropped)&&p.dropped.length===0,'incomplete registry page');
  requireThat(p.next===null||(typeof p.next==='string'&&p.next.length<=4096&&p.next.length>0),'invalid cursor');
  return JSON.stringify([p.revision,p.release,p.totals.results,p.totals.projects]);
}
export function validateCatalog(c){
  requireThat(c?.schemaVersion===1&&c.coverage==='complete'&&['current','stale'].includes(c.status)&&
    count(c.revision)&&sha(c.release,64)&&count(c.reportedTotals?.results)&&count(c.reportedTotals?.projects)&&
    positive(c.pages)&&c.pages<=LIMIT&&Number.isFinite(Date.parse(c.fetchedAt))&&Number.isFinite(Date.parse(c.lastAttempt)), 'invalid complete catalog');
  requireThat(Array.isArray(c.entries)&&c.entries.length===c.reportedTotals.results,'catalog count mismatch');
  const ids=new Set();
  for(const e of c.entries){
    requireThat(idOK(e.id)&&!ids.has(e.id)&&positive(e.version)&&positive(e.reportedVersions)&&
      e.status==='registered'&&str(e.title)&&textArray(e.authors)&&textArray(e.theoremNames)&&textArray(e.arxiv)&&textArray(e.msc)&&
      e.authorAccountVerification==='not-verified'&&['high','qualified','unknown'].includes(e.trust)&&typeof e.abbreviated==='boolean'&&
      (e.source===null?e.sourceOmitted===true:repoOK(e.source?.repository)&&sha(e.source?.commit,40)&&e.sourceOmitted===false),'invalid or repeated current record');
    ids.add(e.id);
  }
  return c;
}
export async function collect(fetchPage,{first,now=()=>new Date().toISOString(),maxPages=LIMIT}={}){
  const began=now(), initial=first??await fetchPage(null), pin=pageIdentity(initial);
  requireThat(initial.totals.results<=maxPages*25,'registry exceeds configured coverage budget');
  const rows=[],seen=new Set(),cursors=new Set();let p=initial,pages=0;
  for(;;){
    requireThat(++pages<=maxPages&&pageIdentity(p)===pin,'changed release or page budget exceeded');
    for(const e of p.entries){
      const row=projectRow(e);requireThat(!seen.has(row.id),'duplicate current result ID');seen.add(row.id);rows.push(row);
    }
    requireThat(rows.length<=initial.totals.results,'too many rows');
    if(p.next===null)break;
    requireThat(p.entries.length>0&&!cursors.has(p.next),'cursor loop or empty intermediate page');
    cursors.add(p.next);p=await fetchPage(p.next);
  }
  // Deterministic order independent of provider listing order.
  const desc=(a,b)=>a===b?0:a<b?1:-1;
  rows.sort((a,b)=>desc(String(a.publishedAt??''),String(b.publishedAt??''))||desc(a.id,b.id));
  const catalog=validateCatalog({schemaVersion:1,sourceProtocol:PROTOCOL,sourceURL:API,license:'CC0',
    revision:initial.revision,release:initial.release,reportedTotals:initial.totals,pages,
    coverage:'complete',status:'current',fetchedAt:began,lastAttempt:now(),entries:rows});
  requireThat(new TextEncoder().encode(JSON.stringify(catalog)).length<=MAX_BYTES,'catalog exceeds size budget');
  return catalog;
}
export const sameRelease=(c,p)=>c?.revision===p.revision&&c.release===p.release&&
  c.reportedTotals?.results===p.totals.results&&c.reportedTotals?.projects===p.totals.projects;
export function searchCatalog(rows,q,fold){
  const exact=q.trim().toUpperCase();
  if(idOK(exact))return rows.filter(r=>r.id===exact);
  const terms=fold(q).split(/\s+/).filter(Boolean);
  return rows.filter(r=>terms.every(t=>fold([r.title,...r.authors,r.id,r.source?.repository||'',...(r.theoremNames||[]),
    ...(r.arxiv||[]),...(r.msc||[])].join(' ')).includes(t)));
}
