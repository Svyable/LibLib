// A small source-qualified metadata adapter. It does not resolve persons by name,
// establish proof validity, or assign contributor credit.
const DOI = /^10\.\d{4,9}\/[a-z0-9._;()/:+-]+$/i;
const HASH = /^[0-9a-f]{64}$/;
export function normalizeDoi(value) {
  if (typeof value !== 'string') throw new Error('DOI missing');
  const unprefixed = value.trim().replace(/^https:\/\/(?:dx\.)?doi\.org\//i, '').replace(/^doi:\s*/i, '');
  const q = decodeURIComponent(unprefixed).toLowerCase();
  if (!DOI.test(q)) throw new Error('invalid or noncanonical DOI');
  return q;
}
function obs(provider, expected, returned, source, digest, observedAt, fields) {
  const doi = normalizeDoi(expected);
  if (doi !== normalizeDoi(returned)) throw new Error('provider identity mismatch');
  if (!HASH.test(digest)) throw new Error('invalid payload digest');
  const u = new URL(source);
  const hosts = {crossref:'api.crossref.org',openalex:'api.openalex.org',datacite:'api.datacite.org'};
  if (u.protocol !== 'https:' || u.hostname !== hosts[provider]) throw new Error('invalid provider URI');
  if (!Number.isFinite(Date.parse(observedAt))) throw new Error('invalid observation date');
  return {workKey:`doi:${doi}`, provider, source, digest, observedAt, status:'observed-metadata', ...fields};
}
export function crossref(expected, msg, source, digest, observedAt) {
  if (!msg || !Array.isArray(msg.title) || !msg.title[0]) throw new Error('missing title');
  return obs('crossref', expected, msg.DOI, source, digest, observedAt, {
    title:msg.title[0], workType:msg.type??null,
    authorLabels:(msg.author??[]).map(x=>({asDeposited:[x.given,x.family].filter(Boolean).join(' '), orcid:x.ORCID??null})),
    updateTo: Array.isArray(msg['update-to']) ? msg['update-to'].map(x=>({doi:normalizeDoi(x.DOI??x.doi), type:x.type??null})) : null,
    attribution:'registry-supplied, not an independently verified person match'
  });
}
export function openalex(expected, row, source, digest, observedAt) {
  if (!row || typeof row.id!=='string' || !/^https:\/\/openalex\.org\/W\d+$/.test(row.id) || !row.title) throw new Error('invalid OpenAlex work');
  return obs('openalex',expected,row.doi,source,digest,observedAt,{
    providerWorkId:row.id, title:row.title, workType:row.type??null, publicationYear:row.publication_year??null,
    authorLabels:(row.authorships??[]).map(x=>({asDeposited:x.raw_author_name??x.author?.display_name??null, providerAuthorId:x.author?.id??null, orcid:x.author?.orcid??null})),
    attribution:'provider associations, not verified LibLib identity links'
  });
}
export function datacite(expected, row, source, digest, observedAt) {
  if (!row || !Array.isArray(row.titles) || !row.titles[0]?.title) throw new Error('missing DataCite title');
  return obs('datacite',expected,row.doi,source,digest,observedAt,{
    title:row.titles[0].title, workType:row.types?.resourceTypeGeneral??null, publicationYear:row.publicationYear??null,
    landingPage:row.url??null, authorLabels:(row.creators??[]).map(x=>({asDeposited:x.name??null, identifiers:(x.nameIdentifiers??[]).filter(i=>i.nameIdentifierScheme==='ORCID').map(i=>i.nameIdentifier)})),
    reportedRights:(row.rightsList??[]).map(x=>({identifier:x.rightsIdentifier??null,uri:x.rightsUri??null})),
    attribution:'registry-supplied; license pertains to deposited work, not unrelated proof source'
  });
}
// Group only by a strong exact normalized work ID. Never group authors by name.
export function groupWorks(observations) {
  const by = new Map();
  for (const o of observations) {
    if (o.status!=='observed-metadata' || !o.workKey.startsWith('doi:')) throw new Error('not an observed DOI record');
    const k=`doi:${normalizeDoi(o.workKey.slice(4))}`;
    if (k!==o.workKey) throw new Error('noncanonical key');
    if (!by.has(k)) by.set(k,[]);
    by.get(k).push(o);
  }
  return Array.from(by, ([workKey, providerObservations])=>({workKey, providerObservations}));
}
export function unavailable(provider,status,observedAt,source) {
  if (!['rate-limited','unavailable','not-found','not-queried'].includes(status)) throw new Error('unknown availability state');
  return {provider,status,observedAt,source,workKey:null};
}
