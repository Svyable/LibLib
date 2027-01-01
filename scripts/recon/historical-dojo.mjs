// SPDX-License-Identifier: 0BSD
// Historical evidence; no corpus mirror, replay, adoption, or ranking inference.
import { pinKey, normalizeDojoTactic } from './provider-lineage.mjs';
const require = (ok, message) => { if (!ok) throw new Error(message); };
const sha = s => typeof s === 'string' && /^[a-f0-9]{40}$/.test(s);
const line = n => Number.isSafeInteger(n) && n > 0;
function pinned(node, read) {
  require(node && /^[\w.-]+\/[\w.-]+$/.test(node.repo) &&
    sha(node.revision) && sha(node.blob) &&
    typeof node.path === 'string' && node.path.length <= 400 &&
    !node.path.split('/').some(s => !s || s === '.' || s === '..') &&
    !/[\\\u0000-\u001f?#]/.test(node.path) &&
    typeof node.name === 'string' && node.name.length <= 400 &&
    /^[\p{L}_][\p{L}\p{N}_'.!?]*$/u.test(node.name) &&
    line(node.line) && line(node.end) && node.end >= node.line &&
    node.end-node.line < 40, 'Invalid declaration pin');
  const file = read(node);
  require(file?.sha === node.blob && typeof file.content === 'string', 'Source/blob unavailable');
  const lines = file.content.split('\n');
  const short = node.name.split('.').at(-1);
  require(['theorem','lemma','def'].includes(node.kind) &&
    (lines[node.line-1]?.startsWith(node.kind+' '+short+' ') ||
    lines[node.line-1]?.startsWith(node.kind+' '+node.name+' ')), 'Declaration mismatch');
  return lines;
}
const endpoint = n => [pinKey(n),n.name,n.line].join('\0');
function resolveEdge(edge, read) {
  const from = pinned(edge.from, read);
  pinned(edge.to, read);
  require(edge.surface === edge.to.name.split('.').at(-1) &&
    Array.isArray(edge.at) && edge.at.length > 0 && edge.at.length <= 20 &&
    edge.at.every(i => line(i) && i>edge.from.line && i<=edge.from.end &&
      from[i-1]?.includes(edge.surface)), 'Source occurrence mismatch');
  if (edge.relation === 'definition-unfold') {
    require(edge.to.kind === 'def' && edge.at.every(i => from[i-1].trim() === 'unfold '+edge.surface),
      'Not an explicit definition unfold');
  } else if (edge.relation === 'definition-simplification') {
    require(edge.to.kind === 'def' && edge.at.every(i =>
      from[i-1].trim().startsWith('dsimp [') && from[i-1].includes(edge.surface)),
      'Not an explicit definition simplification');
  } else {
    require(edge.relation === 'theorem-invocation' && ['lemma','theorem'].includes(edge.to.kind),
      'Not a theorem/lemma endpoint');
  }
  if (edge.annotation === 'explicit-source-use') {
    require(edge.localPremise && edge.localPremise.repo===edge.from.repo &&
      edge.localPremise.revision===edge.from.revision &&
      edge.localPremise.path===edge.to.path && edge.localPremise.blob===edge.to.blob &&
      edge.localPremise.name===edge.to.name, 'Native premise pin mismatch');
    pinned(edge.localPremise,read);
  } else {
    require(edge.annotation==='elaborator-occurrence' && edge.from.repo===edge.to.repo &&
      edge.from.revision===edge.to.revision, 'Historical premise pin mismatch');
  }
  return {from:endpoint(edge.from),to:endpoint(edge.to),relation:edge.relation,
    evidence:edge.annotation,occurrenceLines:[...new Set(edge.at)].sort((a,b)=>a-b),
    proofBodyClosure:'not-established',kernelReplay:'not-observed',adoption:'not-established'};
}
export function resolveHistoricalDojo(data,read) {
  const h=data?.historical,v=data?.viewer;
  require(data?.schema===1 && h?.doi==='10.5281/zenodo.12740403' && h.version==='v10' &&
    h.license==='CC-BY-2.0' && h.liveProvider==='unavailable' &&
    h.officialChecksumVerified===false &&
    /^[a-f0-9]{64}$/.test(h.sha256) && sha(h.mirrorRevision) &&
    h.rows===2000 && h.bytes===7129686 && h.control?.rowIndex===0 &&
    h.control.tracedTactics===0 && h.control.node.revision===h.sourceRevision,
    'Invalid historical sample receipt');
  pinned(h.control.node,read);
  require(v?.viewerRevisionVerified===false && sha(v.observedRepositoryHead) &&
    Array.isArray(v.observations) && v.observations.length===2 &&
    v.observations.every(e => e.from.revision===h.sourceRevision &&
      e.annotation==='elaborator-occurrence'), 'Invalid viewer observation scope');
  require(Number.isSafeInteger(h.annotatedRows) && h.annotatedRows>=2 &&
    h.annotatedRows<=h.rows && Array.isArray(h.observations) && h.observations.length===2,
    'Invalid raw trace scope');
  const rows=new Set();
  const raw=h.observations.map(e=>{
    require(Number.isSafeInteger(e.rowIndex) && e.rowIndex>=0 && e.rowIndex<h.rows &&
      Number.isSafeInteger(e.tacticIndex) && e.tacticIndex>=0 &&
      !rows.has(e.rowIndex) && e.from.revision===h.sourceRevision &&
      e.annotation==='elaborator-occurrence', 'Invalid raw row receipt');
    rows.add(e.rowIndex);
    const a=normalizeDojoTactic(e.tuple);
    require(a.length===1 && a[0].name===e.to.name && a[0].path===e.to.path &&
      a[0].start[0]===e.to.line && a[0].surface===e.surface, 'Raw premise pin mismatch');
    return {...resolveEdge(e,read),provenance:'immutable-mirror-split',
      rowIndex:e.rowIndex,tacticIndex:e.tacticIndex};
  });
  const edges=[...raw,...v.observations.map(e=>({...resolveEdge(e,read),
    provenance:'filtered-viewer-unpinned'}))];
  require(data.native?.annotation==='explicit-source-use', 'Missing native control');
  edges.push({...resolveEdge(data.native,read),provenance:'native-source'});
  require(new Set(edges.map(e=>[e.from,e.to,e.relation].join('\0'))).size===edges.length,
    'Duplicate pinned relationship');
  return {archiveStatus:'one-immutable-mirror-split-read',archiveRows:h.rows,
    annotatedRows:h.annotatedRows,liveProvider:h.liveProvider,control:{tracedTactics:0,inferredDependencyAbsence:false},
    viewerStatus:'observed-unpinned-viewer-source-corroborated',edges};
}
