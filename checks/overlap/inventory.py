"""Reconcile named records of the hash-pinned ABC challenge with MIT's log."""
from collections import Counter
from pathlib import Path
import json,re,sys
from audit import require

names={0:''}
types={}
for row in sys.stdin.buffer:
    x=json.loads(row)
    if 'in' in x:
        part=x.get('str',x.get('num'))
        base=names[part['pre']]
        names[x['in']]=(base+'.' if base else '')+str(part.get('str',part.get('i')))
    else:
        for kind in ('thm','axiom','ax','opaque'):
            if kind not in x: continue
            d=x[kind]
            name=names[d['name']]
            if name.startswith('Statements.') and name.endswith('.proof'):
                require(name not in types,'duplicate statement')
                types[name]=(kind,d['type'])
reported=re.findall(r'^con-ron: theorem (.+) justified by the solution$',Path('abclog').read_text(),re.M)
print('challenge',len(types),'reported',len(reported),'missing',list(set(types)-set(reported))[:5],'extra',list(set(reported)-set(types))[:5])
require(Counter(types.keys())==Counter(reported) and len(types)==287,'coverage')
print('Statements.abc.proof',types['Statements.abc.proof'])
