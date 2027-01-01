// Source identity is the original registry source, never a preserved copy or dependency.
export const normalizeRepo = value => {
  if (typeof value !== "string" || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(value)) throw Error("Invalid original source repository");
  const slug = value.toLowerCase();
  if (slug.startsWith("palomararchive/")) throw Error("Preservation copies are not original source projects");
  return slug;
};
export const exactRecordURL = row => "https://data.palomar-registry.org/entries/" + row.id + "-v" + row.version + ".json";
export const sourceURL = row => "https://github.com/" + row.source.repository + "/commit/" + row.source.commit;
export function summarize(entries) {
  const versions = new Map(), ids = new Map(), projects = new Map();
  for (const row of entries) {
    if (row.status !== "registered") throw Error("Only registered records");
    if (!/^PALOMAR-\d{4}-\d{2}-\d{2}-\d{6}$/.test(row.id) || !Number.isInteger(row.version) || row.version < 1) throw Error("Invalid exact version");
    const repo = normalizeRepo(row.source.repository);
    if (!/^[a-f0-9]{40}$/.test(row.source.commit)) throw Error("Unpinned original source");
    if (row.authorAccountVerification !== "not-verified") throw Error("No asserted author-account mapping in this pilot");
    const key = row.id + "@" + row.version;
    if (versions.has(key)) {
      if (JSON.stringify(versions.get(key)) !== JSON.stringify(row)) throw Error("Conflicting exact version observations");
      continue;
    }
    versions.set(key,row);
    if (!ids.has(row.id) || ids.get(row.id).version < row.version) ids.set(row.id,row);
  }
  for (const row of ids.values()) {
    const repo = normalizeRepo(row.source.repository);
    if (!projects.has(repo)) projects.set(repo,[]);
    projects.get(repo).push(row);
  }
  return {versions,ids,projects};
}
export function projectKind(data,repo) {
  const match = data.catalogBaseline.matches.find(m=>m.repo === normalizeRepo(repo));
  return match ? {label:"Existing directory entry",id:match.id} : {label:"Source project candidate · not ranked"};
}
export function filterProjects(data,query,context=()=>'') {
  const q=query.trim().toLowerCase();
  return [...summarize(data.entries).projects].filter(([repo,rows]) => !q || repo.includes(q) || rows.some(r=>[r.title,r.id,...r.authors,context(r)].some(x=>x.toLowerCase().includes(q))));
}
