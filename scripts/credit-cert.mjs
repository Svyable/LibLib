// SPDX-License-Identifier: 0BSD
import {readFileSync} from 'node:fs'
import {rank} from '../docs/credit/ledger.mjs'
const data=JSON.parse(readFileSync('docs/credit/v1.json','utf8'))
const rows=rank(data)
const accepted=data.events.filter(e=>['documented','reviewed'].includes(e.status))
const list=accepted.map(e=>'⟨['+Object.entries(e.shares).map(([id,n])=>'("'+id+'", '+n+')').join(', ')+'], rfl⟩')
console.log('import LibLib.Credit\nopen LibLib.Credit\ndef pilot : List Event := ['+list.join(',\n')+']')
console.log('example : total (payouts pilot) = '+rows.reduce((s,r)=>s+r.total,0)+' := conserve pilot')
for(const row of rows)console.log('example : total ((payouts pilot).filter (fun s => s.1 == "'+row.id+'")) = '+row.total+' := by decide')
