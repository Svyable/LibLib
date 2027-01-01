// SPDX-License-Identifier: 0BSD
import {featured, fold, nameOf, score, words, relevance, compareText} from './order.mjs';
import {consumers} from './quick.mjs';

export const slugKey = repo => repo.toLowerCase().replace(/^https:\/\/github\.com\//,'').replace(/\/$/,'');
export const fmt = n => n == null ? '—' : n.toLocaleString('en-US');
const safe = s => /^(gitlab\.com:)?[\w.-]+\/[\w.-]+$/.test(s) &&
  s.split('/').every(p => !['.','..'].includes(p));

// Join a single registry observation to its tracked commit. Inventory
// revisions can differ from that commit even for matching repository names.
export function sourceProbe(lib) {
  if (!lib || !safe(lib.repo) || !/^[0-9a-f]{40}$/.test(lib.head)) return null;
  const probes=[lib.intakeProbe,lib.contributorProbe,lib.gigaIntakeProbe,lib.growthProbe].filter(Boolean);
  if(probes.length!==1) return null;
  const [{leanPath,blob}]=probes;
  if(!/^[0-9a-f]{40}$/.test(blob) || typeof leanPath!=='string' || !leanPath.endsWith('.lean') ||
    /[\x00-\x1f\\]/.test(leanPath) || /(^|\/)lakefile\.lean$/i.test(leanPath) ||
    leanPath.split('/').some(p=>!p||p==='.'||p==='..')) return null;
  return probes[0];
}

export function sourceUrl(repo,head,path,line) {
  if (!safe(repo)) throw Error('Invalid source slug');
  const lab = repo.startsWith('gitlab.com:');
  const origin = lab ? 'https://gitlab.com/'+repo.slice(11) : 'https://github.com/'+repo;
  if(!head || !/^[a-f0-9]{40}$/.test(head)) return origin;
  const base = origin+(lab?'/-/':'/');
  if(!path) return base+'tree/'+head;
  const parts=path.split('/');
  if(parts.some(p=>!p || p==='.' || p==='..')) throw Error('Invalid source path');
  return base+'blob/'+head+'/'+parts.map(encodeURIComponent).join('/')+(line?'#L'+line:'');
}

export function makeProject([repo,head,files,domains,truncated,primary,toolchain,cached,tier,discovery],registry) {
  if(!safe(repo)) throw Error('Bad project identifier');
  const id=slugKey(repo), tracked=registry?.get(id), usage=consumers[id]||0;
  const name=featured(repo)?nameOf(repo):tracked?.name||repo.split('/')[1];
  const area=Object.keys(domains).sort((a,b)=>domains[b]-domains[a] || compareText(a,b));
  const sample=sourceProbe(tracked);
  const text=fold([words(repo),name,tracked?.domain,tracked?.description,toolchain,tier,sample?.leanPath,sample?.toolchain,
    discovery==='palomar_registry'?'Palomar':'',...area].filter(Boolean).join(' '));
  return {id,repo,head,files,domains,truncated,primary,toolchain,cached,tier,discovery,area,name,text,
    tracked,sample,usage,rank:score(files,Object.values(domains),usage),featured:featured(repo)};
}

export function directory(records,registry) {
  const local=new Map(registry.libraries.map(r=>[slugKey(r.repo),r]));
  const list=records.map(r=>makeProject(r,local));
  const seen=new Set(list.map(l=>l.id));
  if(seen.size!==records.length) throw Error('Repeated project');
  for(const [key,lib] of local) if(!seen.has(key))
    list.push(makeProject([lib.repo,null,null,{},false,null,null,false,null,null],local));
  return list;
}

export function selectProjects(list,{q='',topic='',sort='balanced',only='',saved=new Set()}={}) {
  const query=fold(q), tokens=query.split(' ');
  const matches=list.filter(p=>(!topic||Object.hasOwn(p.domains,topic)) &&
    (!only || (only==='saved'?saved.has(p.id):only==='tracked'?p.tracked:only==='sampled'?p.sample:only==='palomar'?p.discovery==='palomar_registry':true)) &&
    (!query||tokens.every(t=>p.text.includes(t))));
  const priority=new Map();
  if(query && (!sort || sort==='balanced')) for (const p of matches) priority.set(p,relevance(p.repo,query));
  return matches.sort((a,b)=>{
    const alpha=compareText(a.id,b.id);
    if(sort==='az') return alpha;
    if(sort==='files') return ((b.files??-1)-(a.files??-1))||alpha;
    if(sort==='reuse') return (b.usage-a.usage)||alpha;
    return ((priority.get(b)||0)-(priority.get(a)||0)) ||
      Number(b.featured)-Number(a.featured) || b.rank-a.rank || alpha;
  });
}

let data;
export function loadProjects() {
  return data ??= Promise.all([new URL('./projects.json',import.meta.url),new URL('../registry.json',import.meta.url)]
    .map(async url=>{
      const r=await fetch(url);
      if(!r.ok)throw Error('Missing project feed');
      return r.json();
    })).then(([projects,registry])=>directory(projects,registry)).catch(e=>{data=null;throw e});
}
