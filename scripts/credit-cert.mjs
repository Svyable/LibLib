// SPDX-License-Identifier: 0BSD
import {readFileSync} from 'node:fs'
import {rank,ancestry} from '../docs/credit/ledger.mjs'
const data=JSON.parse(readFileSync('docs/credit/v1.json','utf8'))
const rows=rank(data)
const accepted=data.events.filter(e=>['documented','reviewed'].includes(e.status))
const list=accepted.map(e=>'⟨['+Object.entries(e.shares).map(([id,n])=>'("'+id+'", '+n+')').join(', ')+'], rfl⟩')
console.log('import LibLib.Credit\nopen LibLib.Credit\nset_option maxRecDepth 8192\nset_option maxHeartbeats 2000000\ndef pilot : List Event := ['+list.join(',\n')+']')
console.log('example : total (payouts pilot) = '+rows.reduce((s,r)=>s+r.total,0)+' := conserve pilot')
for(const row of rows)console.log('example : total ((payouts pilot).filter (fun s => s.1 == "'+row.id+'")) = '+row.total+' := by decide')

// Independently reduce the complete ancestry of each accepted event in Lean.
// Applications reject duplicate IDs and require parents to precede children.
const str=JSON.stringify
const ids=xs=>'['+xs.map(x=>str(x)).join(', ')+']'
const nodes=accepted.map((e,i)=>'⟨'+str(e.id)+', '+ids(e.links)+', '+list[i]+'⟩')
console.log('def works : List Work := ['+nodes.reverse().join(',\n')+']')
console.log('example : (works.map Work.id).Nodup := by decide')
for(const e of accepted){
  const path=ancestry(data,[e.id]).map(a=>a.id).reverse()
  console.log('example : (lineage ['+str(e.id)+'] works).map Work.id = '+ids(path)+' := by decide')
}
