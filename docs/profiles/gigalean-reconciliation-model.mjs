// SPDX-License-Identifier: 0BSD
// Source membership and revision equality only: never contribution credit.
const sha=v=>typeof v==='string'&&/^[0-9a-f]{40}$/.test(v);
const count=v=>Number.isSafeInteger(v)&&v>=0;
const slug=v=>typeof v==='string'&&/^[\w-]+\/[\w.-]+$/.test(v)&&!v.split('/').some(x=>x==='.'||x==='..');
const date=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
export function validateReconciliation(d){
 if(d?.schema!==1||!count(d.subject?.id)||!d.subject.id||typeof d.subject.login!=='string'||!/^[\w-]+$/.test(d.subject.login)||typeof d.subject.gigaHandle!=='string'||!/^[\w-]+$/.test(d.subject.gigaHandle)||d.subject.providerAccountVerified!==false||!date(d.observedAt)||typeof d.scope!=='string'||!d.scope)throw Error('Invalid subject/scope');
 const p=d.provider;
 if(p?.repo!=='ricfulop/mit-cba-gigalean'||!sha(p.revision)||p.license!=='MIT'||!sha(p.licenseBlob)||p.profile?.path!=='api/profiles.json'||!sha(p.profile.blob)||!date(p.profile.generatedAt)||!count(p.profile.allProfiles)||p.catalog?.path!=='api/repos.json'||!sha(p.catalog.blob)||!date(p.catalog.checkedAt)||Date.parse(p.profile.generatedAt)>Date.parse(d.observedAt)||Date.parse(p.catalog.checkedAt)>Date.parse(d.observedAt))throw Error('Invalid provider snapshot');
 if(!Array.isArray(d.rows)||!d.rows.length)throw Error('Missing bounded observations');
 const ids=new Set(),repos=new Set();
 for(const r of d.rows){
  if(!slug(r.repo)||r.repo.split('/')[0].toLowerCase()!==d.subject.login.toLowerCase()||!count(r.repositoryId)||!r.repositoryId||r.ownerId!==d.subject.id||r.ownerType!=='User'||r.public!==true||r.archived!==false||typeof r.fork!=='boolean'||(r.fork?!slug(r.parent)||r.parent.toLowerCase()===r.repo.toLowerCase():r.parent!==null)||typeof r.branch!=='string'||!r.branch||!sha(r.head)||!sha(r.tree)||ids.has(r.repositoryId)||repos.has(r.repo.toLowerCase()))throw Error('Invalid repository identity or duplicate');
  ids.add(r.repositoryId);repos.add(r.repo.toLowerCase());
  if(r.provider!==null){
   if(r.provider?.role!=='repo_owner'||!sha(r.provider.head)||!count(r.provider.files)||!count(r.provider.decls)||r.sourceEvidence!==undefined)throw Error('Invalid provider ownership observation');
  }else{
   const e=r.sourceEvidence;
   if(r.fork||typeof e?.path!=='string'||!/^([\w-]+\/)*[\w-]+\.lean$/.test(e.path)||!sha(e.blob)||!/^leanprover\/lean4:v[^\s]+$/.test(e.toolchain)||!sha(e.toolchainBlob)||e.licensePath!=='LICENSE'||!sha(e.licenseBlob)||typeof e.licenseLabel!=='string'||!e.licenseLabel)throw Error('Missing selected-package source evidence');
  }
 }
 return d;
}
export const relation=r=>r.provider===null?'absent':r.provider.head===r.head?'same':'different';
export function totals(d){
 validateReconciliation(d);const m={listed:0,same:0,different:0,absent:0,forks:0,providerFiles:0,providerDecls:0,forkFiles:0,forkDecls:0};
 for(const r of d.rows){m[relation(r)]++;if(r.provider){m.listed++;m.providerFiles+=r.provider.files;m.providerDecls+=r.provider.decls;if(r.fork){m.forks++;m.forkFiles+=r.provider.files;m.forkDecls+=r.provider.decls}}}
 return m;
}
export const sourceURL=(r,path,rev=r.head)=>'https://github.com/'+r.repo+'/blob/'+rev+'/'+path;
export const commitURL=(r,rev=r.head)=>'https://github.com/'+r.repo+'/commit/'+rev;
export const providerURL=(d,path)=>'https://github.com/'+d.provider.repo+'/blob/'+d.provider.revision+'/'+path;
