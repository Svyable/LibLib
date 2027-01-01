// SPDX-License-Identifier: 0BSD
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {compile} from './profiles.mjs'
const p={handle:'different-handle',entity_type:'researcher',avatar_url:'https://avatars.githubusercontent.com/u/3?v=4',
 connected_accounts:[{provider:'github',external_url:'https://github.com/Ada',external_handle:'Ada'}],
 attributions:[{role:'repo_owner',repo:'ada/Project',file_count:12,decl_count:47,paper_id:'a'}]}

// Identity-only owner observations enrich directory and Giga links, never rank.
const receiptRow={id:3,login:'Ada',handle:p.handle,repo:'Ada/Project',gigaRepo:'ada/Project',repoId:4,gigaExternalId:'Ada',gigaExternalURL:'https://github.com/Ada',gigaAvatarID:3,defaultBranch:'main',ownerType:'User',ownerId:3,ownerLogin:'Ada',visibility:'public',entity:'researcher',gigaRole:'repo_owner',repoHead:'b'.repeat(40),githubMetadataURL:'https://api.github.com/repos/Ada/Project',repoHeadURL:'https://github.com/Ada/Project/tree/'+'b'.repeat(40),observedAt:'2026-12-30T20:00:00Z'}
const envelope={schema:1,scope:'public-repo-owner-association-only',credit:0,gigaSource:{repo:'ricfulop/mit-cba-gigalean',commit:'a'.repeat(40),path:'api/profiles.json',blob:'c'.repeat(40)},rows:[receiptRow]}
const seedProfile={...p,connected_accounts:[{...p.connected_accounts[0],external_id:'Ada'}]}
const inputs={registry:{libraries:[]},receipts:{observedAt:'2026-12-30',coverage:[],records:[]},world:{groups:[]},ledger:{version:1,profiles:{},events:[]},seed:{profiles:[seedProfile]},identityObservations:envelope}
test('identity-only seed links public repo-owner without any contribution or score',()=>{
 const d=compile(inputs);const a=d.shards[3][3];assert.equal(d.meta.identityOnly,1);assert.equal(d.meta.primary,0);assert.equal(d.meta.accounts,1)
 assert.deepEqual(d.index[0],[3,'Ada',0,0,0,0,0,0,0,0,0,0,0,0,0]);assert.equal(a.place,null)
 assert.equal(a.identityOnly,true);assert.equal(a.identityAssociation.receipt.repoId,4);assert.equal(d.links[3],seedProfile.handle)
 assert.match(a.giga.match,/discovery-only; no contribution observations/);assert.deepEqual([a.merges,a.world,a.reviews,a.contributions],[[],[],[],[]])
 assert.deepEqual([a.giga.files,a.giga.decls],[12,47]);assert.equal(d.directory[0][6],3)
})
test('identity-only rows cannot create duplicate, stale or conflicting links or score',()=>{
 const withProfile=profiles=>compile({...inputs,seed:{profiles}})
 assert.equal(withProfile([{...seedProfile,attributions:[]}]).meta.accounts,0)
 assert.equal(withProfile([{...seedProfile,avatar_url:'https://avatars.githubusercontent.com/u/4'}]).meta.accounts,0)
 assert.equal(withProfile([seedProfile,{...seedProfile,handle:'other'}]).meta.accounts,0)
 assert.equal(withProfile([{...seedProfile,entity_type:'organization'}]).meta.accounts,0)
 assert.equal(withProfile([{...seedProfile,connected_accounts:[{...seedProfile.connected_accounts[0],external_url:'https://github.com.Other/Ada'}]}]).meta.accounts,0)
 const existing=compile({...inputs,world:{groups:[{repo:'Ada/Project',rows:[[3,'Ada',7]]}]}})
 assert.equal(existing.meta.identityOnly,0);assert.equal(existing.meta.accounts,1);assert.equal(existing.shards[3][3].identityOnly,undefined);assert.equal(existing.index[0][11],7)
 assert.equal(compile({...inputs,world:{groups:[{repo:'Ada/Project',rows:[[9,'Ada',1]]}]}}).meta.identityOnly,0)
 for(const patch of [{ownerId:4},{visibility:'private'},{gigaRole:'author'},{ownerType:'Organization'},{repoHead:'main'},{gigaExternalURL:'https://github.com/Other'},{gigaAvatarID:4},{githubMetadataURL:'https://example.com/'},{repoHeadURL:'https://example.com/'}])assert.throws(()=>compile({...inputs,identityObservations:{...envelope,rows:[{...receiptRow,...patch}]}}),/Invalid GigaLean identity observations/)
 assert.throws(()=>compile({...inputs,identityObservations:{...envelope,credit:1}}),/Invalid GigaLean/)
 assert.throws(()=>compile({...inputs,identityObservations:{...envelope,rows:[receiptRow,{...receiptRow}]}}),/duplicate or ambiguous/)
})
