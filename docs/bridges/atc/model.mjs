// SPDX-License-Identifier: 0BSD
// Exact source observation adapter. Independent report ≠ our own kernel replay.
export const repo='openai/math'
export const revision='a2bbc6fd79ca59f967fa6599169d1e688ca75185'
export const report='https://math.mit.edu/~drew/arithmetic-tensor-curve/'
const expected={
  "HeckeRiemannHypothesis": {
    "title": "Hecke Riemann hypothesis",
    "theorem": "OAI.NumberTheory.Langlands.HeckeLFunctions.HeckeFront.heckeRiemannHypothesis",
    "challenge": {
      "path": "lean/ComparatorChallenges/HeckeRiemannHypothesis.lean",
      "blob": "83f60404db90b678fbaf47789b2ca7094b4ea834",
      "line": 24,
      "lines": 41
    },
    "configuration": {
      "path": "lean/ComparatorChallenges/HeckeRiemannHypothesis.json",
      "blob": "fd3a3fa5fdd23582ff8eb11ba592873c89306e5d"
    },
    "solution": {
      "path": "lean/OAI/NumberTheory/Langlands/Challenges/HeckeRiemannHypothesis.lean",
      "blob": "8c5418f04aa79f78506b74b588a0d98652031fc5",
      "line": 25,
      "module": "OAI.NumberTheory.Langlands.Challenges.HeckeRiemannHypothesis"
    }
  },
  "UnramifiedFontaineMazur": {
    "title": "Unramified Fontaine–Mazur",
    "theorem": "OAI.NumberTheory.Langlands.WeightMonodromy.finiteImageOfUnramifiedAtP",
    "challenge": {
      "path": "lean/ComparatorChallenges/UnramifiedFontaineMazur.lean",
      "blob": "d7d194947ee141039697eceb31f17e520e96a7f8",
      "line": 14,
      "lines": 26
    },
    "configuration": {
      "path": "lean/ComparatorChallenges/UnramifiedFontaineMazur.json",
      "blob": "24bbdce03ffbd15cd6b3825e3b2d4d0874090fa5"
    },
    "solution": {
      "path": "lean/OAI/NumberTheory/Langlands/Challenges/UnramifiedFontaineMazur.lean",
      "blob": "bc9734092b9d2bb7db1a8049643c699cf5df092f",
      "line": 21,
      "module": "OAI.NumberTheory.Langlands.Challenges.UnramifiedFontaineMazur"
    }
  },
  "GeneralizedRamanujan": {
    "title": "Generalized Ramanujan",
    "theorem": "OAI.NumberTheory.Langlands.Challenges.generalizedRamanujan",
    "challenge": {
      "path": "lean/ComparatorChallenges/GeneralizedRamanujan.lean",
      "blob": "65b682ff0f885078a609ea05ab323a7e5639ffe7",
      "line": 314,
      "lines": 325
    },
    "configuration": {
      "path": "lean/ComparatorChallenges/GeneralizedRamanujan.json",
      "blob": "41babbc575a2b804662d40eb53d77ef28fc97c30"
    },
    "solution": {
      "path": "lean/OAI/NumberTheory/Langlands/Challenges/GeneralizedRamanujan.lean",
      "blob": "aad81afdcbd455b9156cf8da5222298a392a799c",
      "line": 245,
      "module": "OAI.NumberTheory.Langlands.Challenges.GeneralizedRamanujan"
    }
  },
  "GrandRiemannHypothesis": {
    "title": "Grand Riemann hypothesis",
    "theorem": "OAI.NumberTheory.Langlands.Challenges.grandRiemannHypothesis",
    "challenge": {
      "path": "lean/ComparatorChallenges/GrandRiemannHypothesis.lean",
      "blob": "e9998275ff949fb1ca9d36a2a825d39f46bb5316",
      "line": 317,
      "lines": 328
    },
    "configuration": {
      "path": "lean/ComparatorChallenges/GrandRiemannHypothesis.json",
      "blob": "39cbf99b36f34140b5b3e2a6be194d8d5c676dd6"
    },
    "solution": {
      "path": "lean/OAI/NumberTheory/Langlands/Challenges/GrandRiemannHypothesis.lean",
      "blob": "e3edacffae2bbcfd88f9f337e9b0d9f1f7f92f8a",
      "line": 38,
      "module": "OAI.NumberTheory.Langlands.Challenges.GrandRiemannHypothesis"
    }
  },
  "StrongArtin": {
    "title": "Strong Artin",
    "theorem": "OAI.NumberTheory.Langlands.Challenges.strongArtin",
    "challenge": {
      "path": "lean/ComparatorChallenges/StrongArtin.lean",
      "blob": "6a70660868199c07192eab41ccbfcafeb7049c67",
      "line": 329,
      "lines": 342
    },
    "configuration": {
      "path": "lean/ComparatorChallenges/StrongArtin.json",
      "blob": "26d341f570e3fe55ff64e28af4bd7dfed81e7c69"
    },
    "solution": {
      "path": "lean/OAI/NumberTheory/Langlands/Challenges/StrongArtin.lean",
      "blob": "5cabd29bc34ca8edd13d5be57f611e3b8e31560a",
      "line": 51,
      "module": "OAI.NumberTheory.Langlands.Challenges.StrongArtin"
    }
  },
  "LanglandsFunctoriality": {
    "title": "Langlands functoriality",
    "theorem": "OAI.NumberTheory.Langlands.Challenges.langlandsFunctoriality",
    "challenge": {
      "path": "lean/ComparatorChallenges/LanglandsFunctoriality.lean",
      "blob": "eb4533f68f8dcd70561fcbb1a8f4531133489300",
      "line": 312,
      "lines": 327
    },
    "configuration": {
      "path": "lean/ComparatorChallenges/LanglandsFunctoriality.json",
      "blob": "114bef658bafcb95dcca9698b77960ecab1d117d"
    },
    "solution": {
      "path": "lean/OAI/NumberTheory/Langlands/Challenges/LanglandsFunctoriality.lean",
      "blob": "ebe99a38d2a7c12bef691b8a000959248228703b",
      "line": 36,
      "module": "OAI.NumberTheory.Langlands.Challenges.LanglandsFunctoriality"
    }
  },
  "GlobalLanglandsGroup": {
    "title": "Global Langlands group",
    "theorem": "OAI.NumberTheory.Langlands.Challenges.globalLanglandsGroup",
    "challenge": {
      "path": "lean/ComparatorChallenges/GlobalLanglandsGroup.lean",
      "blob": "c9b16c5ad8c3b7fff85bf45232a27aab8416de45",
      "line": 381,
      "lines": 391
    },
    "configuration": {
      "path": "lean/ComparatorChallenges/GlobalLanglandsGroup.json",
      "blob": "9b769a8a034afeb80e429aa39fc82e92d1f07387"
    },
    "solution": {
      "path": "lean/OAI/NumberTheory/Langlands/Challenges/GlobalLanglandsGroup.lean",
      "blob": "9e315db4bb966d73663e677e90aefcc0f5e80b04",
      "line": 95,
      "module": "OAI.NumberTheory.Langlands.Challenges.GlobalLanglandsGroup"
    }
  },
  "WeightMonodromy": {
    "title": "Weight–monodromy",
    "theorem": "OAI.NumberTheory.Langlands.Challenges.GaloisTheory.weightMonodromy",
    "challenge": {
      "path": "lean/ComparatorChallenges/WeightMonodromy.lean",
      "blob": "f5c14d30729cbe21db3507bea659fa685f27491b",
      "line": 560,
      "lines": 573
    },
    "configuration": {
      "path": "lean/ComparatorChallenges/WeightMonodromy.json",
      "blob": "29200a8bb1ef9743b10427762f095fb40d240e4c"
    },
    "solution": {
      "path": "lean/OAI/NumberTheory/Langlands/Challenges/WeightMonodromy.lean",
      "blob": "2204ac6add489d848132cd86000a3c87465aff3d",
      "line": 571,
      "module": "OAI.NumberTheory.Langlands.Challenges.WeightMonodromy"
    }
  },
  "GaloisReciprocity": {
    "title": "Galois reciprocity",
    "theorem": "OAI.NumberTheory.Langlands.Challenges.GaloisTheory.galoisReciprocity",
    "challenge": {
      "path": "lean/ComparatorChallenges/GaloisReciprocity.lean",
      "blob": "0901dc232dca4848485eb991108c5e86ac67f58a",
      "line": 1168,
      "lines": 1180
    },
    "configuration": {
      "path": "lean/ComparatorChallenges/GaloisReciprocity.json",
      "blob": "ede1676a731ad32b26396ac5a7766ee3abfa35fa"
    },
    "solution": {
      "path": "lean/OAI/NumberTheory/Langlands/Challenges/GaloisReciprocity.lean",
      "blob": "9887450b1e5d0522176656b0b1cd262ccd0e9c69",
      "line": 501,
      "module": "OAI.NumberTheory.Langlands.Challenges.GaloisReciprocity"
    }
  },
  "HasseWeil": {
    "title": "Hasse–Weil",
    "theorem": "OAI.NumberTheory.Langlands.Challenges.Hasse.hasseWeil",
    "challenge": {
      "path": "lean/ComparatorChallenges/HasseWeil.lean",
      "blob": "15ca6163569576386a4696682721e186bdd365fc",
      "line": 391,
      "lines": 404
    },
    "configuration": {
      "path": "lean/ComparatorChallenges/HasseWeil.json",
      "blob": "9b3eb90e60b5000d020a2fe580bd308891975272"
    },
    "solution": {
      "path": "lean/OAI/NumberTheory/Langlands/Challenges/HasseWeil.lean",
      "blob": "0382e47ca00c6b8512dda3e04fc319ef43e43a44",
      "line": 346,
      "module": "OAI.NumberTheory.Langlands.Challenges.HasseWeil"
    }
  },
  "BlochKato": {
    "title": "Bloch–Kato",
    "theorem": "OAI.NumberTheory.Langlands.Challenges.GaloisTheory.blochKato",
    "challenge": {
      "path": "lean/ComparatorChallenges/BlochKato.lean",
      "blob": "5278434b63047e7b9d63cec4ded83855975893e5",
      "line": 649,
      "lines": 661
    },
    "configuration": {
      "path": "lean/ComparatorChallenges/BlochKato.json",
      "blob": "dcad28b841a5ca20f1fba351d1ba970d4a9cc5b7"
    },
    "solution": {
      "path": "lean/OAI/NumberTheory/Langlands/Challenges/BlochKato.lean",
      "blob": "d78e037dafdda4fc762950a3c4d0db31474b4dd2",
      "line": 285,
      "module": "OAI.NumberTheory.Langlands.Challenges.BlochKato"
    }
  }
}
const sources=[
  {
    "path": "history.md",
    "blob": "46b5d8f947bb508dc80f8b37d37bae998912667f"
  },
  {
    "path": "CONTENTS.md",
    "blob": "89355037a3d6f344f8492c1ed63ff59bf2e1099c"
  },
  {
    "path": "preprints/The-arithmetic-tensor-curve-December-30-2026/guide/README.md",
    "blob": "d9d57a91a842a9f0279486e94d7a169bac27b0d6"
  },
  {
    "path": "preprints/The-arithmetic-tensor-curve-December-30-2026/guide/guide.tex",
    "blob": "6b02af4e05f9a09018feee900c18c3d26042a64f"
  },
  {
    "path": "lean/lean-toolchain",
    "blob": "ba8ebf2dbaf6a668cd2a0e086186d6d569b69ff5"
  },
  {
    "path": "lean/lake-manifest.json",
    "blob": "96a8aea368379c8c445bd622c6b98fde7659f45e"
  }
]
const checks=[
  {
    "code": "challenge-export",
    "label": "Challenge export",
    "kind": "artifact preparation",
    "version": "Lean 4.34.1"
  },
  {
    "code": "comparator",
    "label": "Comparator",
    "kind": "statement/axiom comparison and kernel",
    "version": "Lean 4.36.0"
  },
  {
    "code": "con-leche-compare",
    "label": "con-leche --compare",
    "kind": "statement comparison and kernel",
    "version": "Lean 4.37.0-rc2"
  },
  {
    "code": "con-ron-compare",
    "label": "con-ron --compare",
    "kind": "statement comparison and kernel",
    "version": "Lean 4.37.0-rc2"
  },
  {
    "code": "lean-paranoid",
    "label": "Lean paranoid",
    "kind": "export kernel check",
    "version": "Lean 4.36.0"
  },
  {
    "code": "nanoda",
    "label": "nanoda",
    "kind": "export kernel check",
    "version": "Lean 4.36.0"
  },
  {
    "code": "con-leche",
    "label": "con-leche",
    "kind": "export kernel check",
    "version": "Lean 4.37.0-rc2"
  },
  {
    "code": "con-ron",
    "label": "con-ron",
    "kind": "export kernel check",
    "version": "Lean 4.37.0-rc2"
  }
]
const context={
  "challengeFiles": 11,
  "challengeLines": 4598,
  "reportedPasses": 88,
  "reportedSelectedChecks": 88,
  "repoModules": 53886,
  "uncompressedExportsGB": 130.7,
  "firstMemoryStoppedThenSelectedSuccess": 9,
  "olderKernelVersionDeclines": "Earlier con-leche/con-ron versions declined a type kind; the selected accepted runs used 4.37.0-rc2.",
  "classicalSemanticEquivalence": "not-assessed",
  "glnSemanticEquivalence": "not-assessed",
  "liblibFreshReplay": false,
  "largeExportsMirrored": false
}
const fail=(ok,m)=>{if(!ok)throw Error('ATC evidence: '+m)}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const only=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join('|')===[...keys].sort().join('|')
export function validate(data){
 fail(only(data,['schemaVersion','scope','source','reportContext','checks','entries'])&&data.schemaVersion===1&&data.scope==='Independent verifier-reported exact challenge outcomes; not a LibLib replay or a review of classical statements','scope')
 const s=data.source
 fail(only(s,['repo','revision','family','report','reportUpdatedAt','verifier','author','lean','mathlib','permittedAxioms','relatedArtifacts'])&&s.repo===repo&&s.revision===revision&&s.family===389&&s.report===report&&s.verifier==='Andrew V. Sutherland'&&s.author==='OpenAI arithmetic tensor curve authors'&&s.reportUpdatedAt==='2027-01-01T16:55:00Z'&&s.lean==='4.34.1'&&s.mathlib==='d13f23b723b8a846827a245b89c10fc7d3f11612'&&same(s.permittedAxioms,['propext','Classical.choice','Quot.sound'])&&same(s.relatedArtifacts,sources),'source pin')
 fail(same(data.reportContext,context)&&same(data.checks,checks),'report/counter/tool scope')
 fail(Array.isArray(data.entries)&&data.entries.length===Object.keys(expected).length&&new Set(data.entries.map(x=>x.id)).size===data.entries.length,'challenge identity')
 for(const entry of data.entries){
  fail(only(entry,['id','title','theorem','challenge','configuration','solution','reportedChecks','semanticEquivalence'])&&Object.hasOwn(expected,entry.id),'entry shape')
  const e=expected[entry.id]
  fail(same({title:entry.title,theorem:entry.theorem,challenge:entry.challenge,configuration:entry.configuration,solution:entry.solution},e),'challenge/configuration/solution pin')
  fail(entry.semanticEquivalence==='not-assessed'&&same(entry.reportedChecks,checks.map(c=>({code:c.code,status:'pass',exit:0}))),'reported checks or semantic comparison')
 }
 fail(data.entries.reduce((n,e)=>n+e.challenge.lines,0)===4598,'line count')
 return data
}
export function summary(data,rows=data.entries){
 const ids=new Set(rows.map(e=>e.id));const entries=data.entries.filter(e=>ids.has(e.id));const outcomes=entries.flatMap(e=>e.reportedChecks)
 return {challengeFiles:entries.length,lines:entries.reduce((s,e)=>s+e.challenge.lines,0),checks:outcomes.length,passes:outcomes.filter(c=>c.status==='pass').length}
}
export function select(data,q='',id=''){
 const norm=s=>s.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]/gu,'')
 const parts=q.trim().split(/\s+/).map(norm).filter(Boolean)
 if(q.trim()&&!parts.length)return []
 return data.entries.filter(e=>(!id||e.id===id)&&parts.every(p=>[e.id,e.title,e.theorem,e.solution.module].some(s=>norm(s).includes(p))))
}
export function artifactURL(entry,kind){
 fail(Object.hasOwn(expected,entry.id)&&['challenge','configuration','solution'].includes(kind)&&same(entry[kind],expected[entry.id][kind]),'unpinned artifact')
 const f=entry[kind]
 return 'https://github.com/'+repo+'/blob/'+revision+'/'+f.path+(f.line?'#L'+f.line:'')
}
