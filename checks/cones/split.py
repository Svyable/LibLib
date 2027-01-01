# SPDX-License-Identifier: 0BSD
"""Pinned lean4export 3.1 fixture. Retain name and level tables verbatim."""
import hashlib, json, os, sys, time
from pathlib import Path

ROOTS = ['Science.SwanConductor.prod_zpow_right',
         'Science.TreeHopfAlgebras.exists_equiv_of_map_univ_eq']
PIN = '3241f42748f1fe56ba61e1b369a377448592d6037460cacf87c1662b0e7aabd9'
FIELDS = {'type','value','rhs','arg','fn','body','struct'}
def require(b, reason):
    if not b:
        raise ValueError(reason)

def map_expr(x, f):
    if isinstance(x, list):
        return [map_expr(y, f) for y in x]
    if isinstance(x, dict):
        return {k: f(v) if k in FIELDS else map_expr(v, f) for k,v in x.items()}
    return x

class Archive:
    def __init__(self, path, pin):
        data = path.read_bytes()
        require(hashlib.sha256(data).hexdigest() == pin, 'source digest')
        self.rows = list(map(json.loads,data.splitlines()))
        self.owner, self.expr, self.names = {}, [], {0:()}
        for i,d in enumerate(self.rows):
            if 'in' in d:
                z = d.get('str',d.get('num'))
                self.names[d['in']] = self.names[z['pre']] + (z.get('str',z.get('i')),)
            elif 'ie' in d:
                require(d['ie']==len(self.expr),'sparse index')
                self.expr.append(i)
            elif 'il' not in d and 'meta' not in d:
                tag, rec = next(iter(d.items()))
                group = (rec['types']+rec['ctors']+rec['recs']
                         if tag=='inductive' else [rec])
                for member in group:
                    n = member['name']
                    require(n not in self.owner, 'duplicate declaration')
                    self.owner[n] = i
        self.roots = {self.names[n]:i for n,i in self.owner.items()}

    def closure(self, roots):
        todo = [self.roots[tuple(r.split('.'))] for r in roots]
        seen = set()
        while todo:
            i = todo.pop()
            if i in seen:
                continue
            seen.add(i)
            d = self.rows[i]
            map_expr(d,lambda j: todo.append(self.expr[j]))
            if 'const' in d:
                todo.append(self.owner[d['const']['name']])
            if 'proj' in d:
                todo.append(self.owner[d['proj']['typeName']])
            for tag in ('def','opaque','thm'):
                if tag in d:
                    todo.extend(self.owner[n] for n in d[tag]['all'])
        return seen

    def project(self, seen):
        back = [j for j,i in enumerate(self.expr) if i in seen]
        fw = {j:k for k,j in enumerate(back)}
        for i,d in enumerate(self.rows):
            if i in seen:
                out = map_expr(d,fw.__getitem__)
                if 'ie' in d:
                    out['ie'] = fw[d['ie']]
                yield i,out
            elif d.keys() & {'meta','in','il'}:
                yield i,d

    def audit(self, plan, files):
        require(sorted(sum(plan,[]))==sorted(ROOTS), 'obligations')
        require(len(files)==len(plan),'missing shard')
        union = set()
        for group,path in zip(plan,files):
            seen = self.closure(group)
            union.update(seen)
            back = [j for j,i in enumerate(self.expr) if i in seen]
            with path.open() as stream:
                for i in range(len(self.rows)):
                    d = self.rows[i]
                    if i not in seen and not d.keys() & {'meta','in','il'}:
                        continue
                    row = json.loads(next(stream))
                    def lift(j):
                        require(type(j) is int and 0<=j<len(back),'index')
                        return back[j]
                    if 'ie' in row:
                        row['ie'] = lift(row['ie'])
                    require(json.dumps(map_expr(row,lift),sort_keys=True)==
                            json.dumps(d,sort_keys=True),'changed payload')
                require(stream.read()=='','extra record')
        require(union==self.closure(ROOTS),'incomplete union')
        require(set(self.owner.values()) <= union,'uncovered declarations')

def replay(path):
    start = time.monotonic()
    pid = os.posix_spawnp('con-ron',['con-ron','--verified','--jobs=1',str(path)],os.environ)
    _, status, u = os.wait4(pid,0)
    print(path, 'wall', round(time.monotonic()-start,4),'cpu',
          round(u.ru_utime+u.ru_stime,4),'peak_KiB',u.ru_maxrss,flush=True)
    require(status==0,'checker failed')

if sys.argv[1:] == ['mutual.ndjson']:
    PIN = 'ec9d51aecf865ae9fbb96753ff17f665b722ee8bcc7c515100d3859ea7b09247'
    ROOTS = ['grows','existsGrove']

def main():
    ref = Path(sys.argv[1])
    a = Archive(ref,PIN)
    plan = [[r] for r in ROOTS]
    files = [Path('left.ndjson'),Path('right.ndjson')]
    for group,path in zip(plan,files):
        seen = a.closure(group)
        print(group,len(seen & set(a.expr)), 'expressions',
              sum(i in seen for i in a.owner.values()), 'names')
        with path.open('w') as stream:
            for _,d in a.project(seen):
                print(json.dumps(d,separators=(',',':'),ensure_ascii=False),file=stream)
    a.audit(plan,files)
    print('union',len(a.expr),'expressions',len(a.owner),'names')
    bad = Path('bad.ndjson')
    lines = files[0].read_text().splitlines()
    row = json.loads(lines[-1])
    if 'thm' not in row:
        idx = max(i for i,l in enumerate(lines) if 'thm' in json.loads(l))
    else:
        idx = -1
    row = json.loads(lines[idx])
    row['thm']['type'] = 0
    lines[idx] = json.dumps(row)
    bad.write_text('\n'.join(lines)+'\n')
    for p,f,reason in [(plan,files[:1],'missing shard'),(plan[:1]*2,files[:1]*2,'obligations'),
                       (plan,[bad,files[1]],'changed payload'),(plan,files[:1]*2,'changed payload')]:
        try:
            a.audit(p,f)
        except ValueError as e:
            require(str(e)==reason,str(e))
            print('rejected',reason)
        else:
            raise RuntimeError('negative control passed')
if __name__=='__main__':
    main()
    # Replace the builder before measuring children to avoid inherited RSS.
    sys.stdout.flush()
    os.execv(sys.executable,[sys.executable,'-c',
        'from split import replay; import sys; [replay(x) for x in sys.argv[1:]]',
        sys.argv[1],'left.ndjson','right.ndjson','right.ndjson','left.ndjson',sys.argv[1]])

