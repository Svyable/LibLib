# SPDX-License-Identifier: 0BSD
"""Independent arithmetic audit of FraudLib #53. Never execute embedded code."""
import hashlib
import math
import re
import subprocess
import urllib.request

def extract(url, digest):
    with urllib.request.urlopen(url, timeout=45) as response:
        raw = response.read()
    assert hashlib.sha256(raw).hexdigest() == digest
    return subprocess.check_output(["pdftotext", "-layout", "-", "-"], input=raw).decode()

s = extract("https://journals.plos.org/plosone/article/file?id=10.1371%2Fjournal.pone.0224137.s001&type=supplementary",
            "7343a49ca6d0d1b88845e0e08f88d0e5fe3407598fe1b62c96475c7207bcf484")
t = extract("https://cinj.org/sites/cinj/files/documents/Combined%20Nivolumab%20and%20Ipilimumab%20or%20Monotherapy%20in%20Untreated%20Melanoma.pdf",
            "23892fc13522a3d900badd0c60b9a55299ad1385be051a91ec506a825383ca28")

def calculate(a,c,b):
    # Integer product of complementary counts, ties to even.
    def nearest(num):
        den = a[0]*b[0]
        q,r = divmod(num,den)
        return q + (2*r > den or (2*r == den and q%2 == 1))
    prod = [(a[0]-i)*(b[0]-j) for i,j in zip(a,b,strict=True)]
    observed = [x-y for x,y in zip(c,c[1:])]
    predicted = [nearest(315*(prod[i+1]-prod[i])) if k else 0 for i,k in enumerate(observed)]
    # Rebuild risk sets in reverse and sum standardized contributions.
    m=n=0
    scores,variances=[],[]
    for x,y in reversed(list(zip(observed,predicted,strict=True))):
        m+=x
        n+=y
        if m+n>1:
            scores.append((x*n-y*m)/(m+n))
            variances.append((m/(m+n))*(n/(m+n))*(x+y)*((m+n-x-y)/(m+n-1)))
    return math.erfc(abs(math.fsum(scores))/math.sqrt(2*math.fsum(variances)))

triples = re.findall(r'\bni=c\(([^)]+)\)\s*niip=c\(([^)]+)\)\s*ip=c\(([^)]+)\)',s)
rows = [list(map(int,v.split(','))) for triplet in triples for v in triplet]
rows = [r for r in rows if len(r)==22]
assert len(rows)==6, len(rows)
trial = [list(map(int,v.split())) for v in re.findall(r'^\s*Ipilimumab\s+([\d ]+)$',t,re.M)]
a,c,b = rows[3:]
matches = [r for r in trial if len(r)>10 and r[:9]==b[:9] and r[10:]==b[9:len(r)-1]]
assert len(matches)==1 and matches[0][9]==31 and b[9]==26
restored=(matches[0]+[0]*22)[:22]
results=[calculate(*rows[:3]),calculate(a,c,b),calculate(a,c,restored)]
print('FraudLib pseudo-event audit including sensitivity only',results)
for actual,expected in zip(results,[.584317187863,.372014513778,.680937531864],strict=True):
    assert abs(actual-expected)<1e-11
