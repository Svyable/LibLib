// SPDX-License-Identifier: 0BSD
// Convert separately pinned source receipts into generic discovery rows.
// No output of these adapters is an activity, proof audit or rank input.
import {summarize,normalizeRepo,exactRecordURL,sourceURL} from "./registrations/model.mjs";
const sha=/^[a-f0-9]{40}$/;
const slug=/^[\w.-]+\/[\w.-]+$/;
const gitPin=(ref,path)=>"https://github.com/"+ref.repo+"/blob/"+ref.revision+"/"+path;
const pilotURL="https://github.com/Svyable/LibLib/blob/main/docs/recon/lean-source-cohort.json";
const continuationURL="https://github.com/Svyable/LibLib/blob/main/docs/recon/lean-source-batch2.json";
const registrationsURL="https://svyable.github.io/LibLib/registrations/";
const sourceKinds={"proof-library":"Proof-library candidate","domain-formalization":"Domain formalization candidate","verification-software":"Verification software","tooling":"Tooling","scientific-computing":"Scientific computing","proof-corpus":"Proof corpus","unknown-lean-source":"Unknown Lean source","research-result-or-corpus":"Research result or corpus candidate","polyglot-source-candidate":"Polyglot source candidate","verification-or-scientific-project":"Verification or scientific project candidate","domain-or-conjecture-project":"Domain or conjecture project candidate","package-or-dependency-candidate":"Package or dependency candidate","tool-or-benchmark":"Tool or benchmark candidate","foundation-or-tool-project":"Foundation or tool project candidate","research-formalization":"Research formalization candidate"};

export function leanSourceFeed(data){
 const continuation=data?.kind==="lean-source-metadata-continuation";
 if(data?.schemaVersion!==1||(!continuation&&data.kind!=="lean-source-metadata-pilot")||!Array.isArray(data.libraries))throw Error("Lean source cohort schema unavailable");
 const cohortURL=continuation?continuationURL:pilotURL,refs=data.sourceRefs,seen=new Set(),numericSeen=new Set(),opaqueSeen=new Set();
 const libraries=data.libraries.map(row=>{
  const key=row.repo?.toLowerCase();
  if(!slug.test(key)||key.startsWith("palomararchive/")||seen.has(key)||!sourceKinds[row.candidateKind]||row.buildStatus!=="not-assessed"||row.proofAuditStatus!=="not-assessed"||!Array.isArray(row.sources)||!row.sources.length)throw Error("Invalid source candidate");
  seen.add(key);
  const discoverySources=row.sources.map(s=>{
   if(!sha.test(s.head))throw Error("Unpinned candidate");
   const p={cohortURL,head:s.head,headURL:"https://github.com/"+row.repo+"/commit/"+s.head};
   if(s.source==="gigalean"){
    if(s.repo!==row.repo||!Number.isSafeInteger(s.leanFileCount)||s.leanFileCount<=0||["palomar_registry","gitlab_forge","divergent_fork"].includes(s.discoverySource))throw Error("Invalid GigaLean scope");
    return {...p,label:"GigaLean",source:gitPin(refs.gigalean,refs.gigalean.manifestPath),detail:s.leanFileCount.toLocaleString("en-US")+" Lean files reported by source index · "+s.sourceTier+" · discovery: "+s.discoverySource+" · source trust label: "+s.sourceTrustLabel};
   }
   if(s.source==="downstream")return {...p,label:"Mathlib downstream",source:gitPin(refs.downstream,refs.downstream.path),detail:"Significant downstream project listed by Mathlib; branch "+s.branch};
   if(s.source==="reservoir")return {...p,label:"Reservoir",source:gitPin(refs.reservoir,s.metadataPath),detail:"New Reservoir metadata path · indexed license "+(s.packageLicenseLabel||"unknown")+" (not audited)"};
   if(s.source==="direct-source-metadata"){
    if(!continuation||s.repo!==row.repo||!Number.isSafeInteger(s.leanFileCount)||s.leanFileCount<=0||
      s.treeSource!=="https://api.github.com/repos/"+row.repo+"/git/trees/"+s.head+"?recursive=1"||
      s.treeTruncated!==false||(s.portedBorelDetLeanFiles!=null&&(!Number.isSafeInteger(s.portedBorelDetLeanFiles)||s.portedBorelDetLeanFiles<0||s.portedBorelDetLeanFiles>s.leanFileCount))||typeof s.verificationBoundary!=="string")throw Error("Invalid direct source metadata");
    const pinned="https://github.com/"+row.repo+"/blob/"+s.head+"/";
    const ported=s.portedBorelDetLeanFiles==null?"":" (including "+s.portedBorelDetLeanFiles+" BorelDet port files)";
    const extraLinks=[["Toolchain pin ↗","lean-toolchain",s.toolchainBlob],["License metadata ↗","LICENSE",s.licenseBlob],["Source attribution NOTICE ↗","NOTICE",s.noticeBlob],["Author proof report ↗","PROOF.md",s.proofReportBlob]].filter(x=>sha.test(x[2]||"")).map(([label,path])=>({label,url:pinned+path}));
    return {...p,label:"Direct source",source:s.treeSource,detail:s.leanFileCount+" Lean files in the non-truncated source tree"+ported+" · "+(s.toolchain||"toolchain unknown")+" · "+s.verificationBoundary,extraLinks};
   }
   throw Error("Unknown discovery source");
  });
  if(!discoverySources.length)throw Error("Source provenance missing");
  const observed=typeof row.githubRepositoryId==="string"&&/^[1-9]\d*$/.test(row.githubRepositoryId)&&row.visibility==="public";
  const idFields=["githubRepositoryId","githubNodeId","visibility","license","archived","fork","observedHead","defaultBranch"];
  if(observed){
   if(!row.sources.some(s=>["downstream","reservoir","direct-source-metadata"].includes(s.source))||typeof row.githubNodeId!=="string"||!row.githubNodeId||numericSeen.has(row.githubRepositoryId)||opaqueSeen.has(row.githubNodeId)||row.identitySource!=="https://api.github.com/repos/"+row.repo||!sha.test(row.observedHead))throw Error("Invalid or duplicate repository identity observation");
   numericSeen.add(row.githubRepositoryId);opaqueSeen.add(row.githubNodeId);
  }else if(idFields.some(f=>row[f]!=null))throw Error("Unobserved identity fields must remain unknown");
  const identityObservation=observed?{canonical:row.repo,githubRepositoryId:row.githubRepositoryId,githubNodeId:row.githubNodeId,visibility:row.visibility,archived:row.archived,fork:row.fork,defaultBranch:row.defaultBranch,githubLicenseMetadata:row.license?{spdx_id:row.license}:null,sourceURL:row.identitySource,observedBetweenUTC:[row.identityObservedDate]}:null;
  return {...row,name:row.repo.split("/").at(-1),domain:"Lean · "+sourceKinds[row.candidateKind],projectKind:row.candidateKind,description:sourceKinds[row.candidateKind]+". Pinned source metadata; build and proof audits not assessed.",scope:"Discovery-only candidate, not ranked.",license:null,discoverySources,identityObservation,historicalRepo:observed?row.repo:null};
 });
 return {schemaVersion:1,sourceLabel:continuation?"Lean source continuation":"Lean source cohort",cohortURL,libraries};
}
export function registrationFeed(data){
 if(data?.schemaVersion!==1||!Array.isArray(data.entries))throw Error("Registration snapshot unavailable");
 const {projects,versions}=summarize(data.entries);
 const identities=new Map((data.repositoryIdentities||[]).map(o=>[normalizeRepo(o.repository),o]));
 const libraries=[...projects].map(([repo,rows])=>{
  const receiptRows=[...versions.values()].filter(x=>normalizeRepo(x.source.repository)===repo);
  const first=rows[0],original=first.source.repository,obs=identities.get(repo);
  const registrationEvidence=receiptRows.map(r=>({id:r.id,version:r.version,title:r.title,recordURL:exactRecordURL(r),sourceURL:sourceURL(r),commit:r.source.commit}));
  const resultCount=new Set(rows.map(r=>r.id)).size;
  const discovered={label:"Palomar",cohortURL:registrationsURL,source:exactRecordURL(first),detail:resultCount+" registered result ID(s), "+registrationEvidence.length+" exact observed version record(s) · registry revision "+data.revision+" · not an independent proof audit"};
  return {repo:original,name:original.split("/").at(-1),domain:"Lean · Registered source project",projectKind:"registered-source-project",description:"Original source repository of registered results. Registration is not a reusable library, upstream acceptance, or independent proof audit.",scope:"Bounded registry observation; no activity rank or author-to-account mapping.",githubRepositoryId:obs?.githubRepositoryId??null,registrationIdentity:obs??null,registrationEvidence,discoverySources:[discovered]};
 });
 return {schemaVersion:1,sourceLabel:"Palomar",cohortURL:registrationsURL,libraries};
}
