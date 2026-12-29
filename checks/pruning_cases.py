"""Enumerate finite decision tables with exact integer masses and welfare."""
from itertools import product
from collections import Counter
from fractions import Fraction

count = Counter()
def verify(rows,mass,f,w):
    def fixed(a):
        return sum(m*r[a] for m,r in zip(mass,rows))
    def stake(a):
        return sum(m*s for m,s,b in zip(mass,w,f) if b!=a)
    g=sum(m*r[b] for m,r,b in zip(mass,rows,f))
    acts=range(len(rows[0]))
    value=max(map(fixed,acts))
    envelope=min(map(stake,acts))
    assert 0 <= g-value <= envelope
    for a in acts:
        assert (fixed(a)==g)==all(m==0 or r[b]==r[a] for m,r,b in zip(mass,rows,f))
    penalty=[[0 if a==b else -s for a in acts] for b,s in zip(f,w)]
    full=sum(m*max(r) for m,r in zip(mass,penalty))
    pooled=max(sum(m*r[a] for m,r in zip(mass,penalty)) for a in acts)
    assert full-pooled==envelope
    count['optimal policy cases']+=1
    count['safe']+=int(value==g)
    count['positive sharp']+=int(value<g and g-value==envelope)
    count['safe with nonconstant optimal policy on support']+=int(g==value and len({b for m,b in zip(mass,f) if m})>1)
for n,k,vals in [(3,2,(-1,0,2)),(2,3,(-1,0,2)),(3,3,(0,1))]:
    for rows in product(list(product(vals,repeat=k)),repeat=n):
        w=[max(r)-min(r) for r in rows]
        opt=[[i for i,y in enumerate(r) if y==max(r)] for r in rows]
        for mass in product(range(3),repeat=n):
            if not sum(mass): continue
            count['tables including weights']+=1
            for f in product(*opt):verify(rows,mass,f,w)
bits=list(product(range(2),repeat=2))
for retained in [(),(0,),(1,),(0,1)]:
    inputs=sorted(set(tuple(x[i] for i in retained) for x in bits))
    value=max(sum(Fraction(policy[inputs.index(tuple(x[i] for i in retained))]==(x[0]^x[1]),4) for x in bits)
              for policy in product(range(2),repeat=len(inputs)))
    assert value==(1 if len(retained)==2 else Fraction(1,2))
    print('retained',retained,'best',value)
assert count['optimal policy cases']==146790
assert count['safe with nonconstant optimal policy on support']>0
print(dict(count))
