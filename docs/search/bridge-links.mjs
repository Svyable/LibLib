// SPDX-License-Identifier: 0BSD
// A repository match is a way into the evidence, never a check of its inventory pin.
const gln='constantterm/gln';
const revision='2e2c0bfdd88ec0fd0bc137d3b503558aeb2d7474';
export const isGln=repo=>repo?.toLowerCase()===gln;
export function bridgeNote(link) {
  return [link('GLₙ bridges','../bridges/'),' · Sutherland’s team derived Mathlib-only statements from ',
    link('GLₙ at '+revision.slice(0,12),'https://github.com/'+gln+'/tree/'+revision),
    '. Compare statement reviews with checks of the derivations.'];
}

// Both directories can answer a related query even when they have no matching
// source rows. Keep this optional query outside all filters, counts and ordering.
let index;
async function countMatches(q) {
  index??=Promise.all([
    import('../bridges/model.mjs'),
    fetch(new URL('../bridges/gln.json',import.meta.url)).then(res=>{
      if(!res.ok)throw Error('Bridge index unavailable');
      return res.json();
    })
  ]).then(([{validate,select},raw])=>{
    const data=validate(raw);
    return q=>select(data,{q}).length;
  });
  return (await index)(q);
}
export function bridgeHints(anchor,count=countMatches) {
  let serial=0;
  return async query=>{
    const request=++serial,q=query.trim();
    anchor.hidden=true;
    if(q.length<3||/^(?:gln|constantterm(?:\/gln)?)$/i.test(q.normalize('NFKC')))return;
    try {
      const n=await count(q);
      if(serial!==request||!n)return;
      anchor.href='../bridges/?'+new URLSearchParams({q});
      anchor.textContent='GLₙ bridges · '+n+' matching statement'+(n===1?'':'s')+' →';
      anchor.hidden=false;
    } catch { /* Optional evidence cannot block source search. */ }
  };
}
