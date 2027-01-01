// SPDX-License-Identifier: 0BSD
// Rebuild two flows from exported rows independently of the Python collector.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
const get=p=>JSON.parse(readFileSync(join(process.argv[2],'frontier',p),'utf8'))
const d=get('index.json')
const count=n=>{assert(Number.isSafeInteger(n)&&n>=0);return n}
console.log('import LibLib.Frontier\nopen LibLib.Frontier\n#print axioms LibLib.Frontier.balance')
for(const [i,p] of d.projects.entries()){
  assert(/^data\/[\w.-]+\.json$/.test(p.records))
  const rows=get(p.records)
  assert.equal(rows.filter(x=>x[5]!=='removed').length,p.current)
  assert.equal(rows.filter(x=>x[5]!=='removed'&&x[4]==='gap').length,p.gaps)
  for(const row of rows){
    const [,,,,status,delta,,previous]=row
    if(delta==='closed')assert(previous==='gap'&&status==='body')
    if(delta==='reopened')assert(previous==='body'&&status==='gap')
  }
  if(!p.base){assert(rows.every(x=>x[5]==='baseline'));continue}
  for(const [kind,[before,after,enter,exit]] of Object.entries({
    stock:[p.before,p.current,p.added,p.removed],
    gaps:[p.oldGaps,p.gaps,p.entered,p.exited]
  })){
    const weights=[0,0,0,0]
    for(const [,,,,status,delta,,previous] of rows){
      const a=kind==='stock'?Boolean(previous):previous==='gap'
      const b=delta!=='removed'&&(kind==='stock'||status==='gap')
      weights[2*Number(a)+Number(b)]++
    }
    const name='flow'+kind+i
    const ts=weights.map((n,k)=>'⟨'+Boolean(k&2)+', '+Boolean(k&1)+', '+n+'⟩')
    console.log('def '+name+' : List Transition := ['+ts.join(', ')+']')
    for(const [selector,n] of [['Transition.was',before],['Transition.now',after],['arrivals',enter],['departures',exit]]){
      console.log('example : mass '+selector+' '+name+' = '+count(n)+' := rfl')
    }
    console.log('example : '+before+' + '+enter+' = '+after+' + '+exit+' := balance '+name)
  }
}
