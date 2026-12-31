// SPDX-License-Identifier: 0BSD
// Bounded adapter, not an independent proof checker or a ranking signal.
const need=(condition,message)=>{if(!condition)throw new Error(message)};
const sha=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
const path=x=>typeof x==='string'&&x.length<=400&&!x.split('/').some(s=>!s||s==='.'||s==='..')&&!/[\\\u0000-\u001f?#]/.test(x);
const repo=x=>typeof x==='string'&&/^[\w.-]+\/[\w.-]+$/.test(x)&&!x.split('/').some(s=>s==='.'||s==='..');
const pin=p=>p&&repo(p.repo)&&sha(p.revision)&&sha(p.blob)&&path(p.path);
const qualified=x=>typeof x==='string'&&x.length<=400&&/^[\p{L}_][\p{L}\p{N}_'.!?]*$/u.test(x);
const key=p=>[p.repo.toLowerCase(),p.revision,p.path,p.blob].join('\0');
export const pinKey=key;
const declarationKey=p=>[key(p),p.name,p.line].join('\0');
const sameRev=(a,b)=>a.repo.toLowerCase()===b.repo.toLowerCase()&&a.revision===b.revision;
const line=n=>Number.isSafeInteger(n)&&n>0;
const loc=p=>pin(p)&&qualified(p.name)&&line(p.line)&&line(p.end)&&p.end>=p.line&&p.end-p.line<40;
function readPinned(p,read){
  need(pin(p),'Invalid source pin');
  const f=read(p);
  need(f&&f.sha===p.blob&&typeof f.content==='string','Missing source or changed blob');
  return f.content;
}
function header(p,source){
  need(loc(p),'Invalid declaration location');
  const h=source.split('\n').slice(p.line-1,p.end).join('\n');
  need(h.startsWith('theorem '+p.name.split('.').at(-1)+' ')&&h.endsWith(':= by'),'Header mismatch');
  return h;
}
export function resolveFormalPaper(data,read){
  const p=data?.paper;
  need(data?.schema===1&&p&&/^arXiv:\d{4}\.\d{4,5}v[1-9]\d*$/.test(p.id),'Versioned paper identity required');
  need(p.sourceURL==='https://arxiv.org/abs/'+p.id.slice(6),'Paper source ID mismatch');
  const root='arxiv/'+p.id.slice(6).split('v')[0]+'/';
  // This pilot handles one sharded arXiv package, not every repository layout.
  need([p.manifest,p.notes,p.lock,p.toolchain,p.declaration].every(x=>pin(x)&&sameRev(x,p.manifest)&&x.path.startsWith(root)),'Paper package pin mismatch');
  need(p.manifest.path===root+'formalization.yaml'&&p.lock.path===root+'lake-manifest.json'&&p.toolchain.path===root+'lean-toolchain'&&p.notes.path===root+'README.md','Unexpected package metadata path');
  const m=readPinned(p.manifest,read),notes=readPinned(p.notes,read);
  need(m.includes('id: "'+p.sourceURL+'"')&&notes.includes(p.sourceURL),'Paper manifest/source mismatch');
  // This deliberately narrow metadata check is against the exact observed YAML bytes;
  // general ingestion requires a safe YAML parser, not this fixture's line checks.
  need(p.authors.length===2&&p.authors.every(a=>m.includes('- "'+a+'"'))&&m.includes('- "'+p.formalizer+'"'),'Author/provenance mismatch');
  need(m.includes('license: "'+p.sourceLicense+'"')&&m.includes('license: "'+p.formalizationLicense+'"')&&m.includes('author_endorsement: "'+p.authorEndorsement+'"'),'License/endorsement mismatch');
  need(p.report.scope==='paper'&&p.report.independentReplay==='not-observed'&&p.report.review==='agent-reviewed'&&m.includes('status: "agent-reviewed"')&&p.report.sorryCount===0&&m.includes('sorry_count: 0')&&JSON.stringify(p.report.axioms)===JSON.stringify(['propext','Classical.choice','Quot.sound'])&&p.report.axioms.every(a=>m.includes('- "'+a+'"')),'Unjustified proof status');
  const source=readPinned(p.declaration,read),donor=readPinned(p.premise,read);
  need(readPinned(p.toolchain,read).trim()===p.version,'Toolchain mismatch');
  const lock=JSON.parse(readPinned(p.lock,read)),pkg=lock.packages.filter(a=>a.name===p.invocation.package);
  need(pkg.length===1&&pkg[0].url.replace(/\.git$/,'')==='https://github.com/'+p.premise.repo&&pkg[0].rev===p.premise.revision,'Donor lock mismatch');
  const ch=header(p.declaration,source),dh=header(p.premise,donor);
  const lines=source.split('\n'),use=p.invocation;
  const firstNext=lines.findIndex((s,i)=>i>=p.declaration.end&&/^(?:private )?(?:theorem|lemma|def) /.test(s));
  need(line(use.line)&&use.line>p.declaration.end&&(firstNext<0||use.line<=firstNext)&&use.text===p.premise.name.replace(/^PaperLib\./,'')&&lines[use.line-1]?.trim().startsWith(use.text+' '),'Not the inspected proof occurrence');
  need(use.relation==='source-use'&&use.actorRelation==='same-reported-organization'&&use.independentAdoption===false,'Unsupported adoption claim');
  return {paper:{id:p.id,url:p.sourceURL,correspondence:p.correspondence,authors:p.authors,formalizer:p.formalizer},nodes:[{...p.declaration,header:ch},{...p.premise,header:dh}],edge:{relation:'source-use',from:declarationKey(p.declaration),to:declarationKey(p.premise),line:use.line,lock:key(p.lock),independentAdoption:false},proofStatus:'publisher-reported',kernelReplay:'not-observed'};
}
// Normalize a documented get_annotated_tactic tuple. No live dataset rows,
// provider proof status, closed-term dependencies, or adoption are inferred.
export function normalizeDojoTactic(input){
  need(Array.isArray(input)&&input.length===2&&typeof input[0]==='string'&&input[0].length<=20000&&Array.isArray(input[1])&&input[1].length<=200,'Invalid tactic tuple');
  const tags=[...input[0].matchAll(/<a>([^<>]+)<\/a>/g)];
  need(tags.length===input[1].length&&!/<\/?a>/.test(input[0].replace(/<a>[^<>]+<\/a>/g,'')),'Annotation cardinality mismatch');
  const pos=x=>Array.isArray(x)&&x.length===2&&line(x[0])&&Number.isSafeInteger(x[1])&&x[1]>=0;
  return input[1].map((v,i)=>{
    need(v&&qualified(v.full_name)&&path(v.def_path)&&pos(v.def_pos)&&pos(v.def_end_pos)&&(v.def_end_pos[0]>v.def_pos[0]||(v.def_end_pos[0]===v.def_pos[0]&&v.def_end_pos[1]>=v.def_pos[1])),'Invalid premise location');
    return {surface:tags[i][1],name:v.full_name,path:v.def_path,start:v.def_pos,end:v.def_end_pos,kind:'elaborator-occurrence',closure:'not-established',sourcePin:'unresolved',adoption:'not-established'};
  });
}
export function resolveSyntheticDojo(data){
  const d=data?.dojo;
  need(d&&d.dataset.status==='unavailable'&&d.dataset.observedRows===0&&d.dataset.license==='not-verified'&&d.fixture.synthetic===true,'No observed dataset evidence');
  return {datasetStatus:'unavailable',observedRows:0,synthetic:true,occurrences:normalizeDojoTactic(d.fixture.tactic)};
}
