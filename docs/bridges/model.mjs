// SPDX-License-Identifier: 0BSD
// A statement points to one challenge. Check outcomes belong to that challenge only.
export const base = 'https://math.mit.edu/~drew/gln/bridges/'
export const challenges = {BridgesPCurvature:'p-curvature', BridgesLanglands:'Langlands', BridgesFurther:'Further'}
export const labels = {
  'challenge-export':'Challenge export', comparator:'Comparator',
  'con-leche-compare':'con-leche --compare', 'con-ron-compare':'con-ron --compare',
  'lean-paranoid':'Lean paranoid', nanoda:'nanoda',
  'con-leche-v4.37':'con-leche', 'con-ron-v4.37':'con-ron'
}
const late = 'hasseWeilAndRiemannHypothesisWithHodgeNumbersAndGaloisRepresentations_varieties'
const digest = s => typeof s==='string' && /^[a-f0-9]{64}$/.test(s)
const require = (ok,name) => { if(!ok) throw Error('Inconsistent GLₙ evidence · '+name) }
const unique = xs => new Set(xs).size===xs.length
export const folder = set => 'record/challenge-'+set.machine+'-statements/'
export function validate(d) {
  require(d.schemaVersion===1 && d.source===base+'index.html' &&
    d.commit==='2e2c0bfdd88ec0fd0bc137d3b503558aeb2d7474' && d.repository==='constantterm/gln' &&
    d.authors==='Andrew V. Sutherland and collaborators' && d.lean==='4.34.1' &&
    d.mathlib==='d13f23b723b8a846827a245b89c10fc7d3f11612' &&
    d.patch==='record/build-bridges/build-30dec/patch/patch.diff' &&
    d.axioms.join(',')==='propext,Classical.choice,Quot.sound','source')
  require(d.sha256['index.html']==='e6472796f5e58bbd6b0bf31dd7896d4cde619b1771707e7b19754fd4aa33d329' &&
    Object.values(d.sha256).every(digest),'manifest')
  require(d.rows.length===52 && unique(d.rows.map(r=>r.id)) && unique(d.rows.map(r=>r.statement)) &&
    d.rows.some(r=>r.id===late) && Object.keys(d.sets).length===3,'coverage')
  for (const [key,count] of Object.entries({BridgesPCurvature:2, BridgesLanglands:22, BridgesFurther:28})) {
    const set=d.sets[key], small=count===2
    require(set.machine===(count===28?28:24) && d.rows.filter(r=>r.challenge===key).length===count &&
      set.checks.length===8 && digest(d.sha256[folder(set)+key+'.lean']),key)
    for (const kind of ['challenge','solution']) {
      const e=set.exports[kind]
      require(digest(e.compressed) && digest(e.uncompressed),kind)
    }
    Object.keys(labels).forEach((code,i)=>{
      const c=set.checks[i], limited=!small && code.startsWith('con-ron')
      const suffix=code==='comparator'&&!small?'comparator-collect':code
      const path='record/check-bridges'+(count===28?'2':'')+'/'+key+'-'+suffix+'/log'
      require(c.check===code && c.log===path && digest(d.sha256[c.log]) &&
        c.status===(limited?'no-verdict':'pass') && c.exit===(limited?2:0) &&
        Number.isFinite(Date.parse(c.endedAt)),path)
    })
  }
  for (const r of d.rows) {
    require(/^\w+$/.test(r.id) && r.title && Object.hasOwn(d.topics,r.topic) &&
      Object.hasOwn(challenges,r.challenge) && /^GlnStatements\.\w+\.\w+$/.test(r.statement) &&
      r.review===(r.id===late?'unreviewed':'reviewed') &&
      !('checks' in r || 'score' in r || 'actorId' in r),r.id)
    require(/^Statements\/\w+\.lean$/.test(r.statementFile) && /^Bridges\/\w+\.lean$/.test(r.bridgeFile) &&
      /^record\/build-bridges\/[\w-]+\/bridges\d?-axioms\.txt$/.test(r.axiomLog) &&
      [r.axiomLog,folder(d.sets[r.challenge])+r.statementFile,'lean/'+r.statementFile,'lean/'+r.bridgeFile]
        .every(p=>digest(d.sha256[p])),r.id)
    require(r.results.length && unique(r.results) && r.results.every(n=>/^Results\.\w+$/.test(n) &&
      Number.isSafeInteger(d.results[n]) && d.results[n]>0),r.id)
  }
  return d
}

export function summary(data,rows=data.rows){
  const keys=[...new Set(rows.map(r=>r.challenge))]
  const checks=keys.flatMap(k=>data.sets[k].checks)
  return {statements:rows.length, topics:new Set(rows.map(r=>r.topic)).size, challenges:keys.length,
    reviewed:rows.filter(r=>r.review==='reviewed').length, passes:checks.filter(c=>c.status==='pass').length,
    noVerdicts:checks.filter(c=>c.status==='no-verdict').length, rejected:checks.filter(c=>c.status==='rejected').length}
}

const fold=s=>s.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').replaceAll('δ','delta').replaceAll('τ','tau').replace(/[^\p{L}\p{N}]/gu,'')
export function select(d,{q='',topic='',challenge='',review='',result=''}={}) {
  const terms=q.split(/\s+/).map(fold).filter(Boolean)
  if(q.trim()&&!terms.length)return []
  return d.rows.filter(r=>{
    if((topic && r.topic!==topic)||(challenge && r.challenge!==challenge)||
       (review && r.review!==review)||(result && !r.results.includes(result)))return false
    const fields=[r.title,r.topic,d.topics[r.topic],r.statement,'GlnBridges.'+r.id,r.statementFile,
      r.bridgeFile,r.challenge,d.repository,'GLₙ','Mathlib',d.authors]
    if(/results[. ]|_/i.test(q))fields.push(...r.results)
    const text=fields.map(fold)
    return terms.every(t=>text.some(s=>s.includes(t)))
  })
}
