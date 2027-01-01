// SPDX-License-Identifier: 0BSD
// Select bounded next observations from the tracked registry, not every discovery candidate.
const priority=["matheconlib/matheconlib","leanprover-community/mathlib4","leanprover-community/physlib","google-deepmind/formal-conjectures","formalchem/formalchem","leanprover/cslib"];
const key=slug=>slug.toLowerCase();
const validSlug=s=>typeof s==="string"&&/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(s);
export function planActivity(registry,checkpoints,{maxRepos=1,maxRequests=20,initialSince,at=new Date().toISOString(),limits={maxWorks:3,maxPages:1,pageSize:8,maxRequests:20}}={}){
 if(!Array.isArray(registry?.libraries)||!Array.isArray(checkpoints)||!Number.isInteger(maxRepos)||maxRepos<1||maxRepos>6||!Number.isInteger(maxRequests)||maxRequests<1||!Number.isInteger(limits.maxRequests)||limits.maxRequests<1||!Number.isFinite(Date.parse(initialSince))||!Number.isFinite(Date.parse(at)))throw Error("Invalid scope plan");
 const bySlug=new Map();
 for(const row of registry.libraries){if(!validSlug(row.repo))throw Error("Invalid tracked slug");if(!bySlug.has(key(row.repo)))bySlug.set(key(row.repo),row.repo)}
 const p=new Map();
 for(const c of checkpoints){
  const slug=c?.repository?.slug;
  if(!validSlug(slug)||p.has(key(slug))||!Number.isSafeInteger(c.repository.id)||c.repository.id<1||!Array.isArray(c.runs))throw Error("Invalid or duplicate checkpoint");
  const last=c.runs.at(-1);
  let complete=null,previous=null;
  for(const run of c.runs){if(!Number.isFinite(Date.parse(run.at))||typeof run.complete!=="boolean"||(previous!==null&&Date.parse(run.at)<=Date.parse(previous)))throw Error("Bad checkpoint date/order");previous=run.at;if(run.complete)complete=run.at}
  if(c.watermark!==complete)throw Error("Checkpoint watermark differs from latest complete scope");
  p.set(key(slug),{last:last?.at??null,watermark:c.watermark,repositoryId:c.repository.id});
 }
 const rank=slug=>priority.indexOf(slug)<0?priority.length:priority.indexOf(slug);
 // First visit tracked priority libraries, then the remaining inventory; after first sweep,
 // least recently attempted gets the next slot, even if the last run was partial.
 const sorted=[...bySlug].sort(([a],[b])=>{
  const x=p.get(a)?.last,y=p.get(b)?.last;
  return Number(!!x)-Number(!!y)||(x&&y?Date.parse(x)-Date.parse(y):0)||rank(a)-rank(b)||a.localeCompare(b)
 });
 const plans=sorted.slice(0,Math.min(maxRepos,Math.floor(maxRequests/limits.maxRequests))).map(([slug,repoSlug])=>({repoSlug,repositoryId:p.get(slug)?.repositoryId??null,priorWatermark:p.get(slug)?.watermark??null,initialSince,at,limits:{...limits}}));
 return {schemaVersion:1,at,scope:"Curated tracked registry only; unvisited libraries have unknown activity.",tracked:bySlug.size,visited:[...bySlug.keys()].filter(s=>p.get(s)?.last).length,plans,totalRequestCap:plans.length*limits.maxRequests};
}
