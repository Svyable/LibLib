// SPDX-License-Identifier: 0BSD
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {breakdown,excluding} from '../docs/profiles/breakdown.mjs'
import {surveyObservations,addIdentityOnly} from './profile-identity.mjs'
test('the same project is removed for all accounts, zeroes drop out and ties survive',()=>{
  const index=[[1,'one',5],[2,'two',4],[3,'three',3],[4,'four',2]]
  const diff=[[1,2],[2,1],[3,3]]
  assert.deepEqual(excluding(index,2,diff),{score:3,n:3,rank:1,total:6})
  assert.deepEqual(excluding(index,3,diff),{score:0,n:3,rank:null,total:6})
  assert.deepEqual(excluding(index,4,diff),{score:2,n:3,rank:3,total:6})
  for(const invalid of [[[2,5]],[[1,-1]],[[5,1]],[[2,1],[2,1]]])assert.throws(()=>excluding(index,2,invalid))
})
test('the primary evidence breakdown separates forks and keeps per-project and matched counts',()=>{
  const a={id:15,merges:[['day','A/B',1,0],['day','X/Y',2,1],['day','A/B',3,0,'tauceti-queue']]}
  assert.deepEqual(breakdown([a]),{projects:[['A/B',[[15,2]]]],canonical:[[15,1]],methods:[['tauceti-queue',1]]})
})
test('a survey owner requires corroborating IDs, matching repository and unique GitHub connection',()=>{
  const profile={handle:'ada',entity_type:'researcher',avatar_url:'https://avatars.githubusercontent.com/u/17',
    connected_accounts:[{provider:'github',external_handle:'Ada',external_id:'Ada',external_url:'https://github.com/Ada'}],
    attributions:[{repo:'Ada/Project',role:'repo_owner'}]}
  const seed={profiles:[profile]}, survey={pages:[['range',1,'2026-12-30',1,'a'.repeat(64)]],rows:[[99,'Ada/Project',17,false,0]]}
  assert.equal(surveyObservations(survey,seed).length,1)
  for(const r of [[99,'Ada/Project',18,false,0],[99,'Ada/Project',17,true,0],[99,'Ada/Other',17,false,0],[99,'Ada/Project',17,false,1]])
    assert.equal(surveyObservations({...survey,rows:[r]},seed).length,0)
  assert.equal(addIdentityOnly({survey,seed:{profiles:[profile,{...profile}]},people:new Map(),ensure:()=>{throw Error('ambiguous')}}),0)
  const accounts=[]
  assert.equal(addIdentityOnly({survey,seed,people:new Map(),ensure:(id,login)=>{const row={id,login};accounts.push(row);return row}}),1)
  assert.equal(accounts[0].identityOnly,true)
  assert.equal(accounts[0].identityAssociation.receipt.repoId,99)
})
