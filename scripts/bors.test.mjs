import test from 'node:test';import assert from 'node:assert/strict';import {parseHistory,matchBors} from './bors.mjs';
const lib={id:'mathlib',repo:'leanprover-community/mathlib4'},head='8925ce551b37bcbbcbae8d83fd7e2cbf1fed6f5f',title='chore(verso): update citation syntax in the module docstring snippet',at='2026-12-28T21:50:00Z',close='2026-12-28T15:30:41Z',stamp=Math.floor(Date.parse(close)/1000);
const p={number:47938,state:'closed',base:{ref:'master'},title:'[Merged by Bors] - '+title,closed_at:close,merged_at:null};
const history=parseHistory(head+'\t'+stamp+'\t'+title+' (#47938)');
test('actual sample: canonical history matched title, PR number, close time',()=>assert.deepEqual(matchBors(lib,p,history,at),{commit:head,at:new Date(stamp*1000).toISOString(),method:'bors-canonical-history'}));
test('title marker alone does not establish landed',()=>assert.deepEqual(matchBors(lib,p,new Map(),at),{unresolved:true}));
test('legacy unmarked title matched canonical history',()=>assert.equal(matchBors(lib,{...p,title},history,at).commit,head));
test('wrong number, wrong title, wrong timing, native merge and nonmaster branch do not count',()=>{for(const raw of [{...p,number:7},{...p,title:'[Merged by Bors] - wrong'},{...p,closed_at:'2025-01-01'}])assert.equal(matchBors(lib,raw,history,at)?.unresolved,true);assert.equal(matchBors(lib,{...p,merged_at:close},history,at),null);assert.equal(matchBors(lib,{...p,base:{ref:'other'}},history,at),null)});
test('duplicate canonical suffix ambiguous; no guessed match',()=>assert.equal(matchBors(lib,p,parseHistory((head+'\t'+stamp+'\t'+title+' (#47938)\n').repeat(2)),at)?.unresolved,true));
