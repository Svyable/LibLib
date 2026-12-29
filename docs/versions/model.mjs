export function sourceKey(p) {
  return p.source.toLowerCase().replace(/\/$/,"").replace(/\.git$/,"")+"#"+(p.subDir??"");
}
export function compare(a,b) {
  const sameToolchain=a.toolchain.kind==="version-selector" && b.toolchain.kind==="version-selector" &&
    a.toolchain.value===b.toolchain.value;
  const al=a.dependencyLock.packages, bl=b.dependencyLock.packages;
  if (!Array.isArray(al)||!Array.isArray(bl)) return {sameToolchain,lockState:"missing",shared:null,onlyA:null,onlyB:null,conflicts:[],identicalFullLock:false,identicalResolvedSet:false};
  const aa=new Map(al.map(p=>[sourceKey(p),p])), bb=new Map(bl.map(p=>[sourceKey(p),p]));
  const common=[...aa.keys()].filter(k=>bb.has(k));
  const conflicts=common.filter(k=>aa.get(k).resolvedRevision!==bb.get(k).resolvedRevision).map(k=>({key:k,a:aa.get(k),b:bb.get(k)}));
  const onlyA=[...aa.keys()].filter(k=>!bb.has(k)),onlyB=[...bb.keys()].filter(k=>!aa.has(k));
  return {sameToolchain,lockState:"both-committed",shared:common.length,onlyA:onlyA.length,onlyB:onlyB.length,conflicts,
    identicalFullLock:a.dependencyLock.evidence.sha===b.dependencyLock.evidence.sha,
    identicalResolvedSet:onlyA.length===0&&onlyB.length===0&&conflicts.length===0};
}
export function validate(data) {
  const sha=/^[0-9a-f]{40}$/;
  const assert=(x,m)=>{if(!x)throw new Error(m)};
  const rows=data.repositories;
  assert(data.schemaVersion===1 && data.kind==="liblib-version-provenance-pilot","schema");
  assert(sha.test(data.registrySnapshot.revision),"registry pin");
  assert(new Set(rows.map(r=>r.id)).size===rows.length,"duplicate entry id");
  assert(new Set(rows.map(r=>r.identity.id)).size===rows.length,"duplicate repository ID");
  assert(new Set(rows.map(r=>r.identity.repo.toLowerCase())).size===rows.length,"duplicate repo");
  for (const r of rows) {
    const p=r.snapshot.revision,base="https://github.com/"+r.identity.repo;
    assert(sha.test(p) && r.snapshot.source===base+"/commit/"+p,r.id+" source commit");
    assert(!Number.isNaN(Date.parse(r.snapshot.commitDate)) && !Number.isNaN(Date.parse(r.identity.observedAt)),r.id+" timestamps");
    assert(/^\d+$/.test(r.identity.id),r.id+" stable numeric id");
    assert(r.identity.source==="https://api.github.com/repos/"+r.identity.repo,r.id+" identity provenance");
    const sources=[r.toolchain.evidence,r.package.configuration,r.dependencyLock.evidence,r.license.evidence,r.compilerSourceVersion?.evidence].filter(Boolean);
    for(const f of sources) assert(sha.test(f.sha) && f.url===base+"/blob/"+p+"/"+f.path,r.id+" exact file");
    assert(r.release.status==="not-queried" && r.release.tag===null && r.release.publishedAt===null && r.release.source===null,r.id+" release overclaim");
    assert(r.proofEvidence.status==="not-queried",r.id+" proof overclaim");
    assert(r.toolchain.evidence && r.toolchain.value.length,r.id+" toolchain");
    const l=r.dependencyLock;
    if(l.status==="committed-manifest"){
      assert(l.evidence && Array.isArray(l.packages) && typeof l.formatVersion==="string",r.id+" lock");
      assert(new Set(l.packages.map(sourceKey)).size===l.packages.length,r.id+" duplicate locked source");
      for(const d of l.packages)assert(sha.test(d.resolvedRevision)&&/^https:\/\/github\.com\//.test(d.source),r.id+" source revision");
      if(l.lockedMathlib)assert(l.packages.some(d=>sourceKey(d)===sourceKey(l.lockedMathlib)&&d.resolvedRevision===l.lockedMathlib.resolvedRevision),r.id+" Mathlib lock");
      assert(l.declaredMathlibRevision===null,r.id+" lock/config mix");
    } else {
      assert(l.status==="manifest-not-found-at-snapshot" && l.packages===null && l.evidence===null && l.lockedMathlib===null,r.id+" not a lock");
    }
  }
  const byId=Object.fromEntries(rows.map(r=>[r.id,r]));
  for(const [a,b] of data.comparisons)assert(byId[a]&&byId[b]&&a!==b,"comparison refs");
  return byId;
}
