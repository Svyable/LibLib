# SPDX-License-Identifier: 0BSD
"""Plan exact last reads for dense, canonical Lean 4.36 NDJSON exports."""
from array import array
import json, sys
from pathlib import Path

def events(obj):
    if 'ie' in obj:
        for tag, keys in [('app',('fn','arg')), ('lam',('type','body')),
                ('forallE',('type','body')), ('letE',('type','value','body')),
                ('proj',('struct',)), ('mdata',('expr',))]:
            if tag in obj:
                for key in keys:
                    yield obj[tag][key]
        return
    for tag in ('axiom','quot','def','opaque','thm'):
        if tag in obj:
            yield obj[tag]['type']
            if tag in ('def','opaque','thm'):
                yield obj[tag]['value']
    if 'inductive' in obj:
        d=obj['inductive']
        for group in ('types','ctors','recs'):
            for v in d[group]:
                yield v['type']
                for rule in v.get('rules',[]):
                    yield rule['rhs']

def build(path):
    flags=bytearray()
    last=array('Q')
    with open(path,'rb') as stream:
        for line in stream:
            obj=json.loads(line)
            for i in events(obj):
                if not 0 <= i < len(last):
                    raise ValueError('forward reference')
                flags[last[i]] &= 2
                last[i]=len(flags)
                flags.append(1)
            if 'ie' in obj:
                if obj['ie'] != len(last):
                    raise ValueError('non-dense ID')
                last.append(len(flags))
                flags.append(3)
    live=peak=0
    for pos, flag in enumerate(flags):
        live += (flag >> 1) - (flag & 1)
        flags[pos] &= 1
        peak=max(peak,live)
    if live: raise ValueError('unbalanced plan')
    Path(path+'.flags').write_bytes(flags)
    print(path,len(last),peak,len(flags))
if __name__=='__main__':
    for path in sys.argv[1:]: build(path)
