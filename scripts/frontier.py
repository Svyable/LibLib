# SPDX-License-Identifier: 0BSD
"""Revision-paired Lean source observations. No project code is imported or run."""
import hashlib
import io
import json
import os
import re
import sys
import tarfile
import time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone, timedelta
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

PROJECTS = {
    "leanprover-community/physlib": "Physics",
    "google-deepmind/formal-quantum-computation": "Quantum computing",
    "openai/NavierStokesAndEuler": "Fluid dynamics",
    "FormalChem/chemlib": "Chemistry",
    "FormalChem/FormalChem": "Chemistry",
    "matheconlib/matheconlib": "Economics",
    "englib-community/Englib": "Engineering",
    "jdhart81/ecolib": "Ecology",
    "lecopivo/SciLean": "Scientific computing",
    "TensorLean/TensorLean": "GPU computing",
    "leanprover/cslib": "Computer science",
    "ImperialCollegeLondon/FLT": "Number theory",
    "google-deepmind/formal-conjectures": "Open problems",
    "Svyable/AgriLib": "Agriculture",
    "Svyable/WaveLib": "Signal processing",
    "Svyable/EnergyLib": "Energy systems",
    "Svyable/FraudLib": "Research integrity",
    "Svyable/30": "Cellular automata",
    "Svyable/500": "Combinatorics",
    "Svyable/erdos-460": "Number theory",
    "Svyable/erdos-650": "Combinatorics",
    "Svyable/TokenLib": "Knowledge representation",
}
STAMP = re.compile(r"[0-9a-f]{40}(?:[0-9a-f]{24})?")
OMIT = {".lake", "lake-packages", "build", "vendor", "vendored", "third_party", "node_modules", ".git", "deps"}
YAML = {"formalization.yaml", "catalog/semantic_metadata.yaml"}
START = re.compile(r'/-|--[^\n]*|(?:r\#*)?"|«[^»\n]*»')
NEST = re.compile(r'/-|-/')
QUOTED = re.compile(r'\\.|"', re.S)

def digest(s):
    return hashlib.sha256(s.encode()).hexdigest()[:32]

def mask(src):
    """Blank nested comments, preserve line numbers and mask strings."""
    i, parts = 0, []
    while (m := START.search(src, i)):
        parts.append(src[i:m.start()])
        token = m.group()
        i = m.end()
        if token == '/-':
            depth = 1
            while depth and (t := NEST.search(src, i)):
                depth += 1 if t.group() == '/-' else -1
                i = t.end()
            if depth:
                i = len(src)
        elif token.startswith('«'):
            parts.append(token)
            continue
        elif not token.startswith('--'):
            if token.startswith('r') and (not m.start() or not src[m.start()-1].isalnum()):
                stop = '"' + token[1:-1]
                end = src.find(stop, i)
                i = end + len(stop) if end >= 0 else len(src)
            else:
                while (t := QUOTED.search(src, i)):
                    i = t.end()
                    if t.group() == '"':
                        break
            parts.append('_lit_' + digest(src[m.start():i]))
        parts.append(' ' + '\n'*src.count('\n', m.start(), i))
    return ''.join(parts) + src[i:]

PREFIX = r'(?:@\[[^\n]*?\]\s*)?(?:(?:private|protected|public|noncomputable|unsafe|nonrec|local|scoped|partial|meta)\s+)*'
COMMAND = re.compile(PREFIX + r'(megatheorem|theorem|lemma|axiom|def|abbrev|inductive|class|structure|instance|opaque|example|namespace|section|end|variable|variables|open|export|attribute|notation|set_option|macro|syntax|alias|initialize|mutual|include|omit|universe|deriving|#\w+)\b')
NAME = re.compile(r"(?:[\w'!?]+|«[^»]+»)(?:\.(?:[\w'!?]+|«[^»]+»))*")
GAP = re.compile(r"(?<![.\w'«])(?:sorry|admit)(?![\w'»])")
def proof_start(block):
    depth = 0
    for m in re.finditer(r':=|[(){}\[\]⦃⦄]',block):
        t=m.group()
        if t == ':=':
            if not depth:
                return m.end()
        else:
            depth=max(0,depth+(1 if t in '({[⦃' else -1))
    return None

def scan(text, path, targets=False):
    lines = mask(text).splitlines()
    scopes, commands = [], []
    for i,line in enumerate(lines):
        stripped = line.lstrip()
        match = COMMAND.match(stripped)
        if not match:
            continue
        kind = match[1]
        name = NAME.match(stripped[match.end():].lstrip())
        local = name[0] if name else ''
        if kind in ('namespace','section'):
            scopes.append(local if kind == 'namespace' else '')
        elif kind == 'end' and scopes:
            scopes.pop()
        if local and (kind in ('theorem','lemma','axiom') or (targets and kind=='megatheorem')):
            full = '.'.join([s for s in scopes if s]+[local])
            if local.startswith('_root_.'):
                full = local[7:]
            commands.append((i,kind,full))
        else:
            commands.append((i,None,None))
    for j,(i,kind,name) in enumerate(commands):
        if not name:
            continue
        end = commands[j+1][0] if j+1<len(commands) else len(lines)
        block=' '.join(' '.join(lines[i:end]).split())
        cut=proof_start(block)
        status = ('axiom' if kind=='axiom' else 'gap' if GAP.search(block)
                  else 'body' if cut and block[cut:].strip() else 'statement')
        yield (path,name), (i+1,kind,status,digest(block),digest(block[:cut]))

def changes(old,current):
    rows=[]
    for path,name in sorted((old or {}).keys() | current.keys()):
        before=(old or {}).get((path,name))
        after=current.get((path,name))
        if old is None:
            delta='baseline'
        elif not before:
            delta='added'
        elif not after:
            delta='removed'
        elif before[3]==after[3]:
            delta='same'
        elif before[4]==after[4] and before[2]=='gap' and after[2]=='body':
            delta='closed'
        elif before[4]==after[4] and before[2]=='body' and after[2]=='gap':
            delta='reopened'
        else:
            delta='changed'
        line,kind,status=(after or before)[:3]
        rows.append([name,path,line,kind,status,delta,before[0] if before else None,before[2] if before else None])
    return rows

def get(url, limit, github=False):
    headers={'User-Agent':'LibLib-science-index'}
    if github and os.getenv('GH_TOKEN'):
        headers['Authorization']='Bearer '+os.environ['GH_TOKEN']
    for attempt in range(2):
        try:
            with urlopen(Request(url,headers=headers),timeout=45) as res:
                body=res.read(limit+1)
            if len(body)>limit:
                raise ValueError('Download cap')
            return body
        except OSError:
            if attempt:
                raise
            time.sleep(1)

def commit(repo, **kw):
    query=urlencode(dict(per_page=1,**kw))
    rows=json.loads(get(f'https://api.github.com/repos/{repo}/commits?{query}',2000000,True))
    if not rows:
        return None,None
    row=rows[0]
    if not STAMP.fullmatch(row['sha']):
        raise ValueError('Bad pin')
    return row['sha'],row['commit']['committer']['date']

def snapshot(repo,ref):
    archive=get(f'https://codeload.github.com/{repo}/tar.gz/{ref}',150_000_000)
    records,dups,meta={},set(),{}
    count=total=0
    with tarfile.open(fileobj=io.BytesIO(archive),mode='r|gz') as tar:
        for item in tar:
            total+=item.size
            if total>750_000_000:
                raise ValueError('Expanded archive cap')
            path=item.name.partition('/')[2]
            if not item.isfile() or not path or set(path.split('/')) & (OMIT|{'..','.'}):
                continue
            if path in YAML:
                meta[path]=tar.extractfile(item).read()
            if not path.endswith('.lean') or path.endswith('lakefile.lean'):
                continue
            count+=1
            code=tar.extractfile(item).read().decode('utf-8-sig',errors='replace')
            for key,value in scan(code,path):
                if key in records:
                    dups.add(key)
                records[key]=value
    return records,dups,count,meta

def write(p,data):
    p.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf-8')

def project(repo,cutoff,out):
    from llchem import catalog
    sha,at=commit(repo)
    if not sha:
        raise ValueError('No default head')
    base,base_at=(sha,at) if at<=cutoff else commit(repo,sha=sha,until=cutoff)
    current,dups,files,meta=snapshot(repo,sha)
    if not files:
        raise ValueError('No Lean source files')
    old=None
    if base==sha:
        old=current
    elif base:
        old,other,_,_=snapshot(repo,base)
        dups.update(other)
    for key in dups:
        current.pop(key,None)
        if old is not None:
            old.pop(key,None)
    rows=changes(old,current)
    counts=Counter(r[5] for r in rows)
    status=Counter(v[2] for v in current.values())
    if old is not None and len(current)!=len(old)+counts['added']-counts['removed']:
        raise ValueError('Transition reconciliation failed')
    catalogs=catalog(repo,meta) if repo.startswith('FormalChem/') else []
    file='data/'+repo.replace('/','__')+'.json'
    write(out/file,rows)
    stats=dict(repo=repo,field=PROJECTS[repo],sha=sha,base=base,at=at,baseAt=base_at,
               files=files,before=len(old) if old is not None else None,current=len(current),
               gaps=status['gap'],axioms=status['axiom'],bodies=status['body'],statements=status['statement'],
               omitted=len(dups),records=file,catalog=len(catalogs))
    if base:
        stats.update(oldGaps=sum(v[2]=='gap' for v in old.values()),
                     entered=sum(r[4]=='gap' and r[5]!='removed' and r[7]!='gap' for r in rows),
                     exited=sum(r[7]=='gap' and (r[5]=='removed' or r[4]!='gap') for r in rows))
    for k in ('added','removed','changed','closed','reopened'):
        stats[k]=counts[k] if base else None
    return stats,catalogs


def recheck(out,projects):
    """Resolve historical targets by exact lexical name and original path only."""
    from urllib.parse import quote
    targets=json.loads((out/'targets.json').read_text())
    pins={p['repo']:p['sha'] for p in projects}
    groups={}
    for t in targets:
        groups.setdefault((t['repo'],t['path']),[]).append(t)

    def resolve(repo):
        try:
            pins[repo]=commit(repo)[0]
        except (ValueError,OSError):
            pins[repo]=None

    def inspect(pair):
        repo,path=pair
        pin=pins.get(repo)
        if not pin:
            return
        try:
            url=f'https://raw.githubusercontent.com/{repo}/{pin}/'+quote(path)
            records=list(scan(get(url,8_000_000).decode('utf-8-sig'),path,targets=True))
        except (ValueError,OSError):
            return
        for t in groups[pair]:
            hits=[value for (_,name),value in records if name==t['name']]
            t['observed']='unmatched'
            if len(hits)==1:
                (line,kind,status,_,_),=hits
                t.update(observed='megatheorem' if kind=='megatheorem' else status, nowLine=line,nowKind=kind)

    with ThreadPoolExecutor(6) as pool:
        list(pool.map(resolve,sorted({r for r,_ in groups}-set(pins))))
        list(pool.map(inspect,groups))
    for t in targets:
        t.setdefault('observed','unavailable')
        t['nowSha']=pins.get(t['repo'])
    counts=Counter(t['observed'] for t in targets)
    print('Science target check',dict(counts),flush=True)
    bodies=[(t['name'],t['repo'],t['nowSha'],t['path'],t['nowLine']) for t in targets if t['observed']=='body']
    print('Recheck examples',json.dumps(bodies[:6]))
    print('Gap transition examples',json.dumps([(p['repo'],r[0],r[1],r[2],r[6]) for p in projects if p.get('closed') for r in json.loads((out/p['records']).read_text()) if r[5]=='closed'][:5]))
    write(out/'targets.json',targets)
    return dict(counts)


def main(root):
    from llgiga import import_giga
    pin=json.loads((root/'profiles/index.json').read_text())['revision']
    out=root/'frontier'
    (out/'data').mkdir(parents=True,exist_ok=True)
    now=datetime.now(timezone.utc).replace(microsecond=0)
    cutoff=(now-timedelta(days=7)).strftime('%Y-%m-%dT%H:%M:%SZ')
    projects,errors,catalogs=[],[],[]
    with ThreadPoolExecutor(4) as pool:
        tasks={repo:pool.submit(project,repo,cutoff,out) for repo in PROJECTS}
        extra=import_giga(out,pin)
        for repo,task in tasks.items():
            try:
                stats,rows=task.result()
                projects.append(stats)
                catalogs.extend(rows)
                print('Science project',json.dumps(stats),flush=True)
            except Exception as exc:
                msg=str(exc)[:200]
                errors.append(dict(repo=repo,error=msg))
                print('Missing project',repo,msg,flush=True)
    print('Science coverage',len(projects),'catalog rows',len(catalogs),'with caveats',sum(bool(c[-1]) for c in catalogs),extra)
    print('Science totals',{k:sum(p[k] or 0 for p in projects) for k in ('files','current','added','removed','changed','closed','reopened','gaps','bodies','axioms','statements','omitted')})
    if len(projects)<15 or len(catalogs)<500:
        raise ValueError('Insufficient coverage')
    from frontier_proposals import proposals
    pending,extra['proposals']=proposals(PROJECTS,get)
    write(out/'proposals.json',pending)
    print('Proposed Lean changes',Counter(p['repo'] for p in pending))
    extra['observed']=recheck(out,projects)
    write(out/'catalogs.json',catalogs)
    write(out/'index.json',dict(at=now.isoformat(),cutoff=cutoff,days=7,pin=pin,projects=projects,errors=errors,**extra))

if __name__=='__main__':
    main(Path(sys.argv[1]))
