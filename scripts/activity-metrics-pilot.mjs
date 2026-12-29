// SPDX-License-Identifier: 0BSD
// Standalone bounded pilot validator. Does not alter the accepted receipt stream or the site.
const sha = x => typeof x === 'string' && /^[0-9a-f]{40}$/.test(x);
const count = x => Number.isSafeInteger(x) && x >= 0;
const metrics = ['prReportedCommits','prAdditions','prDeletions','prChangedFiles'];
const assert = (v,m) => { if (!v) throw new Error(m); };
export function validateActivityPilot(p) {
  assert(p?.schemaVersion===1 && Array.isArray(p.rows), 'Bad pilot');
  const asOf=Date.parse(p.observedAt), rows=new Map();
  assert(Number.isFinite(asOf),'Bad observation time');
  for(const r of p.rows){
    assert(typeof r.repo==='string' && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(r.repo),'Bad repository');
    assert(Number.isSafeInteger(r.number)&&r.number>0&&r.id===r.repo.toLowerCase()+'#'+r.number&&!rows.has(r.id),'Invalid or duplicate receipt key');
    assert(r.merged===true && Number.isFinite(Date.parse(r.mergedAt)) && Date.parse(r.mergedAt)<=asOf,'Unconfirmed/late merge');
    assert(sha(r.head)&&sha(r.mergeCommit)&&sha(r.baseSha),'Missing immutable pin');
    assert(r.url==='https://github.com/'+r.repo+'/pull/'+r.number,'Wrong PR source URL');
    assert(r.detailEndpoint==='https://api.github.com/repos/'+r.repo+'/pulls/'+r.number,'Wrong detail endpoint');
    assert(['primary','fork'].includes(r.role),'Unknown activity track');
    assert(r.prAuthorId===null||(Number.isSafeInteger(r.prAuthorId)&&r.prAuthorId>0),'Invalid author ID');
    for(const m of metrics)assert(r[m]===null||count(r[m]),'Invalid reported metric: '+m);
    rows.set(r.id,r);
  }
  const seenHeads=new Set();
  for(const h of p.headCommitSample.records){
    const r=rows.get(h.id);
    assert(r && r.repo===h.repo && r.head===h.sha && r.prReportedCommits===1 && h.verified===true,'Head not a confirmed one-commit observation');
    assert(h.source==='https://api.github.com/repos/'+h.repo+'/commits/'+h.sha,'Wrong commit endpoint');
    assert(h.authorId===null||(Number.isSafeInteger(h.authorId)&&h.authorId>0),'Invalid commit author ID');
    const key=h.repo.toLowerCase()+'@'+h.sha;
    assert(!seenHeads.has(key),'Repeated repo/head observation');
    seenHeads.add(key);
  }
  for(const c of p.leanFileComparisons.records){
    const r=rows.get(c.id);
    assert(r && r.baseSha===c.base && r.mergeCommit===c.merge && c.status==='ahead','Mismatched comparison interval');
    const paths=new Set();
    for(const f of c.files) {
      assert(typeof f.path==='string' && f.path.endsWith('.lean')&&!paths.has(f.path),'Duplicate/non-Lean comparison file');
      assert(count(f.additions)&&count(f.deletions),'Invalid Lean-file line count');
      paths.add(f.path);
    }
  }
  const proofKeys=new Set(), receiptKeys=new Set();
  for(const a of p.proofSamples.records){
    const r=rows.get(a.proofPr), pub=a.receiptPublicationPr===null?null:rows.get(a.receiptPublicationPr);
    assert(r && sha(a.proofCommit) && !proofKeys.has(a.proofPr),'Unknown or duplicate proof PR');
    assert(a.receiptPublicationPr===null || (pub && pub.repo===r.repo),'Mismatched receipt publication');
    assert(count(a.namedAuditCount) && Array.isArray(a.names) && a.names.length<=a.namedAuditCount && new Set(a.names).size===a.names.length,'Overstated named audit');
    const categories=['sourceTheorems','regressionTheorems','definitions','donorAudits'];
    assert(categories.every(k=>a[k]===null||count(a[k]))&&count(a.unclassified),'Invalid proof classification');
    assert(categories.reduce((sum,k)=>sum+(a[k]??0),a.unclassified)===a.namedAuditCount,'Audit categories do not reconcile');
    assert(categories.every(k=>a[k]!==null)||a.unclassified>0,'Unknown classification silently treated as zero');
    assert(Array.isArray(a.sourceMatches)&&a.sourceMatches.length>0,'No source identity checks');
    for(const m of a.sourceMatches){
      assert(m.repo===r.repo&&m.matches===true&&m.blobs.some(b=>b.ref===a.proofCommit)&&m.blobs.some(b=>b.ref===r.mergeCommit),'Missing source proof or landing pin');
      assert(m.blobs.every(b=>sha(b.ref)&&sha(b.blob)&&b.blob===m.blobs[0].blob),'Stale source receipt');
    }
    const key=r.repo.toLowerCase()+'@'+a.proofCommit;
    assert(!receiptKeys.has(key),'Same proof counted twice');
    receiptKeys.add(key);proofKeys.add(a.proofPr);
  }
  assert(!proofKeys.has(p.proofSamples.negativeControl.proofPr),'Negative proof control counted');
  return p;
}
export function metricRollup(rows){
  const out={receiptCount:rows.length,metrics:{}};
  for(const m of metrics){
    const known=rows.filter(r=>r[m]!==null);
    out.metrics[m]={observed:known.length,total:known.length===0?null:known.reduce((s,r)=>s+r[m],0),complete:known.length===rows.length};
  }
  return out;
}
export function summarizePilot(p){
  validateActivityPilot(p);
  return {all:metricRollup(p.rows),primary:metricRollup(p.rows.filter(r=>r.role==='primary')),fork:metricRollup(p.rows.filter(r=>r.role==='fork')),oneCommitHeads:p.headCommitSample.records.length,proofSampleCount:p.proofSamples.records.length};
}
