# SPDX-License-Identifier: 0BSD
"""Inspect merged Git trees. No checkout or execution of project code."""
import collections
import json
from pathlib import Path
import re
import subprocess
import sys

from frontier import mask, scan, COMMAND

OWNER = 129682319
MEL = 'matheconlib/matheconlib'
FC = 'google-deepmind/formal-conjectures'
REV = '9c7e56b7468dcde6736b49f83b382cf6d8b6bf5e'
DATE = '2026-12-30T18:23:56.378Z'


def git(root,*args):
    return subprocess.check_output(['git','--no-replace-objects','-C',root,*args]).decode()


def paths(root,head):
    return [path for path in git(root,'diff','--name-only','-z','--no-renames','--diff-filter=AM',
                                 head+'^1',head,'--','*.lean').split('\0')
            if path.startswith(('MathEconLib/','MathEconLibExamples/','FormalConjectures/'))]


def headers(root,head,path):
    previous=git(root,'ls-tree',head+'^1','--',path)
    prior=set()
    if previous:
        prior={name for (_,name),_ in scan(git(root,'show',head+'^1:'+path),path)}
    for (_,name),(line,kind,state,*_) in scan(git(root,'show',head+':'+path),path):
        if name not in prior and kind in ('theorem','lemma'):
            yield [path,line,kind,name,state]


def match(root,h,path,name,origin):
    # Reject a local homonym. Require a unique same-line declaration at the
    # recorded origin, and a short explicit import path in the client tree.
    token=name.split('.')[-1]
    paths=git(root,'grep','-l','-w',token,h,'--','*.lean').splitlines()
    hits=[]
    for entry in paths:
        p=entry.split(':',1)[1]
        for (_,key),(n,_,state,*_) in scan(git(root,'show',h+':'+p),p):
            if key.split('.')[-1]==token:
                hits.append((p,key,n,state))
    if len(hits)!=1 or hits[0][:2]!=(origin,name) or hits[0][3]!='body':
        return
    def imports(f):
        src=mask(git(root,'show',h+':'+f))
        return [m.replace('.','/')+'.lean' for m in re.findall(
            r'^(?:public\s+)?import\s+(MathEconLib\.[\w.]+)\s*$',src,re.M)]
    direct=imports(path)
    if origin in direct:
        return hits[0][2],[]
    for mid in direct:
        if origin in imports(mid):
            return hits[0][2],[mid]


def candidates(root,rows,mel):
    """Look for later references to distinctive theorem tokens in a different file."""
    sources=collections.defaultdict(list)
    for p in rows:
        if p['repo']!=MEL:
            continue
        for path,line,kind,name,status in p['headers']:
            token=name.split('.')[-1]
            if status=='body' and re.fullmatch(r'[A-Za-z][A-Za-z0-9_]{11,}',token):
                sources[token].append((p,path,line,name))
    names={k:v[0] for k,v in sources.items() if len(v)==1}
    first=git(root,'rev-list','--first-parent','--reverse',REV).splitlines()
    position={h:i for i,h in enumerate(first)}
    assert all(p['merge'] in position for p,_,_,_ in names.values())
    freq=collections.Counter(r['mergeCommit'] for r in mel)
    refs={}
    for record in mel:
        h=record['mergeCommit']
        if h not in position or freq[h]!=1 or record['actorId'] in (OWNER,None):
            continue
        pr=int(record['id'].split('#')[1])
        if not git(root,'show','-s','--format=%s',h).startswith('Merge pull request #'+str(pr)+' '):
            continue
        # New files remove ambiguity about which lines the client PR added.
        added=git(root,'diff','--name-only','-z','--no-renames','--diff-filter=A',h+'^1',h,
                  '--','MathEconLib/*.lean','MathEconLibExamples/*.lean')
        for path in added.split('\0'):
            if not path:
                continue
            src=git(root,'show',h+':'+path)
            for i,line in enumerate(mask(src).split('\n'),1):
                if COMMAND.match(line.lstrip()):
                    continue
                for token in re.findall(r"[\w'!?]+",line):
                    if token not in names:
                        continue
                    p,origin,n,name=names[token]
                    if position[h]<=position[p['merge']] or path==origin:
                        continue
                    key=(p['number'],name,pr)
                    refs.setdefault(key,dict(provider=p['number'],name=name,origin=origin,line=n,
                                             client=pr,actor=record['actorId'],login=record['actor'],
                                             path=path,use=i,merge=h))
    accepted=[]
    for k,r in sorted(refs.items()):
        witness=match(root,r['merge'],r['path'],r['name'],r['origin'])
        if witness:
            r['then'],r['via']=witness
            accepted.append(r)
    return accepted


def build(data,cache):
    if data['observedAt']<DATE:
        raise ValueError('Receipts predate snapshot')
    mel=[]
    rows=[]
    for r in data['records']:
        if r.get('mergedAt','')[:19]>DATE[:19] or r.get('status')!='confirmed':
            continue
        repo,n=r['id'].split('#')
        if repo not in (MEL,FC):
            continue
        if repo==MEL:
            mel.append(r)
        if r.get('actorId')!=OWNER:
            continue
        h=r['mergeCommit']
        assert r['actor']=='Svyable' and r['url']==f'https://github.com/{repo}/pull/{n}'
        assert r['mergeEvidence']=='github-native' and re.fullmatch('[0-9a-f]{40}',h)
        root=cache/('history' if repo==MEL else 'fc')
        parents=git(root,'show','-s','--format=%P',h).split()
        subject=git(root,'show','-s','--format=%s',h).strip()
        if repo==MEL:
            assert len(parents)==2 and parents[1]==r['head'] and subject.startswith('Merge pull request #'+n+' ')
        else:
            assert len(parents)==1 and subject.endswith('(#'+n+')')
        files=paths(root,h)
        rows.append(dict(repo=repo,number=int(n),merge=h,base=parents[0],at=r['mergedAt'],files=files,
                         headers=[item for path in files for item in headers(root,h,path)]))
    assert len(rows)==len({r['merge'] for r in rows})==52
    return dict(owner=OWNER,at=DATE,history=REV,pulls=sorted(rows,key=lambda r:r['at'],reverse=True),
                references=candidates(cache/'history',rows,mel))


if __name__=='__main__':
    print(json.dumps(build(json.loads(Path(sys.argv[1]).read_bytes()),Path(sys.argv[2])),separators=(',',':')))
