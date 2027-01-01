// SPDX-License-Identifier: 0BSD
import assert from 'node:assert/strict';
import test from 'node:test';
import {bridgeHints,bridgeNote,isGln} from '../docs/search/bridge-links.mjs';

test('the bridge note matches only the GLₙ project and links the MIT revision',()=>{
  assert.ok(isGln('ConstantTerm/GLN'));
  for(const repo of ['another/gln','constantterm/gln-fork','gitlab.com:constantterm/gln',undefined])
    assert.equal(isGln(repo),false);
  const note=bridgeNote((label,url)=>({label,url}));
  assert.equal(note[0].url,'../bridges/');
  assert.equal(note[2].url,'https://github.com/constantterm/gln/tree/2e2c0bfdd88ec0fd0bc137d3b503558aeb2d7474');
});

test('related statements keep query text and cannot overwrite later search results',async()=>{
  const a={};
  const slow=Promise.withResolvers();
  const show=bridgeHints(a,q=>{
    if(q==='old')return slow.promise;
    if(q==='offline')throw Error('No index');
    return q==='missing'?0:1;
  });
  const pending=show('old');
  await show('  Riemann & Δ  ');
  assert.equal(a.hidden,false);
  assert.equal(a.href,'../bridges/?q=Riemann+%26+%CE%94');
  assert.match(a.textContent,/1 matching statement /);
  slow.resolve(20);
  await pending;
  assert.equal(a.href,'../bridges/?q=Riemann+%26+%CE%94');
  for(const q of ['missing','offline','']) {
    await show('Selberg');
    await show(q);
    assert.equal(a.hidden,true);
  }
});
