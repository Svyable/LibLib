// SPDX-License-Identifier: 0BSD
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const sha=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
const count=n=>Number.isSafeInteger(n)&&n>=0;
const slug=s=>typeof s==='string'&&/^[\w.-]+\/[\w.-]+$/.test(s);
const pinnedRows=new Map([["1497821754",["pj-mathematician/square-packing-proofs",991884]],["1483104018",["Stratum-Research-Group/0.LeanMathlibs_proofed",456413]],["1509081181",["formal-math-library/quantum-topology",356344]],["1482109482",["humanfia/math",337101]],["1407950271",["openai/math",256817]],["1448190459",["eth-sri/leanlean-october",245501]],["1441175147",["dbccpage/omega_codex",230280]],["1435758206",["AxiomMath/CFSG",228491]],["1471973920",["lefttosolve2/open-math-agents",223130]],["1496431352",["mizar/openai-math",211641]]]);
const timestamp=s=>typeof s==='string'&&Number.isFinite(Date.parse(s));
export function summarize(d){
 check(d?.schema===1,'Unsupported cohort schema.');
 check(d.provider?.source==='https://gigalean.org/api/growth_timeline.json'&&d.provider.snapshot==='2026-12-30T01:37:49Z'&&d.provider.denominator===11999669&&d.provider.metric==='reported indexed .lean paths','Provider denominator and date must stay pinned.');
 check(sha(d.native?.commit)&&sha(d.native.registryBlob)&&sha(d.native.censusBlob),'Native evidence pins missing.');
 check(d.rankPolicy==='Evidence only; no registry admission, score, author credit, or rank mutation.','Ranking must remain separate.');
 check(Array.isArray(d.records)&&d.records.length===10,'Expected ten selected repositories.');
 const ids=new Set(),repos=new Set(),blobs=new Set(),paths=new Set(),buckets=new Map();
 let total=0,tracked=0,surveyed=0,observedPaths=0,rootListings=0;
 for(const r of d.records){
  check(slug(r.repo)&&typeof r.githubId==='string'&&/^[1-9]\d*$/.test(r.githubId)&&!ids.has(r.githubId)&&!repos.has(r.repo.toLowerCase()),'Duplicate or invalid repository identity.');
  const pin=pinnedRows.get(r.githubId);check(pin?.[0]===r.repo&&pin?.[1]===r.reportedPaths,'Provider row identity or count differs from pinned observation.');
  ids.add(r.githubId);repos.add(r.repo.toLowerCase());
  check(count(r.reportedPaths)&&r.reportedPaths>0&&typeof r.providerExactGitHistory==='boolean','Invalid reported metric.');
  const m=r.metadata;
  check(m?.githubId===r.githubId&&sha(m.head)&&sha(m.tree)&&typeof m.defaultBranch==='string'&&m.defaultBranch.length>0&&m.public===true&&m.archived===false&&typeof m.fork==='boolean'&&timestamp(m.observedAt),'Metadata not observed at a pinned source.');
  check(m.license===null||typeof m.license==='string','Unclear license field.');
  check(typeof r.tracked==='boolean'&&typeof r.surveyed==='boolean'&&r.dynamicDiscovery===null,'Discovery coverage not checked.');
  check(r.uniqueBlobs===null&&r.verifiedDeclarations===null&&r.independentAdoptions===null,'Full-cohort unknowns may not be promoted to zero or verified.');
  check(Array.isArray(r.samples)&&r.samples.length>0&&r.samples.some(s=>s.directory===''),'Missing bounded metadata sample.');
  const dirs=new Set();
  for(const s of r.samples){
   check(typeof s.directory==='string'&&!dirs.has(s.directory)&&count(s.listingCount)&&Array.isArray(s.paths)&&s.paths.length<=3&&s.paths.length<=s.listingCount,'Bad directory sample.');
   dirs.add(s.directory);if(s.directory==='')rootListings++;
   for(const p of s.paths){
    check(typeof p.path==='string'&&p.path.endsWith('.lean')&&!p.path.includes('..')&&sha(p.blob)&&count(p.size),'Invalid source blob sample.');
    const parts=p.path.split('/');check(parts.slice(0,-1).join('/')===s.directory,'Path outside sampled directory.');
    const key=r.githubId+':'+p.path;check(!paths.has(key),'Duplicate sampled path.');paths.add(key);
    blobs.add(p.blob);observedPaths++;if(!buckets.has(p.blob))buckets.set(p.blob,[]);buckets.get(p.blob).push({repo:r.repo,head:m.head,path:p.path});
   }
  }
  total+=r.reportedPaths;tracked+=Number(r.tracked);surveyed+=Number(r.surveyed);
 }
 check(total===3537602&&total<=d.provider.denominator&&tracked===2&&surveyed===5&&rootListings===10,'Cohort totals differ from recorded observations.');
 return {total,denominator:d.provider.denominator,other:d.provider.denominator-total,tracked,surveyed,observedPaths,observedBlobs:blobs.size,repeatedPaths:observedPaths-blobs.size,duplicateGroups:[...buckets].filter(([,rows])=>rows.length>1).map(([blob,rows])=>({blob,rows}))};
}
export function selectRows(d,query='',filter='all'){
 const q=query.trim().toLowerCase();
 const filters={all:()=>true,tracked:r=>r.tracked,untracked:r=>!r.tracked,surveyed:r=>r.surveyed,unsurveyed:r=>!r.surveyed,sampled:r=>r.samples.some(s=>s.paths.length>0),fork:r=>r.metadata.fork};
 if(!Object.hasOwn(filters,filter))throw Error('Unknown filter.');
 return d.records.filter(r=>filters[filter](r)&&(!q||r.repo.toLowerCase().includes(q)||r.githubId.includes(q))).sort((a,b)=>b.reportedPaths-a.reportedPaths);
}
