"""Conservative lean4export 3.1 profile. The reference is trusted, workers are not."""
import json,sys,hashlib,subprocess
from collections import Counter
from pathlib import Path

def require(ok,msg):
    if not ok: raise ValueError(msg)

def audit(rows,plans,workers,required,reported):
    require(len(workers)==len(plans),'missing worker')
    merged={}
    for plan,worker in zip(plans,workers):
        require(list(worker)==plan,'wrong record schedule')
        for i,raw in worker.items():
            require(raw==rows[i],f'record mismatch {i}')
            merged.setdefault(i,raw)
    require(set(merged)==set(range(len(rows))),'incomplete')
    require(Counter(required)==Counter(reported),'obligations')
    return b''.join(merged[i] for i in range(len(rows)))

def negative(label,*args):
    try: audit(*args)
    except ValueError as e: print(label,'rejected',e)
    else: raise RuntimeError(label)

def run(path):
    raw=Path(path).read_bytes()
    rows=raw.splitlines(keepends=True)
    print(path,len(rows),hashlib.sha256(raw).hexdigest())
    used=set()
    thms={}
    groups=[]
    for i,row in enumerate(rows):
        x=json.loads(row)
        if 'const' in x: used.add(x['const']['name'])
        if 'inductive' in x: groups.append((i,len(x['inductive']['types'])))
        if 'thm' in x:
            t=x['thm']
            if t['all']==[t['name']]: thms[i]=t
    leaves=[i for i,t in thms.items() if t['name'] not in used]
    require(len(leaves)>=3,'need three leaf proofs')
    a,b=leaves[:2]
    require(thms[a]['type']!=thms[b]['type'],'distinct types')
    print('leaves',len(leaves),'groups',len(groups),'mutual',sum(k>1 for i,k in groups))
    # Keep b shared and a in worker 1. All expression tables remain byte-identical.
    private=leaves[:1]+leaves[2:]
    plans=[[i for i in range(len(rows)) if i not in excluded]
           for excluded in (set(private[::2]),set(private[1::2]))]
    left,right=[{i:rows[i] for i in plan} for plan in plans]
    req=[thms[i]['name'] for i in leaves]
    union=right|left
    reported=[json.loads(union[i])['thm']['name'] for i in leaves if i in union]
    require(audit(rows,plans,[left,right],req,reported)==raw,'round trip')
    bad=right.copy()
    t=dict(thms[a],name=thms[b]['name'],all=thms[b]['all'])
    bad[b]=json.dumps({'thm':t},separators=(',',':')).encode()+b'\n'
    first=bad|left
    require(all(first[i]==row for i,row in enumerate(rows)),'shadow')
    print('shadow ordinal',b,'name ID',t['name'],'types',thms[b]['type'],t['type'])
    negative('shadow',rows,plans,[left,bad],req,req)
    negative('omitted',rows,plans,[left],req,req)
    negative('duplicate',rows,plans,[left,left],req,req)
    negative('same count',rows,plans,[left,right],req,req[:-1]+req[:1])
    for i,k in groups:
        if k>1:
            split=right.copy()
            block=json.loads(rows[i])
            block['inductive']['types'].pop()
            split[i]=json.dumps(block).encode()+b'\n'
            negative('split mutual',rows,plans,[left,split],req,reported)
            break
    for label,w in [('left',left),('right',right),('shadow',bad)]:
        Path(label+'.ndjson').write_bytes(b''.join(w.values()))
    for f in [path,'left.ndjson','right.ndjson','shadow.ndjson']:
        subprocess.run([sys.executable,'bench.py','con-ron','--verified','--jobs=1',f],check=True)

if __name__=='__main__': run(sys.argv[1])
