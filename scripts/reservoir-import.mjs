#!/usr/bin/env node
// Discovery only. Reads a locally available pinned Reservoir Git object graph;
// it does not clone, crawl listed repositories, or query the network.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const revision = "393f50de41fe5562a3c5b6bfab4d05c781e0c0cd";
export const seedRevision = "284d0603a526a87f40d11d76f7356ce6ba4b08a8";
export const sourceBase = "https://github.com/leanprover/reservoir-index/blob/" + revision + "/";
export const description = "Official Reservoir-listed Lean package; live merge coverage not assessed.";
export const scope = "Discovery only, not yet crawled";

export function oneSource(d) {
  if (!Array.isArray(d.sources)) return undefined;
  return d.sources.filter(x =>
    x.type === "git" && x.host === "github" && typeof x.id === "string" && x.id &&
    typeof x.fullName === "string" && /^[\w.-]+\/[\w.-]+$/.test(x.fullName) &&
    typeof x.repoUrl === "string" &&
    x.repoUrl.toLowerCase().replace(/\/$/, "") === ("https://github.com/" + x.fullName).toLowerCase() &&
    typeof x.defaultBranch === "string" && x.defaultBranch
  ).sort((a,b) => a.id.localeCompare(b.id) || a.fullName.localeCompare(b.fullName))[0];
}

// Decode the stable GitHub numeric repository identity when the index uses
// its typed node ID. Unknown encodings are not guessed or treated as identities.
export function githubNumericId(node) {
  if (typeof node !== "string" || !node) return undefined;
  try {
    if (node.startsWith("R_") && /^[A-Za-z0-9_-]+$/.test(node.slice(2))) {
      const b=Buffer.from(node.slice(2),"base64url"), sizes={0xcc:1,0xcd:2,0xce:4,0xcf:8};
      const n=sizes[b[2]];
      if(b[0]===0x92 && b[1]===0 && n && b.length===3+n) {
        let x=0n; for(const v of b.subarray(3)) x=(x<<8n)+BigInt(v);
        return x.toString();
      }
    }
    const legacy=Buffer.from(node,"base64").toString("utf8").match(/^\d+:Repository(\d+)$/);
    return legacy?.[1];
  } catch { return undefined; }
}
const nodeOf = r => r.sourceId || r.githubNodeId || r.identity?.githubNodeId;
const numericOf = r => {
  const n=r.githubRepositoryId ?? r.identity?.githubRepositoryId;
  return /^\d+$/.test(String(n)) ? String(n) : githubNumericId(nodeOf(r));
};

// metadataEntries: array of {path,sha}; readMetadata(entry) must return parsed JSON
// from that exact object. Do not infer the repo from directory names.
export function select(metadataEntries, readMetadata, seed, target=500) {
  const records=[], repo=new Set(seed.map(x=>x.repo.toLowerCase())),
    source=new Set(seed.map(nodeOf).filter(Boolean)), id=new Set(seed.map(x=>x.id)),
    numeric=new Set(seed.map(numericOf).filter(Boolean));
  const entries=metadataEntries.slice().sort((a,b)=>a.sha.localeCompare(b.sha)||a.path.localeCompare(b.path));
  let examined=0,excluded=0;
  for (const entry of entries) {
    if (target!==null && records.length===target) break;
    const d=readMetadata(entry);
    examined++;
    const x=oneSource(d);
    if (!x || typeof d.name!=="string" || !d.name ||
      typeof d.fullName!=="string" || !d.fullName) { excluded++; continue; }
    const key="reservoir--"+x.id;
    const number=githubNumericId(x.id);
    if (repo.has(x.fullName.toLowerCase()) || source.has(x.id) || id.has(key) ||
        (number && numeric.has(number))) {
      excluded++; continue;
    }
    records.push({ id:key, name:d.name, domain:"Lean ecosystem", repo:x.fullName,
      branch:x.defaultBranch, site:null, description, head:null, status:"reservoir-listed",
      scope, links:[], registrySource:sourceBase+entry.path, sourceId:x.id,
      packageId:d.fullName, license:typeof d.license==="string"?d.license:null });
    repo.add(x.fullName.toLowerCase()); source.add(x.id); id.add(key); if(number) numeric.add(number);
  }
  if (target!==null && records.length!==target) throw new Error("Only "+records.length+" unique candidates, expected "+target);
  return { records, examined, excluded, metadataBlobs:entries.length };
}

export function validate(data,seed,target=500) {
  const rows=data.libraries;
  if (!Array.isArray(rows)||rows.length!==target) throw new Error("Wrong cohort size");
  const known=new Set(seed.map(x=>x.repo.toLowerCase()));
  const knownSource=new Set(seed.map(nodeOf).filter(Boolean)),
    knownNumeric=new Set(seed.map(numericOf).filter(Boolean)),knownId=new Set(seed.map(x=>x.id));
  const expectedKeys=["id","name","domain","repo","branch","site","description","head","status",
    "scope","links","registrySource","sourceId","packageId","license"].sort().join(",");
  const repo=new Set(),source=new Set(),id=new Set(),numeric=new Set();
  for(const r of rows) {
    if(Object.keys(r).sort().join(",")!==expectedKeys) throw new Error("Wrong fields");
    if(typeof r.repo!=="string"||!/^[\w.-]+\/[\w.-]+$/.test(r.repo)||
      typeof r.branch!=="string"||!r.branch||typeof r.sourceId!=="string"||!r.sourceId||
      typeof r.packageId!=="string"||!r.packageId||typeof r.name!=="string"||!r.name||
      r.id!=="reservoir--"+r.sourceId||
      r.status!=="reservoir-listed"||r.domain!=="Lean ecosystem"||r.scope!==scope||
      r.description!==description||r.site!==null||r.head!==null||
      !Array.isArray(r.links)||r.links.length!==0||
      typeof r.registrySource!=="string"||!r.registrySource.startsWith(sourceBase)||
      !r.registrySource.endsWith("/metadata.json")||
      (r.license!==null&&typeof r.license!=="string")) throw new Error("Invalid discovery record");
    const slug=r.repo.toLowerCase();
    const number=githubNumericId(r.sourceId);
    if(known.has(slug)||knownSource.has(r.sourceId)||knownId.has(r.id)||repo.has(slug)||source.has(r.sourceId)||id.has(r.id)||
      (number&&(knownNumeric.has(number)||numeric.has(number))))
      throw new Error("Duplicate or existing identity: "+r.repo);
    repo.add(slug);source.add(r.sourceId);id.add(r.id);if(number) numeric.add(number);
  }
  return { candidates:rows.length,repoSlugs:repo.size,sourceIds:source.size };
}

// The original 500 remain in their historical order. Select every remaining
// record from the same pinned index with the explicit active/staged identity
// snapshot as exclusions. This never modifies the active registry.
export function remainingSeed(active, cohort) {
  const x=cohort.extension;
  if(!x || x.registryRevision!==revision || x.baseline.priorDiscoveryCount!==500)
    throw new Error("Missing exact extension exclusion snapshot");
  return [...active, ...cohort.libraries.slice(0,x.baseline.priorDiscoveryCount),
          ...x.trackedIdentities, ...x.stagedIdentities];
}
export function selectRemaining(metadataEntries,readMetadata,active,cohort) {
  const seed=remainingSeed(active,cohort);
  const out=select(metadataEntries,readMetadata,seed,null);
  validate({libraries:out.records},seed,out.records.length);
  const byPath=new Map(metadataEntries.map(e=>[e.path,e.sha]));
  const metadataBlobs=out.records.map(r=>{
    const path=r.registrySource.slice(sourceBase.length),sha=byPath.get(path);
    if(typeof sha!=="string"||!/^[0-9a-f]{40}$/.test(sha)) throw new Error("Missing metadata blob "+path);
    return {path,sha,sourceId:r.sourceId};
  });
  return {...out,selectedMetadataBlobs:metadataBlobs};
}

function git(cwd,args) {
  return execFileSync("git",["-C",cwd,...args],{encoding:"utf8",maxBuffer:64*1024*1024});
}
function pinnedTree(indexDir) {
  const actual=git(indexDir,["rev-parse",revision]).trim();
  if (actual!==revision) throw new Error("Incorrect Reservoir revision");
  return git(indexDir,["ls-tree","-r",revision]).trim().split("\n").map(line=>{
    const [info,path]=line.split("\t"), [mode,type,sha]=info.split(" ");
    return {mode,type,sha,path};
  }).filter(e=>e.type==="blob"&&e.path.endsWith("/metadata.json"));
}
export function fromGit(indexDir,seedPath,target=500) {
  const tree=pinnedTree(indexDir);
  const seed=JSON.parse(readFileSync(seedPath,"utf8")).libraries;
  const out=select(tree,e=>JSON.parse(git(indexDir,["show",e.sha])),seed,target);
  validate({libraries:out.records},seed,target);
  return out;
}
export function remainingFromGit(indexDir,registryPath,cohortPath) {
  const tree=pinnedTree(indexDir);
  const active=JSON.parse(readFileSync(registryPath,"utf8")).libraries;
  const cohort=JSON.parse(readFileSync(cohortPath,"utf8"));
  return selectRemaining(tree,e=>JSON.parse(git(indexDir,["show",e.sha])),active,cohort);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [indexDir,seedPath,cohortPath]=process.argv.slice(2);
  if(!indexDir||!seedPath) throw new Error("Usage: node scripts/reservoir-import.mjs /existing/reservoir-index /registry.json [expanded-cohort.json]");
  const out=cohortPath ? remainingFromGit(indexDir,seedPath,cohortPath) : fromGit(indexDir,seedPath);
  process.stdout.write(JSON.stringify(out,null,2)+"\n");
}
