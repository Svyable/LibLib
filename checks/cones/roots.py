# SPDX-License-Identifier: 0BSD
"""Compare a frozen challenge to one receipt per assigned obligation.
Receipts here are name lists, never evidence of kernel acceptance."""
import json, sys, hashlib
from pathlib import Path
from collections import Counter

pins = {'abc':'b51028490c60e92238301b43f4ac57f46147183576b3e1a5f6b7371fa2b65417',
        'gln':'ed38cb3f4b485b1110c11b77529d609d00f75b31283bc1e75ced2452e8e7b18e'}

def exact(expected, batches):
    got = Counter(n for batch in batches for n in batch)
    if got != Counter(expected):
        raise ValueError((Counter(expected)-got,got-Counter(expected)))

if __name__ == '__main__':
    name, path, *files = sys.argv[1:]
    raw = Path(path).read_bytes()
    if hashlib.sha256(raw).hexdigest() != pins[name]:
        raise ValueError('reference digest')
    roots = json.loads(raw)['theorem_names']
    if len(set(roots)) != len(roots):
        raise ValueError('duplicate reference')
    if files:
        exact(roots,[json.loads(Path(p).read_text()) for p in files])
    else:
        exact(roots,[roots[k::8] for k in range(8)])
        try:
            exact(roots,[roots[:-1],roots[:1]])
        except ValueError as err:
            print('equal-count control rejected',err)
        else:
            raise RuntimeError('substitution accepted')
    print(name,len(roots),'obligations')

