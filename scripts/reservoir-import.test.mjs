import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {revision,seedRevision,select,validate,sourceBase} from "./reservoir-import.mjs";
const load = p => JSON.parse(readFileSync(new URL(p,import.meta.url),"utf8"));
const cohort=load("../docs/recon/reservoir-cohort-500.json");
const seed=load("../docs/registry.json").libraries;
assert.equal(cohort.registrySource.revision,revision);
assert.equal(cohort.seedRegistry.revision,seedRevision);
assert.equal(cohort.selection.examined-cohort.selection.excluded,500);
assert.equal(cohort.selection.metadataBlobs,1028);
assert.equal(cohort.selection.fetchErrors,0);
assert.deepEqual(validate(cohort,seed),{candidates:500,repoSlugs:500,sourceIds:500});
assert.equal(new Set(cohort.libraries.map(x=>x.repo.split("/")[0].toLowerCase())).size,333);
assert.equal(cohort.libraries.filter(x=>!x.registrySource.toLowerCase().endsWith("/"+x.repo.toLowerCase()+"/metadata.json")).length,218);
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
