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
    const rel=r.release;
    assert(!Number.isNaN(Date.parse(rel.observedAt)) && rel.metadataURL===r.identity.source+"/releases/latest",r.id+" release observation");
    if(rel.status==="published-latest-release-observed"){
      assert(rel.tag && rel.source===base+"/releases/tag/"+encodeURIComponent(rel.tag) && rel.draft===false && rel.prerelease===false && !Number.isNaN(Date.parse(rel.publishedAt)),r.id+" published latest release");
      const t=rel.tagResolution;
      assert(t && t.ref==="refs/tags/"+rel.tag && t.chain.length>0 && t.chain[0].url===r.identity.source+"/git/ref/tags/"+encodeURIComponent(rel.tag),r.id+" tag ref");
      for(let i=0;i<t.chain.length;i++){
        const q=t.chain[i];assert(sha.test(q.sha),r.id+" tag SHA");
        if(i>0)assert(t.chain[i-1].type==="tag" && q.url===r.identity.source+"/git/tags/"+t.chain[i-1].sha,r.id+" annotated tag chain");
      }
      assert(t.chain.at(-1).type==="commit"&&t.chain.at(-1).sha===t.resolvedCommit&&t.commitAPI===r.identity.source+"/git/commits/"+t.resolvedCommit&&!Number.isNaN(Date.parse(t.commitDate)),r.id+" resolved tag commit");
      assert(t.exactSnapshotMatch===(t.resolvedCommit===p),r.id+" snapshot equality");
    } else {
      assert(["latest-release-not-returned","release-lookup-unavailable"].includes(rel.status) && rel.tag===null && rel.publishedAt===null && rel.source===null && rel.tagResolution===null,r.id+" unavailable release overclaim");
    }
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
