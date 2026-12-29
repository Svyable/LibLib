// SPDX-License-Identifier: 0BSD
// Public evidence only; never interpret an association as current permissions.
export const ASSOCIATION_DOCS="https://docs.github.com/en/graphql/reference/issues#authorassociation";
export const REVIEW_DOCS="https://docs.github.com/en/rest/pulls/reviews?apiVersion=2026-03-10";
export const IDENTITY_SEED={commit:"7aaca58968e98fe310d51904ce9b19f7fa62f5f9",path:"docs/social/observations/2026-12-29.json",sha256:"105a267d5a290c190bf7c6f45b21854efb4569c5c5a9b355fbe67549e34c4e74"};
export const SCOPE="Bounded public repository-scoped recognition evidence. GitHub author association is observed on a particular public record, not current access or permissions. Activity badges refer only to actual observed merged PRs or submitted nonblocking COMMENTED reviews, not scientific quality, role or approval. Project-issued roles are separate published or explicitly proposed recognition with source provenance. No private ACLs, no account identity inferred from repository ownership, no claims of admin status or unobserved roles.";
export const ASSOCIATIONS=["COLLABORATOR","CONTRIBUTOR","FIRST_TIMER","FIRST_TIME_CONTRIBUTOR","MANNEQUIN","MEMBER","NONE","OWNER"];
const labels={COLLABORATOR:"GitHub collaborator (observed)",CONTRIBUTOR:"GitHub contributor association (observed)",FIRST_TIMER:"GitHub first-timer association (observed)",FIRST_TIME_CONTRIBUTOR:"GitHub first-time contributor association (observed)",MANNEQUIN:"GitHub mannequin association (observed)",MEMBER:"GitHub owner-organization member (observed)",NONE:"No GitHub association reported on this record",OWNER:"GitHub owner association (observed)"};
const id=x=>typeof x==="string"&&/^[1-9]\d*$/.test(x);
const sha=x=>typeof x==="string"&&/^[0-9a-f]{40}$/.test(x);
const hash=x=>typeof x==="string"&&/^[0-9a-f]{64}$/.test(x);
const time=x=>typeof x==="string"&&Number.isFinite(Date.parse(x));
const login=x=>typeof x==="string"&&/^[A-Za-z0-9-]{1,39}$/.test(x);
const slug=x=>typeof x==="string"&&/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(x);
const fail=x=>{throw Error(x)};
export function validateSnapshot(s,seed){
 if(s?.schemaVersion!==1||s.kind!=="public-repository-badge-evidence"||s.apiVersion!=="2026-03-10"||s.officialAssociationDocs!==ASSOCIATION_DOCS||s.officialReviewDocs!==REVIEW_DOCS||s.scope!==SCOPE||JSON.stringify(s.repositoryIdentitySeed)!==JSON.stringify(IDENTITY_SEED)||!Array.isArray(s.records)||!Array.isArray(s.recognition)||!Array.isArray(seed?.rows)||!Array.isArray(s.observedBetweenUTC)||s.observedBetweenUTC.length!==2||!s.observedBetweenUTC.every(time)||Date.parse(s.observedBetweenUTC[0])>Date.parse(s.observedBetweenUTC[1]))fail("Bad badge evidence schema");
 const observed=t=>time(t)&&Date.parse(t)>=Date.parse(s.observedBetweenUTC[0])&&Date.parse(t)<=Date.parse(s.observedBetweenUTC[1]);
 const knownRepos=new Map(seed.rows.filter(r=>r.kind==="repo"&&r.status==="observed").map(r=>[r.githubId,r]));
 const seen=new Set(),pulls=new Map();
 for(const r of s.records){
  if(!slug(r.repository)||!id(r.repositoryId)||!id(r.actorId)||!login(r.login)||r.actorType!=="User"||!id(r.githubRecordId)||!ASSOCIATIONS.includes(r.authorAssociation)||!Number.isSafeInteger(r.number)||r.number<1||!observed(r.observedAt)||!time(r.responseDate)||r.apiVersion!==s.apiVersion||!hash(r.rawBodySha256)||!knownRepos.has(r.repositoryId)||knownRepos.get(r.repositoryId).name.toLowerCase()!==r.repository.toLowerCase())fail("Invalid source identity/observation");
  if(seen.has(r.repositoryId+":"+r.kind+":"+r.githubRecordId))fail("Duplicate evidence record");seen.add(r.repositoryId+":"+r.kind+":"+r.githubRecordId);
  const endpoint="pulls/"+r.number,pullURL="https://github.com/"+r.repository+"/pull/"+r.number,api="https://api.github.com/repos/"+r.repository+"/";
  if(r.kind==="pull-request"){
   if(r.endpoint!==endpoint||r.source!==api+endpoint||r.url!==pullURL||r.baseRepository.toLowerCase()!==r.repository.toLowerCase()||!sha(r.headCommit)||!time(r.createdAt)||typeof r.merged!=="boolean"||typeof r.draft!=="boolean"||!["open","closed"].includes(r.recordState)||r.merged&&(r.recordState!=="closed"||r.draft||!time(r.mergedAt)||Date.parse(r.mergedAt)>Date.parse(r.observedAt))||!r.merged&&r.mergedAt!==null)fail("Invalid pull request state or source");
   if(pulls.has(r.repositoryId+":"+r.number))fail("Conflicting pull request source");pulls.set(r.repositoryId+":"+r.number,r);
  }else if(r.kind==="review"){
   if(r.endpoint!==endpoint+"/reviews/"+r.githubRecordId||r.source!==api+r.endpoint||r.url!==pullURL+"#pullrequestreview-"+r.githubRecordId||r.pullRequestURL!==api+endpoint||r.repositoryIdentityVia!==api+endpoint||!sha(r.commit)||!time(r.submittedAt)||Date.parse(r.submittedAt)>Date.parse(r.observedAt)||!["COMMENTED","APPROVED","CHANGES_REQUESTED","DISMISSED","PENDING"].includes(r.recordState))fail("Invalid submitted review evidence");
  }else fail("Unknown evidence type");
 }
 for(const r of s.records.filter(x=>x.kind==="review"))if(!pulls.has(r.repositoryId+":"+r.number))fail("Review repository identity not verified through parent pull");
 const roster=s.roster;
 if(!roster||roster.repositoryId!=="1161314259"||roster.source!=="https://mathecon.dev/"||roster.section!=="Core contributors"||roster.httpStatus!==200||!observed(roster.observedAt)||!hash(roster.rawPageSha256)||!hash(roster.rosterSectionSha256)||!sha(roster.currentMain?.commit)||!sha(roster.currentMain?.blob)||!observed(roster.currentMain?.observedAt)||roster.currentMain.path!=="website/src/index.njk"||!Array.isArray(roster.checkedAccounts))fail("Bad published role observation");
 const recSeen=new Set();
 for(const r of s.recognition){
  const key=r.repositoryId+":"+r.actorId+":"+r.kind;
  if(recSeen.has(key)||r.repositoryId!==roster.repositoryId||!id(r.actorId)||!login(r.login)||r.role!=="Core contributor"||!observed(r.observedAt)||!sha(r.sourceCommit)||!sha(r.sourceBlob)||r.sourcePath!==roster.currentMain.path)fail("Invalid explicit role evidence");recSeen.add(key);
  const observedAccount=roster.checkedAccounts.find(x=>x.actorId===r.actorId&&x.login.toLowerCase()===r.login.toLowerCase());
  if(!observedAccount||!s.records.some(x=>x.actorId===r.actorId&&x.login.toLowerCase()===r.login.toLowerCase()))fail("Explicit recognition account identity unverified");
  if(r.kind==="published-role"){
   if(r.status!=="published"||observedAccount.listed!==true||r.source!==roster.source||r.sourceCommit!==roster.currentMain.commit||r.sourceBlob!==roster.currentMain.blob||!observedAccount.sourceLine?.includes("https://github.com/"+r.login)||!s.records.some(x=>x.githubRecordId===r.publicEvidenceRecordId&&x.actorId===r.actorId&&x.repositoryId===r.repositoryId))fail("Published role not supported by official listing");
  }else if(r.kind==="proposed-role"){
   const p=s.records.find(x=>x.githubRecordId===r.proposalEvidenceRecordId&&x.kind==="pull-request");
   if(r.status!=="proposed"||observedAccount.listed!==false||!p||p.repositoryId!==r.repositoryId||p.recordState!=="open"||p.draft!==true||p.merged!==false||p.url!==r.source||p.headCommit!==r.sourceCommit||!r.sourceLine?.includes("https://github.com/"+r.login))fail("Draft role proposal cannot become published recognition");
  }else fail("Unknown explicit recognition type");
 }
 return s;
}
export function badgesFor(snapshot,seed,{repositoryId,actorId}){
 validateSnapshot(snapshot,seed);
 if(!id(repositoryId)||!id(actorId))fail("Use stable numeric repository and actor IDs");
 const repo=seed.rows.find(r=>r.kind==="repo"&&r.githubId===repositoryId&&r.status==="observed");
 const records=snapshot.records.filter(r=>r.repositoryId===repositoryId&&r.actorId===actorId);
 const association=[];
 for(const value of [...new Set(records.map(r=>r.authorAssociation))]){
  const sourceRecords=records.filter(r=>r.authorAssociation===value).sort((a,b)=>b.observedAt.localeCompare(a.observedAt));
  association.push({label:labels[value],value,observedAt:sourceRecords[0].observedAt,sources:sourceRecords.map(r=>r.url),positive:!["NONE","MANNEQUIN"].includes(value),scope:"Public record association only; not permissions"});
 }
 const activity=[];
 const merges=records.filter(r=>r.kind==="pull-request"&&r.merged===true);
 if(merges.length)activity.push({label:repo?.role==="fork"?"Fork-local merged PR author": "Merged PR contributor (observed)",value:"merged-pull-request",observedCount:merges.length,sources:merges.map(r=>r.url),scope:"Bounded exact public PR evidence; not rank or external adoption"});
 const commentReviews=records.filter(r=>r.kind==="review"&&r.recordState==="COMMENTED"&&snapshot.records.some(p=>p.kind==="pull-request"&&p.repositoryId===r.repositoryId&&p.number===r.number&&p.actorId!==r.actorId));
 if(commentReviews.length)activity.push({label:"Submitted nonblocking comment review (observed)",value:"comment-review",observedCount:commentReviews.length,sources:commentReviews.map(r=>r.url),scope:"This COMMENTED review event, not a current overall approval state"});
 const recognition=snapshot.recognition.filter(r=>r.actorId===actorId&&r.repositoryId===repositoryId).map(r=>({label:r.kind==="published-role"?"Project-listed "+r.role:r.role+" proposed (draft)",value:r.status,observedAt:r.observedAt,source:r.source,sourceCommit:r.sourceCommit}));
 return {repository:repo?.name??null,actorId,association,activity,recognition,status:records.length||recognition.length?"observed":"not-observed",permissionStatus:"unknown/not requested"};
}
