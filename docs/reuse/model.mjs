// Source-observed reuse pilot. Validation checks evidence shape/identity, not Lean proofs.
const sha = /^[0-9a-f]{40}$/;
const id = /^[1-9][0-9]*$/;
const slug = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const key = (p) => p.repository.toLowerCase() + "#" + p.number;
const assert = (b, m) => { if (!b) throw new Error(m); };
function checkPR(p) {
  assert(slug.test(p.repository) && Number.isSafeInteger(p.number) && p.number > 0, "bad PR");
  assert(p.url === "https://github.com/"+p.repository+"/pull/"+p.number, "bad PR link");
  assert(sha.test(p.head) && typeof p.actor?.id === "string" && id.test(p.actor.id) && typeof p.actor.login === "string" && p.actor.login.length, "missing explicit actor/revision");
  assert(["open","closed"].includes(p.state) && typeof p.draft === "boolean" && typeof p.merged === "boolean", "bad status");
  assert(!p.merged || (p.state === "closed" && sha.test(p.mergeCommit)), "merged without receipt");
}
function checkSource(s) {
  assert(slug.test(s.repository) && sha.test(s.revision) && sha.test(s.blob) && Number.isSafeInteger(s.line) && s.line>0, "bad source pin");
  assert(typeof s.path==="string" && /^[A-Za-z0-9_.\/-]+\.lean$/.test(s.path) && !s.path.split("/").includes(".."), "bad source path");
  assert(s.url==="https://github.com/"+s.repository+"/blob/"+s.revision+"/"+s.path+"#L"+s.line, "bad source link");
}
export function summarizePilot(d) {
  assert(d.schemaVersion===1 && Number.isFinite(Date.parse(d.observedAt)) && Array.isArray(d.groups), "bad pilot");
  const clients=new Map(), providerPRs=new Set(), edges=new Map(), actors=new Map();
  for(const g of d.groups){
    checkPR(g.client);
    assert(["worked-example","regression","library-extension"].includes(g.kind) && g.edges.length>0, "bad client class");
    assert(g.verification?.conclusion==="success" && /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/actions\/runs\/[1-9][0-9]*$/.test(g.verification.upstreamCI), "missing successful CI reference");
    const ck=key(g.client), prev=clients.get(ck);
    assert(!prev || JSON.stringify(prev)===JSON.stringify(g.client), "conflicting client observation");
    clients.set(ck,g.client);
    for(const e of g.edges){
      checkPR(e.provider); [e.definition,e.resolvedDefinition,e.use].forEach(checkSource);
      assert(e.provider.actor.id!==g.client.actor.id, "same-author is not independent reuse");
      assert(e.provider.repository.toLowerCase()===g.client.repository.toLowerCase(), "cross-repo excluded from this pilot");
      assert(e.definition.repository===e.provider.repository && e.resolvedDefinition.repository===g.client.repository && e.use.repository===g.client.repository, "repository mismatch");
      assert(e.resolvedDefinition.revision===g.client.head && e.use.revision===g.client.head, "stale client source");
      assert(/^[A-Za-z_][A-Za-z0-9_.]*\.[A-Za-z_][A-Za-z0-9_]*$/.test(e.declaration) && typeof e.clientSite==="string" && e.clientSite.length && e.matchMethod==="exact theorem block text comparison, explicit proof invocation", "missing invocation evidence");
      assert(Array.isArray(e.occurrences) && e.occurrences.includes(e.use.line) && e.occurrences.every(x=>Number.isSafeInteger(x)&&x>0) && new Set(e.occurrences).size===e.occurrences.length, "bad invocation lines");
      const pk=key(e.provider), ek=JSON.stringify([pk,e.declaration,ck]);
      let old=edges.get(ek);
      assert(!old || JSON.stringify(old)===JSON.stringify(e), "conflicting duplicate evidence");
      edges.set(ek,e);providerPRs.add(pk);
      const ak=JSON.stringify([e.provider.actor.id,g.client.actor.id]);
      if(!actors.has(ak))actors.set(ak,{provider:e.provider.actor,consumer:g.client.actor,clients:new Set(),edges:new Set()});
      actors.get(ak).clients.add(ck);actors.get(ak).edges.add(ek);
    }
  }
  return {clients:clients.size,mergedClients:[...clients.values()].filter(x=>x.merged).length,openClients:[...clients.values()].filter(x=>x.state==="open").length,draftClients:[...clients.values()].filter(x=>x.state==="open"&&x.draft).length,providerPRs:providerPRs.size,declarationEdges:edges.size,relationships:[...actors.values()].map(a=>({provider:a.provider,consumer:a.consumer,clients:a.clients.size,declarationEdges:a.edges.size}))};
}
