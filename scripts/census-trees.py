# SPDX-License-Identifier: 0BSD
"""Check raw source metadata at pinned GitHub commits without running project code."""
from collections import Counter
import json
import os
import re
import subprocess
import sys
from pathlib import Path

cache=Path(sys.argv[1])
omit={'.git','.lake','build','dist','vendor','vendored','third_party','lake-packages','deps','node_modules'}
def snapshot(repo,pin):
    assert re.fullmatch('[a-zA-Z0-9-]+/[a-zA-Z0-9_.-]+',repo) and repo.split('/')[1] not in ('.','..')
    folder=cache/repo.replace('/','--')
    if not folder.exists():
        subprocess.run(['git','clone','--quiet','--depth=1','--filter=blob:none','--no-checkout',
                        '--single-branch','--no-tags','https://github.com/'+repo+'.git',folder],check=True,timeout=80)
    def git(*args):
        return subprocess.check_output(['git','-C',folder,*args],timeout=60)
    if pin:
        assert re.fullmatch('[0-9a-f]{40}',pin)
        if git('rev-parse','HEAD').decode().strip()!=pin:
            git('fetch','--depth=1','--filter=blob:none','origin',pin)
    head=git('rev-parse',pin or 'HEAD').decode().strip()
    paths=[]
    for entry in git('ls-tree','-rz',head).split(b'\0'):
        if not entry:
            continue
        data,path=entry.decode().split('\t',1)
        mode,kind,sha=data.split()
        if mode not in ('100644','100755') or kind!='blob' or not path.endswith('.lean'):
            continue
        parts=path.lower().split('/')
        if parts[-1]=='lakefile.lean' or omit.intersection(parts):
            continue
        paths.append([path,sha])
    assert paths,repo
    return [repo,head,len(paths),paths[:4],{r[1] for r in paths}]

rows=json.loads(Path(sys.argv[2]).read_text())
if isinstance(rows,dict):
    rows=rows["rows"]
trees=[snapshot(r[0],r[1]) for r in rows]
occurrences=Counter(blob for r in trees for blob in r[-1])
for r in trees:
    ids=r.pop()
    r.extend([len(ids),sum(occurrences[x]==1 for x in ids)])
print(json.dumps({'distinct':len(occurrences),'shared':sum(n>1 for n in occurrences.values()),
                  'rows':trees},separators=(',',':')))
