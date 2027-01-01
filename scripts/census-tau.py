# SPDX-License-Identifier: 0BSD
"""Replay only the aggregate overlap between a public marker list and first-parent Git history."""
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
import sys

def overlap(folder, head, ids):
    assert re.fullmatch(r'[0-9a-f]{40}',head)
    cmd=['git','-C',folder,'log','--first-parent','--no-show-signature',
         '--format=%x00%H%x09%P%x09%T%x09%s%x09%b',head]
    history=[]
    for row in subprocess.check_output(cmd).split(b'\x00'):
        if not row.strip():
            continue
        h,parents,tree,subject,body=row.decode('utf8','replace').split('\t',4)
        suffix=re.search(r'\(#([0-9]+)\)$',subject)
        number=int(suffix[1]) if suffix else None
        src=re.findall('^Source-PR: (.*)$',body,re.M)
        accepted=re.findall('^Accepted-Head: (.*)$',body,re.M)
        linked=(src==['TauCetiProject/TauCeti#'+str(number)] and len(accepted)==1
                and bool(re.fullmatch('[a-f0-9]{40}',accepted[0])))
        history.append((number,h,parents,tree,linked))
    counts=Counter(r[0] for r in history)
    candidates=[r for r,parent in zip(history,history[1:])
                if r[0] in ids and counts[r[0]]==1 and r[2]==parent[1] and r[3]!=parent[3]]
    return dict(commits=len(history),unresolved=len(ids),candidates=len(candidates),
                withTrailers=sum(r[4] for r in candidates))

def make_snapshot(path,head):
    raw=Path(path).read_bytes()
    d=json.loads(raw)
    ids=next(c['unresolvedExternalIds'] for c in d['coverage'] if c['library']=='tauceti')
    ranges=[]
    for i in sorted(set(ids)):
        if ranges and ranges[-1][1]+1==i:
            ranges[-1][1]=i
        else:
            ranges.append([i,i])
    return dict(repo='TauCetiProject/TauCeti',head=head,at=d['observedAt'],
                leaderboardSHA256=sha256(raw).hexdigest(),ranges=ranges)

if __name__=='__main__':
    folder,path,*pin=sys.argv[1:]
    d=make_snapshot(path,pin[0]) if pin else json.loads(Path(path).read_text())
    ids={i for a,b in d['ranges'] for i in range(a,b+1)}
    result=overlap(folder,d['head'],ids)
    if 'result' in d:
        assert d['result']==result
    d['result']=result
    print(json.dumps(d,separators=(',',':')))
