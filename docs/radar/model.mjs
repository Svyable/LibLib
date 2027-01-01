// SPDX-License-Identifier: 0BSD
// Discovery only: no repository code, proof, or claim is executed.
const slug = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const sha = /^[a-f0-9]{40}$/;
export const watch = [
  ['openai/math','history.md'], ['google-deepmind/formal-conjectures','lake-manifest.json'],
  ['leanprover-community/mathlib4','lake-manifest.json'], ['matheconlib/matheconlib','lake-manifest.json'],
  ['leanprover-community/physlib','lake-manifest.json'], ['FormalChem/FormalChem','lake-manifest.json'],
  ['Svyable/erdos-693','README.md'], ['Svyable/erdos-714','README.md']
];
const idOf = x => String(x ?? '');
const idOK = x => /^[1-9][0-9]*$/.test(idOf(x));
const validRepo = x => x && idOK(x.id) && slug.test(x.name) && typeof x.branch === 'string' && x.branch.length > 0;
const pathOK = p => p === 'history.md' || p === 'lake-manifest.json' || p === 'README.md';
const enc = encodeURIComponent;
function projectRepo(x) {
  // The API token may have private access: never store or inspect private repository metadata.
  if (x?.private !== false || x?.visibility !== 'public') return null;
  const r = {id:idOf(x.id),name:x.full_name,branch:x.default_branch,fork:x.fork === true};
  if (!validRepo(r)) throw Error('Malformed public repository');
  return r;
}
function projectRef(x) {
  if (x?.object?.type !== 'commit' || !sha.test(x.object.sha)) throw Error('Malformed Git ref');
  return x.object.sha;
}
function projectPath(x) {
  if (x?.type !== 'file' || !sha.test(x.sha)) throw Error('Malformed file receipt');
  return x.sha;
}
export function recordKey(id,kind,revision) { return [id,kind,revision].join(':'); }
export function isStale(at,now,minutes=45) {
  return !Number.isFinite(Date.parse(at)) || Date.parse(at) > Date.parse(now)
    || Date.parse(now)-Date.parse(at) > minutes*60000;
}
export function initialState(at) {
  return {schemaVersion:1,observedAt:at,scope:'Public discovery only; no proof or rank effect',
    sources:[],inventory:{status:'not-observed',complete:false,baselineComplete:false,lastChecked:null,lastComplete:null,repositories:[]},
    events:[],seen:{},cache:{}};
}
export async function pollRadar(prior,read,now,{maxPages=3}={}) {
  if (!Number.isFinite(Date.parse(now)) || Date.parse(now)<Date.parse(prior.observedAt)) throw Error('Invalid observation clock');
  const next = {...prior,observedAt:now,sources:[...prior.sources],events:[...prior.events],seen:{...prior.seen}};
  const events = [];
  function emit(id,name,kind,revision,head) {
    const key = recordKey(id,kind,revision);
    if(next.seen[key]) return;
    next.seen[key]=now;
    events.push({key,id,name,kind,revision,head,observedAt:now});
  }
  const current = new Map(prior.sources.map(r=>[r.name.toLowerCase(),r]));
  const sources = new Map([...current].map(([key,row])=>[key,{...row,status:'stale',error:'not-rechecked-this-pass'}]));
  async function observe(name,path,provided=null) {
    if(!slug.test(name) || !pathOK(path)) throw Error('Invalid watch');
    const previous=current.get(name.toLowerCase());
    const meta=provided?{ok:true,value:provided}:await read('/repos/'+name,projectRepo);
    const fail = error=>sources.set(name.toLowerCase(),{...(previous??{name,path}),status:'stale',lastAttempt:now,error});
    if(!meta.ok){fail(meta.error);return;}
    if(!meta.value){sources.delete(name.toLowerCase());return;}
    const r=meta.value;
    if(!validRepo(r)){fail('invalid-public-metadata');return;}
    // If the name was reused by a different repository, treat it as a new identity.
    const old=previous?.id===r.id?previous:null;
    const ref=await read('/repos/'+r.name+'/git/ref/heads/'+enc(r.branch),projectRef);
    if(!ref.ok){fail(ref.error);return;}
    emit(r.id,r.name,'head-observed',ref.value,ref.value);
    let blob;
    if(old?.head===ref.value && old.path===path && sha.test(old.blob??'')) blob=old.blob;
    else {
      const file=await read('/repos/'+r.name+'/contents/'+path+'?ref='+ref.value,projectPath);
      if(!file.ok){sources.set(name.toLowerCase(),{...r,path,head:ref.value,blob:null,status:'partial',
        lastAttempt:now,lastHeadObserved:now,lastChecked:old?.lastChecked??null,error:file.error});return;}
      blob=file.value;
    }
    let catalogBlob=null;
    if(r.name.toLowerCase()==='openai/math'){
      if(old?.head===ref.value && sha.test(old.catalogBlob??'')) catalogBlob=old.catalogBlob;
      else {
        const catalog=await read('/repos/'+r.name+'/contents/CONTENTS.md?ref='+ref.value,projectPath);
        if(!catalog.ok){sources.set(name.toLowerCase(),{...r,path,head:ref.value,blob,catalogBlob:null,status:'partial',lastAttempt:now,lastHeadObserved:now,lastChecked:old?.lastChecked??null,error:catalog.error});return;}
        catalogBlob=catalog.value;
      }
    }
    const row={...r,path,head:ref.value,blob,...(catalogBlob?{catalogBlob}:{}),status:'observed',lastAttempt:now,lastChecked:now,lastHeadObserved:now,error:null};
    sources.delete(name.toLowerCase()); sources.set(r.name.toLowerCase(),row);
    if(catalogBlob) emit(r.id,r.name,'publisher-manifest-change',blob+'/'+catalogBlob,ref.value);
    else emit(r.id,r.name,path==='lake-manifest.json'?'manifest-revision':'readme-revision',blob,ref.value);
  }
  // Bounded owner listing: first complete scan bootstraps; later newly-observed IDs are discovery leads.
  const known = new Map(prior.inventory.repositories.map(r=>[r.id,r]));
  const currentInventory = new Map();
  let complete=false,inventoryError=null,query='/users/Svyable/repos?type=owner&sort=updated&direction=desc&per_page=100&page=1';
  for(let page=1;page<=maxPages;page++) {
    const response=await read(query,raw=>{
      if(!Array.isArray(raw)) throw Error('Malformed repository page');
      return raw.map(projectRepo).filter(r=>r && r.name.toLowerCase().startsWith('svyable/'));
    });
    if(!response.ok){inventoryError=response.error;break;}
    for(const r of response.value) currentInventory.set(r.id,r);
    if(!response.next){complete=true;break;}
    query='/users/Svyable/repos?type=owner&sort=updated&direction=desc&per_page=100&page='+(page+1);
  }
  const candidates=[];
  const records=complete?new Map():new Map(known);
  for(const r of currentInventory.values()){
    const old=known.get(r.id);
    records.set(r.id,{...r,firstObserved:old?.firstObserved??now,lastObserved:now});
    if(!old && prior.inventory.baselineComplete) {
      emit(r.id,r.name,'public-inventory-discovery','public',null);
      if(/^Svyable\/erdos-[0-9]+$/i.test(r.name)) candidates.push(r);
    }
  }
  next.inventory={status:complete?'observed':'partial',complete,baselineComplete:prior.inventory.baselineComplete||complete,
    lastChecked:now,lastComplete:complete?now:prior.inventory.lastComplete,
    error:inventoryError??(complete?null:'page-cap'),repositories:[...records.values()].sort((a,b)=>a.id.localeCompare(b.id))};
  // Explicit watch remains independent of inventory success; maximum 8 normal watches + 2 new Erdős refs.
  for(const [name,path] of watch) await observe(name,path);
  for(const r of candidates.filter(x=>!watch.some(([n])=>n.toLowerCase()===x.name.toLowerCase())).slice(0,2))
    await observe(r.name,'README.md',r);
  next.sources=[...sources.values()].sort((a,b)=>a.name.localeCompare(b.name));
  next.events=[...events,...next.events].slice(0,256);
  return next;
}
