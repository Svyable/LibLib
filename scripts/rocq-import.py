import sys,tarfile,io,re,json,collections,hashlib
from pathlib import Path
archive,treeFile,prior=map(Path,sys.argv[1:])
sha='39ff49be3a18fbb4e1b482004f793b3d7c026a0d'
data=archive.read_bytes()
assert hashlib.sha256(data).hexdigest()=='ab705b875d930a15d02856e43bd8c94fbee2e0f2a6cd08e803a9245f179c1036'
def canonical(url):
 url=url.strip().split('#',1)[0].replace('git://git@github.com:','git@github.com:')
 m=re.fullmatch(r'(?:git\+)?(?:https?://|git://|ssh://git@|git@)(?:www\.)?github\.com[/:]([\w.-]+)/([\w.-]+?)(?:\.git)?/?',url,re.I)
 return '/'.join(m.groups()) if m else None
pkgs=collections.defaultdict(list)
t=tarfile.open(fileobj=io.BytesIO(data),mode='r:gz')
for f in t:
 p=f.name.split('/',1)[-1]
 if not f.isfile() or not re.fullmatch(r'released/packages/[^/]+/[^/]+/opam',p):continue
 raw=t.extractfile(f).read();x=raw.decode(errors='replace');pkg=p.split('/')[2]
 dev=re.search(r'^dev-repo:\s*"([^"]+)"',x,re.M)
 lic=re.search(r'^license:\s*(?:"([^"]+)"|\[([^\]]*)\])',x,re.M)
 labels=([lic[1]] if lic[1] else re.findall(r'"([^"]+)"',lic[2])) if lic else []
 desc=re.search(r'^synopsis:\s*"([^"]+)"',x,re.M)
 pkgs[pkg].append(dict(path=p,sha=hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest(),url=dev[1] if dev else None,slug=canonical(dev[1]) if dev else None,licenses=labels,synopsis=desc[1] if desc else None))
refs=collections.defaultdict(list); ambiguous=[]; non=[]; missing=[]
for p,rows in pkgs.items():
 slugs={r['slug'].lower() for r in rows if r['slug']}
 if not slugs:
  (non if any(r['url'] for r in rows) else missing).append(p);continue
 if len(slugs)!=1 or any(not r['slug'] for r in rows):ambiguous.append(p);continue
 refs[next(iter(slugs))].append((p,rows))
ambiguousSlugs={r['slug'].lower() for p in ambiguous for r in pkgs[p] if r['slug']}
restricted=[];clean=[]
for slug,groups in refs.items():
 if slug in ambiguousSlugs or slug in {'certicoq/certicoq','certirocq/certirocq'}:continue
 rows=[r for _,rs in groups for r in rs]
 all_labels=sorted(set(l for r in rows for l in r['licenses']))
 if any(re.search('non.commercial|proprietary|all rights|research.only|bedrock',l,re.I) for l in all_labels):restricted.append(slug);continue
 # strict explicit known common permissive/copyleft SPDX identifiers only for cohort
 if any(not r['licenses'] or any(not re.fullmatch(r'(?:MIT|BSD-[23]-Clause|ISC|Apache-2.0|LGPL-[23](?:\.0|\.1)?-(?:only|or-later)|GPL-[23](?:\.0)?-(?:only|or-later)|MPL-2.0|CC0-1.0|CECILL-[BC])',l,re.I) for l in r['licenses']) for r in rows):continue
 clean.append((slug,groups))
tree=json.loads(treeFile.read_text())
assert tree['sha']=='deb5152a1686cd8f28463a5f1567ced101068382'
assert not tree['truncated']
by={x['path']:x['sha'] for x in tree['tree'] if x['type']=='blob'}
assert all(by[r['path']]==r['sha'] for rs in pkgs.values() for r in rs)
known=set()
for p in ['docs/registry.json','docs/recon/reservoir-cohort-500.json','docs/recon/agda-cohort.json']:
 for r in json.loads((prior/p).read_text())['libraries']:
  known.add(r['repo'].lower().removeprefix('https://github.com/').rstrip('/'))
assert len(known)==1076
clean=[x for x in clean if x[0] not in known]
print(json.dumps(dict(treeVerified=3739,treeEntries=len(tree['tree']),ambiguousSourceSlugs=len(ambiguousSlugs),packages=len(pkgs),versions=sum(map(len,pkgs.values())),unambiguous=len(refs),ambiguous=len(ambiguous),nonGithubOnly=len(non),missing=len(missing),restricted=restricted,clean=len(clean),selected=[dict(repo=slug,groups=[dict(package=p,versions=rs) for p,rs in gs]) for slug,gs in sorted(clean)[:50]]),separators=(',',':')))
