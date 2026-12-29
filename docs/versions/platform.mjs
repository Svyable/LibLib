export function parsePick(csv){
 const lines=csv.trim().split(/\r?\n/), m=new Map();
 if(lines.shift()!=="package,version,license,level")throw Error("CSV header");
 for(const line of lines){const row=line.match(/^"([^"]*)","([^"]*)","([^"]*)","([^"]*)"$/);if(!row||m.has(row[1]))throw Error("invalid or duplicate package row");m.set(row[1],{version:row[2],license:row[3],level:row[4]})}
 return m;
}
export function comparePicks(a,b){
 const shared=[...a.keys()].filter(k=>b.has(k));
 return {shared:shared.length,changed:shared.filter(k=>a.get(k).version!==b.get(k).version).length,onlyA:[...a.keys()].filter(k=>!b.has(k)).length,onlyB:[...b.keys()].filter(k=>!a.has(k)).length};
}
export function joinPlatform(d,cohort,identity){
 if(d.schemaVersion!==1||d.picks.length!==2||Object.values(d.scope).join("|")!=="unknown|unknown|not-verified|not-verified|not-verified|not-audited")throw Error("scope");
 const maps=d.picks.map(p=>parsePick(p.csv));const rows=[];
 for(const l of cohort.libraries)for(const pkg of l.packages??[]){
  if(!maps.every(m=>m.has(pkg)))continue;
  const o=identity.observations.find(x=>x.requested===l.repo.toLowerCase()&&x.indexMetadataSource===l.registrySource);
  if(!o)throw Error("identity missing");
  const versions=d.picks.map((p,i)=>{const version=maps[i].get(pkg).version,path="released/packages/"+pkg+"/"+pkg+"."+version+"/opam";
   const meta=l.metadata.find(x=>x.package===pkg&&x.path===path);
   if(!meta)throw Error("exact recipe missing");
   return {pick:p.id,version,path,sha:meta.metadataBlob,source:"https://github.com/rocq-prover/opam/blob/"+d.opamRevision+"/"+path};});
  rows.push({package:pkg,indexRepo:l.repo,canonical:o.canonical,githubRepositoryId:o.githubRepositoryId,versions});
 }
 if(JSON.stringify(rows)!==JSON.stringify(d.rows))throw Error("stale or mismatched exact recipe join");
 return {maps,rows,comparison:comparePicks(...maps)};
}
export function renderPlatform(d){
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const link=(u,t)=>'<a href="'+esc(u)+'">'+esc(t)+'</a>';
 const maps=d.picks.map(p=>parsePick(p.csv)),c=comparePicks(...maps);
 const cards=d.rows.map(r=>'<article class="comparison"><h3>'+esc(r.package)+'</h3><p>'+link("https://github.com/"+r.canonical,r.canonical)+' · GitHub repository ID '+esc(r.githubRepositoryId)+'</p><p><strong>'+esc(r.versions[0].version)+' → '+esc(r.versions[1].version)+'</strong> · listed in these Platform picks</p>'+r.versions.map(v=>'<p>'+esc(v.pick)+' · '+link(v.source,"Exact opam recipe "+v.version)+' <code>'+esc(v.sha)+'</code></p>').join("")+'</article>').join("");
 return '<section id="platform-picks"><h2>Rocq Platform picks · same Coq 8.18.0</h2><p>'+c.shared+' common package names · '+c.changed+' changed versions · '+c.onlyA+' November-only · '+c.onlyB+' MathComp 2-only. Four already-listed repositories, eight exact package-pick observations; zero new repositories.</p><p>'+d.picks.map(p=>link(p.source,"Platform "+p.id+" CSV")+' <code>'+esc(p.sha)+'</code>').join(" · ")+' · '+link("platform-picks.json","Raw pick evidence")+' · '+link("https://github.com/Svyable/LibLib/blob/"+d.directoryRevision+"/docs/recon/identity-observations.json","Canonical identity overlay")+'</p><div class="grid">'+cards+'</div><p>Listed in this Platform pick is not a complete resolved lock or verified build. Effective source revisions and patch state are unknown; compilation and proof replay are not verified, and license grants are not audited. Absence from a pick does not establish incompatibility. These package versions attach to existing identities, not directory or ranking counts.</p></section>';
}
