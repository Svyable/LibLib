import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {revision,seedRevision,select,validate,sourceBase,githubNumericId,remainingSeed,selectRemaining} from "./reservoir-import.mjs";
const load = p => JSON.parse(readFileSync(new URL(p,import.meta.url),"utf8"));
const cohort=load("../docs/recon/reservoir-cohort-500.json");
// Replay each selection against the registry it excluded. Promoted projects
// now overlap the live registry, and must stay in their original discovery feed.
const registry=load("../docs/registry.json");
const seed=registry.libraries.slice(0,cohort.extension.baseline.trackedCount);
const bytes=Buffer.from(JSON.stringify({...registry,libraries:seed},null,2)+"\n");
const digest=createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
assert.equal(digest,cohort.extension.baseline.registryBlob);
assert.equal(digest,"bb2094b1173504746c6294b0ae7e91199e166078");
const pilot=seed.slice(0,cohort.seedRegistry.count);
assert.equal(createHash("sha256").update(JSON.stringify(pilot)).digest("hex"),
  "f566865dd7a90fa63e12ad11394235f15212f727fcddd7ab4b6a9c3c23fbe57a");
assert.equal(cohort.registrySource.revision,revision);
assert.equal(cohort.seedRegistry.revision,seedRevision);
assert.equal(cohort.selection.examined-cohort.selection.excluded,500);
assert.equal(cohort.selection.metadataBlobs,1028);
assert.equal(cohort.selection.fetchErrors,0);
const prior={libraries:cohort.libraries.slice(0,500)};
assert.deepEqual(validate(prior,pilot),{candidates:500,repoSlugs:500,sourceIds:500});
assert.equal(new Set(prior.libraries.map(x=>x.repo.split("/")[0].toLowerCase())).size,333);
assert.equal(prior.libraries.filter(x=>!x.registrySource.toLowerCase().endsWith("/"+x.repo.toLowerCase()+"/metadata.json")).length,218);
const make=(name,repo,id)=>({name,fullName:"pkg/"+name,license:"MIT",
  sources:[{type:"git",host:"github",fullName:repo,id,repoUrl:"https://github.com/"+repo,defaultBranch:"main"}]});
const metadata=[
  {path:"package/different-path/metadata.json",sha:"01",data:make("Different","Actual/Repository","s1")},
  {path:"x/duplicate-id/metadata.json",sha:"02",data:make("Alias","Other/Repo","s1")},
  {path:"x/duplicate-case/metadata.json",sha:"03",data:make("Dup","actual/repository","s2")},
  {path:"x/existing/metadata.json",sha:"04",data:make("Existing","KNOWN/Repo","s3")},
  {path:"x/wrong-host/metadata.json",sha:"05",data:{name:"invalid",fullName:"x/invalid",sources:[{host:"gitlab"}]}},
  {path:"x/final/metadata.json",sha:"06",data:make("Final","Other/Valid","s4")}
];
const testSeed=[{id:"known",repo:"known/repo",sourceId:"s3"}];
const chosen=select(metadata.slice().reverse(),e=>e.data,testSeed,2);
assert.equal(chosen.examined,6);
assert.equal(chosen.excluded,4);
assert.deepEqual(chosen.records.map(x=>x.repo),["Actual/Repository","Other/Valid"]);
assert.equal(chosen.records[0].registrySource,sourceBase+"package/different-path/metadata.json");
assert.deepEqual(validate({libraries:chosen.records},testSeed,2),{candidates:2,repoSlugs:2,sourceIds:2});
assert.throws(()=>select(metadata,e=>e.data,testSeed,3),/Only 2/);
assert.throws(()=>validate({libraries:[chosen.records[0],chosen.records[0]]},testSeed,2),/Duplicate/);
assert.throws(()=>validate({libraries:[{...chosen.records[0],head:"fake"}]},testSeed,1),/Invalid discovery/);
console.log("500 exact-record schema/provenance/identity controls passed; synthetic importer alias, existing, host and insufficient-candidate controls passed.");

const extension=cohort.extension;
const suffix=cohort.libraries.slice(500);
assert.equal(extension.registryRevision,revision);
assert.equal(extension.selection.metadataBlobs,1028);
assert.equal(extension.selection.metadataBlobHashesMatched,1028);
assert.equal(extension.selection.examined,1028);
assert.equal(extension.selection.added,495);
assert.equal(extension.selection.added+Object.values(extension.selection.excluded).reduce((a,b)=>a+b,0),1028);
assert.equal(extension.baseline.trackedCount,59);
assert.equal(extension.baseline.priorDiscoveryCount,500);
assert.equal(createHash('sha256').update(JSON.stringify(prior.libraries)).digest('hex'),extension.baseline.priorDiscoveryRecordsSHA256);
assert.equal(extension.baseline.priorDiscoveryRecordsSHA256,'6238e3d3fc4819b60ffa90a5e69a43262cc3427ccff96007d59ad19788eb347f');
assert.equal(extension.baseline.stagedCount,41);
assert.equal(extension.baseline.stagedAlreadyDiscovery,39);
assert.equal(extension.trackedIdentities.length,59);
assert.equal(extension.stagedIdentities.length,41);
assert.deepEqual(validate(cohort,seed,995),{candidates:995,repoSlugs:995,sourceIds:995});
assert.deepEqual(validate({libraries:suffix},remainingSeed(seed,cohort),495),{candidates:495,repoSlugs:495,sourceIds:495});
assert.equal(suffix.filter(x=>x.license===null).length,5);
assert.equal(suffix.filter(x=>x.license!==null).length,490);
assert.equal(new Set(suffix.map(x=>x.repo.split("/")[0].toLowerCase())).size,365);
assert.equal(suffix.filter(x=>!x.registrySource.toLowerCase().endsWith("/"+x.repo.toLowerCase()+"/metadata.json")).length,194);
assert.equal(extension.audit.totalDiscovery,995);
assert.equal(extension.audit.trackedPlusDiscovery,1054);
assert.equal(extension.metadataBlobs.length,495);
assert.deepEqual(extension.metadataBlobs.map(x=>x.sourceId),suffix.map(x=>x.sourceId));
assert.deepEqual(extension.metadataBlobs.map(x=>x.path),suffix.map(x=>x.registrySource.slice(sourceBase.length)));
assert(extension.metadataBlobs.every(x=>/^[0-9a-f]{40}$/.test(x.sha)));
assert.equal(new Set(extension.metadataBlobs.map(x=>x.path)).size,495);
assert.equal(new Set(cohort.libraries.map(x=>githubNumericId(x.sourceId))).size,995);
assert(cohort.libraries.every(x=>githubNumericId(x.sourceId)));
assert.equal(githubNumericId("R_kgDON_C_FQ"),"938524437");
assert.equal(githubNumericId("R_kgDOFcwZ1Q"),"365697493");
assert.equal(githubNumericId("not-a-github-node-id"),undefined);
assert.equal(githubNumericId("MDEwOlJlcG9zaXRvcnk5Mzg1MjQ0Mzc="),"938524437");
// Numeric repository identity excludes a renamed source even if slug and
// node representation differ from the current registry's metadata.
const renamed=make("Renamed","Other/Alias","R_kgDON_C_FQ");
const knownNumeric=[{id:"tracked",repo:"Canonical/Old",githubRepositoryId:"938524437"}];
assert.equal(select([{path:"alias/metadata.json",sha:"2020",data:renamed}],e=>e.data,knownNumeric,null).records.length,0);
// Test exhaustive mode with an independently reserved candidate, invalid
// source and duplicate ID; no target count can stop the scan early.
const mini={libraries:[],extension:{registryRevision:revision,baseline:{priorDiscoveryCount:500},trackedIdentities:knownNumeric,
  stagedIdentities:[{repo:"Stage/Reserved",githubNodeId:"s8"}]}};
const mk=(name,repo,id,n)=>({path:"pkg/"+name+"/metadata.json",sha:String(n).padStart(40,"0"),data:make(name,repo,id)});
const fixture=[mk("new","new/a","s1",2),mk("duplicate","new/alias","s1",3),
  mk("renamed","other/alias","R_kgDON_C_FQ",1),mk("staged","Stage/Reserved","s8",4),
  mk("last","new/b","s9",5)];
const remaining=selectRemaining(fixture.slice().reverse(),e=>e.data,[],mini);
assert.deepEqual(remaining.records.map(x=>x.repo),["new/a","new/b"]);
assert.equal(remaining.examined,5);assert.equal(remaining.excluded,3);
assert.deepEqual(remaining.selectedMetadataBlobs.map(x=>x.path),["pkg/new/metadata.json","pkg/last/metadata.json"]);
assert.throws(()=>validate({libraries:[{...remaining.records[0],repo:"Canonical/Renamed",sourceId:"R_kgDON_C_FQ",id:"reservoir--R_kgDON_C_FQ"}]},knownNumeric,1),/Duplicate/);
console.log("995 discovery records, 495 extension metadata pins, numeric alias/staged exclusions, exhaustive selection and unknown license controls passed.");
