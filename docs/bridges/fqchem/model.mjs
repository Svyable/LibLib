// SPDX-License-Identifier: 0BSD
// Public FQChem atlas interop. Dependency edges and paper mappings are distinct evidence.
import {sourceLink} from '../../declarations/model.mjs';
export const RELATIONS=Object.freeze({
 'paper-result':'Paper result',specialization:'Special case',derived:'Derived result',
 supporting:'Supporting lemma','source-note':'Source cited · comparison pending'
});
const pin=/^[a-f0-9]{40}$/;
const check=(ok,m)=>{if(!ok)throw Error('FQChem interop: '+m)};
const unique=xs=>new Set(xs).size===xs.length;
const only=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).every(k=>ks.includes(k));
function pinned(p){return typeof p==='string'&&pin.test(p)}
function paperURL(u){return typeof u==='string'&&/^https:\/\/(?:doi\.org|arxiv\.org)\/[A-Za-z0-9_.\/()-]+$/.test(u)}
export function parseGraph(text){
 // Never evaluate publisher JavaScript. Exact JSON envelope only.
 const match=text.match(/^addTheoremGraph\((\[[\s\S]*\])\);\s*$/);
 check(match,'graph envelope');
 const rows=JSON.parse(match[1]);
 check(Array.isArray(rows)&&rows.length>0&&rows.length<20000,'graph count');
 for(const n of rows){
  check(typeof n.name==='string'&&typeof n.module==='string'&&typeof n.url==='string'&&typeof n.private==='boolean'&&typeof n.external==='boolean'&&Array.isArray(n.deps),'malformed source node');
  check(n.deps.every(e=>Array.isArray(e)&&e.length===2&&Number.isInteger(e[0])&&e[0]>=0&&e[0]<rows.length&&['direct','via'].includes(e[1]))&&unique(n.deps.map(e=>e[0])),'invalid dependency endpoint or relation');
 }
 return rows;
}
export function parseLiterature(text){
 const match=text.match(/^const atlasLiterature = (\{[\s\S]*\});\s*$/);
 check(match,'literature envelope');
 const lit=JSON.parse(match[1]);
 check(lit.papers&&Array.isArray(lit.groups)&&lit.byNode&&Array.isArray(lit.targets),'literature shape');
 return lit;
}
export function reviewLabel(relation){
 check(Object.hasOwn(RELATIONS,relation),'unknown paper mapping');
 return relation==='source-note'?'Citation only — comparison pending':'Donor-reviewed mapping — not independent review';
}
export function nodeURL(n){return sourceLink({repo:n.source.repo,head_sha:n.source.revision,path:n.source.path,line:n.source.line})}
export function atlasURL(n){return 'https://fqchem.matterlab.ca/#'+encodeURI(n.module+'/'+n.name)}
export function classifyEdge(e,nodes){
 const a=nodes.find(n=>n.id===e.from),b=nodes.find(n=>n.id===e.to);
 check(a&&b&&a.id!==b.id&&!b.external&&['direct','via'].includes(e.kind),'edge endpoints');
 return {label:e.kind==='direct'?'Direct constant reference':'Through local definitions/helpers',
   boundary:a.source.repo!==b.source.repo?'External prerequisite':'Same-repository dependency',
   independentAdoption:false};
}
const checkedSourceBlobs={
  "the-matter-lab/fqchem|a4e0da36f74e29b52dd3681a57dc1938bb3d0b36|FQChem/StatePrep/VariationalOptimization/VariationalMonteCarlo.lean": "3c4b51c27490ab2addbb38300deae0529a179173",
  "the-matter-lab/fqchem|a4e0da36f74e29b52dd3681a57dc1938bb3d0b36|FQChem/StatePrep/VariationalOptimization/RayleighRitz.lean": "1afb9b1516964d84b74488760adf858151a06273",
  "the-matter-lab/fqchem|a4e0da36f74e29b52dd3681a57dc1938bb3d0b36|FQChem/Properties/ResponseAndEstimation/BellConfidence.lean": "1eb4ae674f7b26a36ac0010b687be01d18b3ca28",
  "the-matter-lab/fqchem|a4e0da36f74e29b52dd3681a57dc1938bb3d0b36|FQChem/Complexity/AaronsonAmbainis.lean": "312e2a4f476f3138814bdc88ae4c73e149655b2d",
  "physical-superintelligence/aaronson-ambainis|2a6ceaef872ae993708950f951989134084b851a|AaronsonAmbainis/Main.lean": "11f60d9c92933286153ef954c06eaf84cfc3ad48",
  "the-matter-lab/fqchem|a4e0da36f74e29b52dd3681a57dc1938bb3d0b36|FQChem/Unproven/AtomicEnergy.lean": "8770618b281c5faa44aa7c59f726826b0b3e0662"
};
const artifactBlobs={
  "library": "90dd31108804b140a964cb0fa73a07b798db5577",
  "integration": "2aa1dca49cde0b64b33f4a6eb658580336db8354",
  "literature": "4c2fb8258c3acf6b312d58cee3fed17708ecef34",
  "paperIndex": "bbcde37bcfd5f136785df3fb6795728d3a3c0592",
  "axioms": "9afc29f89245fdb129bbba4d6c547a1a37205c4f"
};
function checkSource(s,provider,external=false){
 check(only(s,['repo','revision','path','line','blob'])&&pinned(s.blob)&&pinned(s.revision)&&Number.isSafeInteger(s.line)&&s.line>0,'unpinned source');
 if(!external)check(s.repo===provider.repo&&s.revision===provider.sourceRevision,'stale local source pin');
 else check(s.repo!==provider.repo,'external identity mismatch');
 check(checkedSourceBlobs[[s.repo,s.revision,s.path].join('|')]===s.blob,'source blob mismatch');
 sourceLink({repo:s.repo,head_sha:s.revision,path:s.path,line:s.line});
}
const expectedSource='a4e0da36f74e29b52dd3681a57dc1938bb3d0b36',expectedAtlas='c4cd5da0ea3b5332bff82a7fba5351adfe1f6103';
export function validate(d){
 check(only(d,['schemaVersion','scope','provider','corpus','nodes','edges','papers','targets'])&&d.schemaVersion===1&&d.scope==='Discovery only; donor-reported atlas extraction and literature mappings, no independent adoption or rank','schema');
 const p=d.provider;
 check(only(p,['repo','author','sourceRevision','atlasRevision','license','files','guide','licenseBlob','run','proofJobs','publicationJob','paperCoverageJob','toolchains','reportedAxioms']),'unexpected provider claim');
 check(p.repo==='the-matter-lab/fqchem'&&p.sourceRevision===expectedSource&&p.atlasRevision===expectedAtlas&&p.license==='Apache-2.0'&&p.run===50103509718,'provider pin');
 check(Object.keys(p.files).length===Object.keys(artifactBlobs).length&&Object.entries(p.files).every(([k,f])=>only(f,['path','blob'])&&artifactBlobs[k]===f.blob&&/^docs\/theorems\/[a-z.-]+$/.test(f.path)),'artifact pins');
 check(p.paperCoverageJob.status==='skipped'&&p.reportedAxioms.join(',')==='propext,Classical.choice,Quot.sound','audit scope');
 const c=d.corpus;
 check(c.library.nodes===1420&&c.integration.nodes===787&&c.uniqueMappedDeclarations===2199&&c.distinctPublications===115&&c.publishedIncomplete===6&&c.literatureHypotheses===3&&c.sourceCitationOnly===0,'separate corpus counts');
 check(Array.isArray(d.nodes)&&d.nodes.length>0&&d.nodes.length<=100&&unique(d.nodes.map(n=>n.id)),'sample node identity');
 check(Object.entries(d.papers).every(([url,x])=>paperURL(url)&&only(x,['title','authors','url'])&&x.url===url&&typeof x.title==='string'&&typeof x.authors==='string'),'paper record');
 for(const n of d.nodes){
  check(only(n,['id','index','module','name','private','external','source','relation','papers','group','dependencyCount','summary'])&&n.id==='library-'+n.index&&Number.isInteger(n.index)&&n.index>=0&&n.index<c.library.nodes&&typeof n.module==='string'&&typeof n.name==='string'&&typeof n.summary==='string'&&typeof n.private==='boolean'&&typeof n.external==='boolean'&&Number.isInteger(n.dependencyCount)&&n.dependencyCount>=0&&Number.isInteger(n.group),'sample node shape');
  checkSource(n.source,p,n.external);
  check(Object.hasOwn(RELATIONS,n.relation)&&Array.isArray(n.papers)&&n.papers.length>0&&n.papers.every(x=>Object.hasOwn(d.papers,x)),'paper relation');
 }
 check(Array.isArray(d.edges)&&unique(d.edges.map(e=>e.from+'|'+e.to)),'duplicate edge');
 for(const e of d.edges){check(only(e,['from','to','kind','graph'])&&e.graph==='library','edge shape');classifyEdge(e,d.nodes);}
 for(const n of d.nodes)check(d.edges.filter(e=>e.to===n.id).length<=n.dependencyCount,'sample exceeds source graph');
 check(Array.isArray(d.targets)&&unique(d.targets.map(t=>t.id)),'open target identity');
 for(const t of d.targets){
  check(only(t,['id','title','kind','papers','locator','statement','source','summary'])&&/^[a-z0-9-]+$/.test(t.id)&&['literature-hypothesis','published-incomplete-formalization'].includes(t.kind)&&typeof t.title==='string'&&typeof t.locator==='string'&&typeof t.summary==='string'&&Array.isArray(t.papers)&&t.papers.length>0&&t.papers.every(x=>Object.hasOwn(d.papers,x)),'open claim shape');
  check(!d.nodes.some(n=>n.id===t.id||n.name===t.statement),'open claim promoted to theorem');
  check((t.statement===null)===(t.source===null),'statement without source');
  if(t.source)checkSource(t.source,p);
 }
 return d;
}
// For offline source audits: selected edges are the entire induced subset of exact graph entries.
// The raw graph's direct/via labels are preserved. No new edge is inferred from paper similarity.
export function checkSampleAgainstGraph(d,graph,literature){
 validate(d);
 const ids=new Map(d.nodes.map(n=>[n.index,n.id]));
 const want=[];
 for(const n of d.nodes){
  const src=graph[n.index];check(src&&src.name===n.name&&src.module===n.module&&src.external===n.external&&src.private===n.private&&src.deps.length===n.dependencyCount,'graph node mismatch');
  const group=literature.byNode[src.module+'/'+src.name],r=literature.groups[group];
  check(group===n.group&&r?.relation===n.relation&&JSON.stringify(r.papers)===JSON.stringify(n.papers),'paper mapping mismatch');
  const expectedURL=n.external?nodeURL(n):'../../'+n.source.path+'#L'+n.source.line;
  check(src.url===expectedURL,'source location mismatch');
  for(const [i,k] of src.deps)if(ids.has(i))want.push(ids.get(i)+'|'+n.id+'|'+k);
 }
 check(JSON.stringify(want.sort())===JSON.stringify(d.edges.map(e=>e.from+'|'+e.to+'|'+e.kind).sort()),'edge mismatch');
 for(const [url,p] of Object.entries(d.papers))check(literature.papers[url]?.title===p.title&&literature.papers[url]?.authors===p.authors,'paper identity mismatch');
 for(const t of d.targets){const raw=literature.targets.find(x=>x.id===t.id);
  check(raw&&raw.title===t.title&&raw.status===(t.kind==='literature-hypothesis'?'hypothesis':'published')&&JSON.stringify(raw.papers)===JSON.stringify(t.papers)&&(raw.statement??null)===t.statement,'red target mismatch');
  if(t.source)check(raw.statementUrl===sourceLink({repo:t.source.repo,head_sha:t.source.revision,path:t.source.path,line:t.source.line}),'red source mismatch');
 }
 return {nodes:d.nodes.length,edges:d.edges.length,targets:d.targets.length};
}
