// SPDX-License-Identifier: 0BSD
// Pure adapter for the documented GitHub aggregate star-creation history endpoint.
// This is a provider-defined flow, never an estimate of historical star stock.
export const API_VERSION="2026-03-10";
export const DOCS="https://docs.github.com/en/rest/activity/starring?apiVersion=2026-03-10#get-repository-star-history";
export const MAX_REPOS=10,MAX_PAGES=2,PER_PAGE=30;
export const WEEK=604800,DAY=86400;
export const TARGET_KEYS=["lean","mathlib","mel","physlib","formalchem","fc","agri","wave","energy","liblib"];
export const IDENTITY_SEED={commit:"7aaca58968e98fe310d51904ce9b19f7fa62f5f9",path:"docs/social/observations/2026-12-29.json",sha256:"105a267d5a290c190bf7c6f45b21854efb4569c5c5a9b355fbe67549e34c4e74"};
export const SCOPE="Bounded repository star-creation history reported by GitHub aggregate endpoint. Maximum two pages of 30 weekly records per repository, 10 tracked repositories matched to checked prior public numeric identities. Preserve original Sunday-first provider buckets; no UTC-exact bucket-boundary claim. Newest week omitted entirely from historical charts as potentially incomplete. Neither net star stock nor historical removal/fork/follower counts, not impact ranking. Even exhausted API pagination is a dated observation of returned data, not a claim of all events ever or immutable historical retention.";
const slug=/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const id=x=>typeof x==="string"&&/^[1-9]\d*$/.test(x);
const count=x=>Number.isSafeInteger(x)&&x>=0;
const iso=x=>typeof x==="string"&&Number.isFinite(Date.parse(x));
const hash=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const exact=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fail=message=>{throw Error(message)};
export function pageURL(repository,githubRepositoryId,page){
 if(!slug.test(repository)||!id(githubRepositoryId)||!Number.isInteger(page)||page<1||page>100)fail("Invalid history endpoint identity/page");
 return "https://api.github.com/"+(page===1?"repos/"+repository:"repositories/"+githubRepositoryId)+"/stargazers/history?per_page="+PER_PAGE+"&page="+page;
}
export function canonicalPageURL(githubRepositoryId,page){
 if(!id(githubRepositoryId)||!Number.isInteger(page)||page<1||page>100)fail("Invalid canonical page");
 return "https://api.github.com/repositories/"+githubRepositoryId+"/stargazers/history?per_page="+PER_PAGE+"&page="+page;
}
export function parseLink(link,githubRepositoryId,page){
 if(link===null)return {};
 if(typeof link!=="string"||!link.trim())fail("Invalid Link header");
 const links={};
 for(const piece of link.split(/,\s*/)){
  const match=piece.match(/^<([^>]+)>; rel="(next|prev|first|last)"$/);
  if(!match||links[match[2]])fail("Malformed or duplicate pagination relation");
  const [,url,rel]=match; const m=url.match(/[?&]page=([1-9]\d*)$/);
  if(!m||url!==canonicalPageURL(githubRepositoryId,Number(m[1])))fail("Pagination canonical identity or query mismatch");
  const n=Number(m[1]);
  if((rel==="next"&&n!==page+1)||(rel==="prev"&&n!==page-1)||(rel==="first"&&n!==1)||(rel==="last"&&n<page))fail("Invalid pagination direction");
  links[rel]={url,page:n};
 }
 return links;
}
function validateWeek(w){
 if(!w||!count(w.week)||!Number.isFinite(Date.parse(new Date(w.week*1000).toISOString()))||!count(w.total)||!Array.isArray(w.days)||w.days.length!==7||!w.days.every(count)||w.days.reduce((a,b)=>a+b,0)!==w.total)fail("Malformed weekly star-creation count or sum");
 if(Object.keys(w).join(",")!=="week,total,days")fail("Unexpected weekly payload schema");
 return w;
}
export function selectTargets(seed){
 if(!Array.isArray(seed?.rows))fail("Missing public numeric identity seed");
 return TARGET_KEYS.map(key=>{
  const rows=seed.rows.filter(r=>r.kind==="repo"&&r.key===key&&r.status==="observed");
  if(rows.length!==1||!id(rows[0].githubId)||!slug.test(rows[0].name))fail("No exact observed repository identity: "+key);
  const r=rows[0];
  return {key,repo:r.name,id:r.githubId,role:r.role,identitySource:r.source,identityObservedAt:r.observedAt};
 });
}
export function validateProject(project,expected=project){
 if(!project||!slug.test(project.repo)||!id(project.id)||!Array.isArray(project.pages)||project.pages.length>MAX_PAGES||!["primary","fork"].includes(project.role)||!iso(project.identityObservedAt))fail("Bad source project");
 for(const k of ["key","repo","id","role","identitySource","identityObservedAt"])if(project[k]!==expected[k])fail("Identity seed mismatch");
 if(project.identitySource!=="https://api.github.com/repos/"+project.repo&&project.identitySource!=="https://api.github.com/repositories/"+project.id)fail("Noncanonical identity source");
 let priorWeek=null,previousLinks=null,lastPage=null,lastKnown=null;
 for(let i=0;i<project.pages.length;i++){
  const p=project.pages[i],n=i+1;
  if(p.key!==project.key||p.repository!==project.repo||p.githubRepositoryId!==project.id||p.page!==n||p.url!==pageURL(project.repo,project.id,n)||p.apiVersion!==API_VERSION||p.httpStatus!==200||!hash(p.sha256)||!Array.isArray(p.weeks)||p.weeks.length>PER_PAGE||!iso(p.requestedAt)||!iso(p.retrievedAt)||!iso(p.responseDate)||Date.parse(p.requestedAt)>Date.parse(p.retrievedAt)||Date.parse(p.responseDate)>Date.parse(p.retrievedAt)+60000)fail("Invalid page provenance");
  if(i>0&&(!previousLinks?.next||previousLinks.next.url!==p.url||Date.parse(p.requestedAt)<Date.parse(lastPage.retrievedAt)))fail("Noncontiguous page traversal");
  const links=parseLink(p.link,project.id,n);
  if(links.next&&p.weeks.length!==PER_PAGE)fail("Nonterminal page must contain requested weekly count");
  if(links.last){if(lastKnown!==null&&links.last.page!==lastKnown)fail("Pagination changed while observed");lastKnown=links.last.page;}
  if(lastKnown!==null&&(n>lastKnown||n<lastKnown&&!links.next||n===lastKnown&&links.next))fail("Conflicting pagination coverage");
  for(const raw of p.weeks){
   const w=validateWeek(raw);
   // This conservative adapter accepts only observed seven-day-spaced week tokens.
   // No timezone guarantee is derived from this equality; reject changed geometry.
   if(priorWeek!==null&&priorWeek-w.week!==WEEK)fail("Overlapping, missing, or unordered week tokens");
   if(priorWeek===null){const age=Date.parse(p.retrievedAt)/1000-w.week;if(age<0||age>8*DAY)fail("Unexpected newest week token for observation");}
   priorWeek=w.week;
  }
  previousLinks=links;lastPage=p;
 }
 if(project.error!==null){
  if(!project.error||typeof project.error!=="object"||project.error.key!==project.key||project.error.page!==project.pages.length+1||project.error.page>MAX_PAGES||project.error.url!==pageURL(project.repo,project.id,project.error.page))fail("Bad bounded failure record");
  if(project.pages.length&&!previousLinks?.next)fail("Failure beyond exhausted pagination");
 }
 if(!project.pages.length&&!project.error)fail("Missing observation not described");
 if(project.pages.length<MAX_PAGES&&previousLinks?.next&&!project.error)fail("Incomplete page traversal needs a failure reason");
 return project;
}
export function validateSnapshot(snapshot,seed){
 if(snapshot?.schemaVersion!==1||snapshot.kind!=="github-star-creation-history"||snapshot.apiVersion!==API_VERSION||snapshot.officialDocs!==DOCS||!exact(snapshot.identitySeed,IDENTITY_SEED)||snapshot.scope!==SCOPE||!Array.isArray(snapshot.observedBetweenUTC)||snapshot.observedBetweenUTC.length!==2||!snapshot.observedBetweenUTC.every(iso)||Date.parse(snapshot.observedBetweenUTC[0])>Date.parse(snapshot.observedBetweenUTC[1])||!Array.isArray(snapshot.projects)||snapshot.projects.length!==MAX_REPOS)fail("Bad star-history snapshot metadata");
 const targets=selectTargets(seed),seen=new Set();
 for(let i=0;i<snapshot.projects.length;i++){
  const p=snapshot.projects[i];validateProject(p,targets[i]);
  if(seen.has(p.id))fail("Duplicate canonical repository ID");seen.add(p.id);
  for(const page of p.pages)if(Date.parse(page.requestedAt)<Date.parse(snapshot.observedBetweenUTC[0])||Date.parse(page.retrievedAt)>Date.parse(snapshot.observedBetweenUTC[1]))fail("Page outside observed time interval");
 }
 return snapshot;
}
export function historyFor(project){
 validateProject(project);
 if(!project.pages.length)return {status:"unavailable",points:[],reportedCreations:null,closedWeeks:0,omittedNewestWeek:null};
 const all=project.pages.flatMap(p=>p.weeks),last=project.pages.at(-1);
 const status=project.error?"partial":parseLink(last.link,project.id,last.page).next?"bounded":"pagination-exhausted";
 // Never display current/newest week zeros as future daily observations.
 const newest=all[0]??null,closed=all.slice(1).reverse();
 let cumulative=0; const points=[];
 for(const w of closed)for(let i=0;i<7;i++){
  const creations=w.days[i]; cumulative+=creations;
  // Labels are computed from the provider token, not interpreted as precise UTC boundaries.
  points.push({label:new Date((w.week+i*DAY)*1000).toISOString().slice(0,10),week:w.week,dayIndex:i,creations,cumulative});
 }
 return {status,points,reportedCreations:points.length?cumulative:null,closedWeeks:closed.length,omittedNewestWeek:newest?{week:newest.week,total:newest.total}:null};
}
