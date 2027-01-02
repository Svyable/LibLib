// SPDX-License-Identifier: 0BSD
// A bounded projection of existing, separately validated evidence stores.
import {validateLineage,sourceURL} from '../declarations/lineage-model.mjs';
import {summarizePilot} from '../reuse/model.mjs';
import {summarizeAdoption} from '../adoption/model.mjs';
import {validate as validateGLn,base as mit,folder as glnFolder} from '../bridges/model.mjs';
const need=(ok,m)=>{if(!ok)throw Error(m)};
const sha=s=>/^[a-f0-9]{40}$/.test(s);
const repo=s=>/^[\w.-]+\/[\w.-]+$/.test(s);
const validLink=s=>typeof s==='string'&&s.startsWith('https://');
const sourceKey=(repo,revision,path,symbol)=>JSON.stringify([repo.toLowerCase(),revision,path,symbol]);
const artifactKey=a=>[a.library.owner+'/'+a.library.repository,a.revision,a.moduleName,a.declaration];
export const evidenceLabels={source:'Source invocation',compiled:'Compiled invocation',replayed:'Independent client replay',original:'Original-proof removal',adapted:'Adapted-example removal',receipt:'Recorded L4 removal',bridge:'MIT bridge family association',adoption:'Recorded L5 adoption'};
export const relationLabels={independent:'Distinct author accounts',self:'Same author account',unknown:'Author relation not established',bridge:'Reported research-family association'};
export const relation=(a,b)=>a&&b?(String(a.id)===String(b.id)?'self':'independent'):'unknown';
export const prState=p=>!p?'not-established':p.merged||p.state==='merged'?'merged':p.draft||p.state==='draft'?'draft':p.state==='open'?'open':'not-established';
const githubPath=(r,v,p,l)=>'https://github.com/'+r+'/blob/'+v+'/'+p.split('/').map(encodeURIComponent).join('/')+(l?'#L'+l:'');
const link=(label,url)=>({label,url});
const uniqueLinks=xs=>[...new Map(xs.filter(x=>x&&x.url).map(x=>[x.url,x])).values()];
const highest=['source','compiled','replayed','adapted','receipt','original','adoption'];
const level=(e)=>e.kind==='bridge'?'bridge':highest.filter(k=>e.evidence.includes(k)).at(-1)||'source';
export function buildLightcone({lineage,pilot,removal=null,adoption,gln,locators}){
 validateLineage(lineage);summarizePilot(pilot);const receiptReport=summarizeAdoption(pilot,adoption);validateGLn(gln);
 const nodes=new Map(),edges=new Map();
 function node(n){
  need(repo(n.repo)&&sha(n.revision)&&n.path&&n.symbol&&validLink(n.source),'Invalid node source');
  const key=sourceKey(n.repo,n.revision,n.path,n.symbol),prev=nodes.get(key);
  if(prev){
   // Repeated receipt evidence is not a second artifact.
   need(!prev.blob||!n.blob||prev.blob===n.blob,'Conflicting source blob');
   if(prev.kind==='source-site'&&n.kind==='declaration')prev.kind=n.kind;
   if(!prev.actor&&n.actor)prev.actor=n.actor;
   if(n.actor&&!prev.accounts.some(a=>String(a.id)===String(n.actor.id)))prev.accounts.push(n.actor);
   if(!prev.pr&&n.pr)prev.pr=n.pr;
   prev.sources=uniqueLinks([...prev.sources,...(n.sources||[]),link('Pinned source',n.source)]);
   if(n.line&&(!prev.line||n.kind==='declaration'&&prev.line>n.line)){prev.line=n.line;prev.source=n.source}
   return key;
  }
  nodes.set(key,{...n,key,accounts:n.actor?[n.actor]:[],sources:uniqueLinks([link('Pinned source',n.source),...(n.sources||[])])});return key;
 }
 function edge(from,to,kind,evidence,meta){
  need(from!==to&&nodes.has(from)&&nodes.has(to),'Invalid edge endpoints');
  const key=JSON.stringify([from,to,kind]),old=edges.get(key);
  const observation={...meta,links:uniqueLinks(meta.links||[])};
  if(old){old.evidence=[...new Set([...old.evidence,...evidence])];old.observations.push(observation);return}
  edges.set(key,{key,from,to,kind,evidence:[...new Set(evidence)],observations:[observation]});
 }
 const lnodes=new Map();
 for(const n of lineage.nodes){
  lnodes.set(n.id,node({repo:n.repo,revision:n.revision,blob:n.blob,path:n.path,line:n.line,symbol:n.name,label:n.topic,kind:'declaration',actor:n.pr?.actor,pr:n.pr,header:n.header,source:sourceURL(n),sources:n.pr?[link('Observed PR','https://github.com/'+n.repo+'/pull/'+n.pr.number)]:[]}));
 }
 const compiled=new Set(lineage.audit.uses.map(([a,b])=>a+'|'+b));
 for(const e of lineage.edges){
  if(e.kind!=='source-use')continue;
  const verified=compiled.has(e.from+'|'+e.to);
  const a=nodes.get(lnodes.get(e.from)),b=nodes.get(lnodes.get(e.to));
  edge(a.key,b.key,'dependency',verified?['source','compiled']:['source'],{corpus:'Curated lineage',observedAt:lineage.observedAt,relation:relation(a.actor,b.actor),disposition:prState(b.pr),description:e.description,scope:verified?'Pinned native compiled invocation: not a removal proof':'Observed source invocation, not an independent replay or adoption',links:[link('Exact invocation',sourceURL(e.witness)),e.resolved?link('Byte-identical provider in client',sourceURL(e.resolved)):null,verified?link('Compiled audit workflow','https://github.com/'+lineage.audit.repo+'/actions/runs/'+lineage.audit.run):null,link('Lineage evidence','../declarations/lineage.html')]});
 }
 for(const g of pilot.groups)for(const e of g.edges){
  const pair=removal?.rows.get(JSON.stringify([g.client.number,e.provider.number,e.declaration]));
  const r=pair?.receipt;
  const donor=node({...e.definition,repo:e.definition.repository,symbol:e.declaration,kind:'declaration',actor:e.provider.actor,pr:e.provider,source:e.definition.url});
  // An adapted named example is not the original proof declaration.
  const original=pair?.verified&&!pair.adapted;
  const symbol=original?r.caller:e.clientSite+' · line '+e.use.line;
  const client=node({...e.use,repo:e.use.repository,symbol,label:original?undefined:e.clientSite,kind:original?'declaration':'source-site',actor:g.client.actor,pr:g.client,source:e.use.url});
  const ev=['source'];if(g.verification.conclusion==='success')ev.push('compiled');
  if(g.verification.independentReplay)ev.push('replayed');
  if(pair?.verified)ev.push(pair.adapted?'adapted':'original');
  const links=[link('Exact source invocation',e.use.url),link('Resolved definition at client pin',e.resolvedDefinition.url),link('Client PR',g.client.url),link('Client CI',g.verification.upstreamCI),g.verification.independentReplay?link('Client replay',g.verification.independentReplay):null,pair?.verified?link('Removal receipt and axiom record','../reuse/#use-'+g.client.number+'-'+e.provider.number+'-'+e.declaration):null];
  edge(donor,client,'dependency',ev,{corpus:'MEL source / replay pilot',observedAt:pair?.verified?removal.observedAt:pilot.observedAt,sourceObservedAt:pilot.observedAt,relation:relation(e.provider.actor,g.client.actor),disposition:prState(g.client),description:g.description,scope:pair?.verified?(pair.adapted?'Named adapted regression; NOT removal of the original anonymous proof':'Original proof term, single donor removal fails, restored and unrelated control pass'):'Source invocation with client-level build/replay evidence',axioms:pair?.verified?r.axioms:null,donorAxioms:pair?.verified?r.donorAxioms:null,links});
 }
 function artifactNode(a,actor){
  const [r,v,m,s]=artifactKey(a),k=[r.toLowerCase(),v,m,s].join('|'),loc=locators[k];
  need(loc&&loc.repo.toLowerCase()===r.toLowerCase()&&loc.revision===v&&loc.path===(loc.packageRoot?loc.packageRoot+'/':'')+m.replaceAll('.','/')+'.lean'&&sha(loc.blob)&&Number.isSafeInteger(loc.line)&&loc.line>0,'Missing immutable L4 source locator');
  return node({...loc,repo:r,symbol:s,kind:loc.kind==='example-site'?'source-site':'declaration',actor,source:githubPath(r,v,loc.path,loc.line)});
 }
 for(const r of receiptReport.l4Receipts){
  const donor=artifactNode(r.edge.callee,r.donorAccount),client=artifactNode(r.edge.caller,r.recipientAccount);
  // Canonical receipt ledger does not necessarily assert landing or original-module scope.
  const a=nodes.get(donor),b=nodes.get(client);
  edge(donor,client,'dependency',['receipt'],{corpus:'Active removal receipt register',observedAt:adoption.observedAt,relation:relation(r.donorAccount,r.recipientAccount),disposition:prState(b.pr),description:'Active canonical withdrawal receipt: baseline passes, removing the donor fails, restoration passes.',scope:'Recorded L4 removal; no L5 or landing inferred. Same-account transfers are not independent adoption.',fork:r.recipientForkOfDonor,links:[link('L4 receipt register','../adoption/'),validLink(r.reference)?link('Public verification run',r.reference):null,link('Canonical machine-readable receipts','../adoption/receipts.json')]});
 }
 // GLn evidence identifies associated upstream result families, potentially
 // indirect, NOT individual proof-term dependency or adoption edges.
 const resultNodes=new Map();
 for(const [s,line] of Object.entries(gln.results)){
  resultNodes.set(s,node({repo:gln.repository,revision:gln.commit,path:'Challenge.lean',line,symbol:s,kind:'reported-result',source:githubPath(gln.repository,gln.commit,'Challenge.lean',line),label:'GLₙ result family'}));
 }
 for(const r of gln.rows){
  const set=gln.sets[r.challenge],passed=set.checks.filter(c=>c.status==='pass').length;
  const key=node({repo:gln.repository,revision:gln.commit,path:'MIT published artifact / '+r.bridgeFile,symbol:'GlnBridges.'+r.id,label:r.title+' · '+gln.topics[r.topic],kind:'bridge-artifact',source:mit+'lean/'+r.bridgeFile,artifactDigest:gln.sha256['lean/'+r.bridgeFile],sources:[link('Mathlib-only statement',mit+'lean/'+r.statementFile),link('Checked statement artifact',mit+glnFolder(set)+r.statementFile),link('Axiom report',mit+r.axiomLog),link('MIT report',gln.source+'#'+r.id)]});
  for(const s of r.results)edge(resultNodes.get(s),key,'bridge',['bridge'],{corpus:'MIT GLₙ published bridges',observedAt:gln.publishedAt,relation:'bridge',disposition:'not-established',description:'MIT identifies this upstream result family; associations may include indirect uses. Not an individual proof dependency edge.',scope:'Challenge-level '+passed+'/8 checks passed; '+(8-passed)+' without verdict. Statement review '+r.review+'. Base revision plus separate published artifact digest, not a Git blob at this revision.',links:[link('MIT detailed verification','../bridges/?id='+encodeURIComponent(r.id)),...set.checks.map(c=>link(c.check+' · '+c.status,mit+c.log)),link('Axiom report',mit+r.axiomLog)],axioms:gln.axioms});
 }
 const items=[...edges.values()].map(e=>({...e,level:level(e),relation:e.observations.some(o=>o.relation==='independent')?'independent':e.observations.some(o=>o.relation==='self')?'self':e.kind==='bridge'?'bridge':'unknown',disposition:e.observations.some(o=>o.disposition==='merged')?'merged':e.observations.some(o=>o.disposition==='draft')?'draft':e.observations.some(o=>o.disposition==='open')?'open':'not-established'}));
 // Count only actual edge identities, do not add overlapping receipt counters.
 const stats={proofRelationships:items.filter(e=>e.kind==='dependency').length,bridgeAssociations:items.filter(e=>e.kind==='bridge').length,nodes:new Set(items.flatMap(e=>[e.from,e.to])).size,edges:items.length,original:removal?.original??0,adapted:removal?.adapted??0,l4:receiptReport.receiptsIssued,l5:receiptReport.adoptions,bridgeStatements:gln.rows.length,unlinkedEditorial:lineage.edges.filter(e=>e.kind!=='source-use').length};
 return {nodes,edges:items,stats,dates:{lineage:lineage.observedAt,pilot:pilot.observedAt,removal:removal?.observedAt??null,adoption:adoption.observedAt,bridges:gln.publishedAt},l5Adoptions:receiptReport.l5Adoptions};
}
const norm=s=>String(s||'').normalize('NFKD').toLowerCase();
export function select(graph,{q='',evidence='',relation:rel='',disposition='',repo:repository=''}={}){
 const terms=norm(q).trim().split(/\s+/).filter(Boolean);
 function fields(n){return [n.symbol,n.label,n.repo,n.revision,n.path,n.actor?.login,n.header].map(norm)}
 return graph.edges.filter(e=>{
  if(evidence&&!e.evidence.includes(evidence))return false;
  if((rel||disposition)&&!e.observations.some(o=>(!rel||o.relation===rel)&&(!disposition||o.disposition===disposition)))return false;
  const a=graph.nodes.get(e.from),b=graph.nodes.get(e.to);
  if(repository&&a.repo.toLowerCase()!==repository.toLowerCase()&&b.repo.toLowerCase()!==repository.toLowerCase())return false;
  const hay=[...fields(a),...fields(b),...e.observations.map(o=>norm(o.corpus+' '+o.description))].join(' ');
  return terms.every(t=>hay.includes(t));
 });
}
export function focusCandidates(graph,edges){
 const attached=new Map();
 for(const e of edges){for(const k of [e.from,e.to]){const row=attached.get(k)||{key:k,incoming:0,outgoing:0,original:0};row[e.from===k?'outgoing':'incoming']++;if(e.evidence.includes('original'))row.original++;attached.set(k,row)}}
 return [...attached.values()].sort((a,b)=>b.original-a.original||b.outgoing-a.outgoing||b.incoming-a.incoming||graph.nodes.get(a.key).symbol.localeCompare(graph.nodes.get(b.key).symbol));
}
export function focusView(graph,edges,id,limit=4){
 const incoming=edges.filter(e=>e.to===id),outgoing=edges.filter(e=>e.from===id);
 return {node:graph.nodes.get(id),incoming:incoming.slice(0,limit),outgoing:outgoing.slice(0,limit),incomingTotal:incoming.length,outgoingTotal:outgoing.length};
}
