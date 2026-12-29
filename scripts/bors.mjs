// SPDX-License-Identifier: 0BSD
// External merge receipts: only a closed PR matched to exact canonical first-parent history.
// Tau Ceti additionally requires a trusted, PR-specific bot landing receipt.
// A title marker, staging revision or unverified ancestry is not sufficient.
const strip=s=>String(s??'').replace(/^\[Merged by Bors\]\s*-\s*/i,'').trim();
const marker=/^\[Merged by Bors\]\s*-/;
const day=86400000,sha=/^[0-9a-f]{40,64}$/;
const policies=new Map([
 ['leanprover-community/mathlib4',{kind:'mathlib',base:'master',strategyVersion:'native-and-bors-v1'}],
 ['taucetiproject/tauceti',{kind:'tauceti',base:'main',strategyVersion:'native-and-bors-tauceti-v1'}]
]);
export function borsPolicy(lib){
 if(lib?.role==='fork'||typeof lib?.repo!=='string')return null;
 return policies.get(lib.repo.toLowerCase())??null;
}
export function parseHistory(text){
 const map=new Map();
 for(const line of text.split('\n')){
  const [commit,stamp,...rest]=line.split('\t'),subject=rest.join('\t');
  const m=subject.match(/^(.*) \(#([1-9][0-9]*)\)$/);
  if(!m||!sha.test(commit??'')||!/^\d+$/.test(stamp??''))continue;
  const number=Number(m[2]),date=new Date(Number(stamp)*1000);
  if(!Number.isSafeInteger(number)||!Number.isFinite(date.getTime()))continue;
  const item={commit,at:date.toISOString(),title:m[1].trim()};
  if(map.has(number))map.set(number,null); // multiple matching PR suffixes: do not guess
  else map.set(number,item);
 }
 return map;
}

const tauRepo='TauCetiProject/TauCeti',tauRepoId=1256881326;
const trustedBots=new Map([[337246530,'tau-ceti-bors[bot]'],[352291600,'tauceti-queue[bot]']]);
function expectedCommentUrl(number,id){
 return 'https://github.com/'+tauRepo+'/pull/'+number+'#issuecomment-'+id;
}
function verifyTauBot(p,canonical,comments,observedAt){
 if(!Array.isArray(comments))return null;
 const evidence=new Map(),closed=Date.parse(p.closed_at);
 for(const c of comments){
  const uid=c?.user?.id,login=trustedBots.get(uid);
  if(!login||c.user.login!==login||!Number.isSafeInteger(c.id)||c.id<1)continue;
  const url=c.html_url??c.url,when=Date.parse(c.created_at);
  if(url!==expectedCommentUrl(p.number,c.id)||!Number.isFinite(when)||when>Date.parse(observedAt)||
     when<Date.parse(canonical.at)||Math.abs(when-closed)>day)continue;
  const body=String(c.body??'').replace(/\r\n/g,'\n');
  if(!body.startsWith('Pull request successfully merged into main.\n\nBuild succeeded:'))continue;
  // The newer queue's landed marker is canonical and PR-specific. It can appear twice
  // in one comment; deduplicate identical markers, reject any inconsistent marker.
  // "Merged revision" describes a different revision and is deliberately ignored.
  const rawMarks=[...body.matchAll(/tauceti-queue landed:([^\s<>]+)/g)].map(m=>m[1]);
  if(uid===352291600||body.includes('tauceti-queue landed:')){
   const marks=rawMarks.map(m=>m.match(/^TauCetiProject\/TauCeti#([1-9][0-9]*):([1-9][0-9]*):([0-9a-f]{40,64})$/));
   if(!marks.length||marks.some(m=>!m||Number(m[1])!==p.number||m[3]!==canonical.commit)||
      new Set(rawMarks).size!==1)return null;
  }
  const item={repositoryId:tauRepoId,botId:uid,botCommentId:c.id,botCommentUrl:url,botCommentAt:c.created_at};
  if(evidence.has(c.id)&&JSON.stringify(evidence.get(c.id))!==JSON.stringify(item))return null;
  evidence.set(c.id,item);
 }
 // Conflicting or multiple distinct successful landing comments are not guessed.
 return evidence.size===1?[...evidence.values()][0]:null;
}

// Previously confirmed Tau Ceti external receipts are safe to retain only if their
// stored evidence belongs to the same PR/commit and a known bot identity.
export function validTauReceipt(r){
 const e=r?.externalEvidence,m=r?.id?.match(/^taucetiproject\/tauceti#([1-9][0-9]*)$/);
 return Boolean(m&&e&&e.repositoryId===tauRepoId&&trustedBots.has(e.botId)&&Number.isSafeInteger(e.botCommentId)&&
  e.botCommentId>0&&e.botCommentUrl===expectedCommentUrl(Number(m[1]),e.botCommentId)&&
  Number.isFinite(Date.parse(e.botCommentAt))&&Date.parse(e.botCommentAt)>=Date.parse(r.mergedAt)&&sha.test(e.canonicalHistoryHead??'')&&
  sha.test(r.mergeCommit??'')&&r.commitUrl==='https://github.com/'+tauRepo+'/commit/'+r.mergeCommit);
}

export function matchBors(lib,p,history,observedAt,botComments=null){
 const policy=borsPolicy(lib);
 if(!policy||p?.merged_at||p?.state!=='closed')return null;
 const marked=marker.test(p.title??'');
 if(p.base?.ref!==policy.base)return policy.kind==='tauceti'&&marked?{unresolved:true,reason:'noncanonical base'}:null;
 // For Tau Ceti require GitHub's actual base repository. Preserve the old Mathlib
 // API on historic/minimal records, while rejecting an explicitly wrong identity.
 const baseRepo=p.base?.repo?.full_name;
 if((baseRepo&&(typeof baseRepo!=='string'||baseRepo.toLowerCase()!==lib.repo.toLowerCase()))||
    (policy.kind==='tauceti'&&(!baseRepo||p.base?.repo?.id!==tauRepoId)))return marked?{unresolved:true,reason:'base repository mismatch'}:null;
 if(policy.kind==='tauceti'&&!marked)return null;
 const commit=history?.get(p.number);
 if(!commit)return marked?{unresolved:true}:null;
 const closed=Date.parse(p.closed_at),when=Date.parse(commit.at),observed=Date.parse(observedAt);
 if(!Number.isFinite(closed)||!Number.isFinite(when)||!Number.isFinite(observed)||when>observed||
    Math.abs(when-closed)>7*day||strip(p.title)!==commit.title)return {unresolved:true};
 if(policy.kind==='tauceti'){
  if(botComments===null)return {unresolved:true,needsBot:true,canonicalCandidate:commit.commit};
  const botEvidence=verifyTauBot(p,commit,botComments,observedAt);
  if(!botEvidence)return {unresolved:true,reason:'trusted landing receipt missing or ambiguous'};
  return {commit:commit.commit,at:commit.at,method:'bors-canonical-history',botEvidence};
 }
 return {commit:commit.commit,at:commit.at,method:'bors-canonical-history'};
}
