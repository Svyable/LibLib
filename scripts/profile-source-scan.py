# SPDX-License-Identifier: 0BSD
"""Project source census from pinned Git objects. No checkout or Lean execution."""
import argparse
from collections import Counter, defaultdict
import hashlib
import json
from pathlib import Path
import re
import subprocess
from urllib.parse import quote

from frontier import COMMAND, NAME, mask

OWNER = 129682319
KINDS = ('theorem', 'lemma', 'def', 'abbrev')
EXCLUDED = {'.lake', 'lake-packages', '.git', '.cache', 'build', 'dist', 'deps',
            'vendor', 'vendored', 'third-party', 'third_party', 'thirdparty', 'node_modules'}
SCAN = Path(__file__).resolve().parents[1] / 'docs/profiles/source-scan.json'


def declarations(text):
    """Same-line, named source headers, using the scientific frontier lexer."""
    for line, src in enumerate(mask(text).split('\n'), 1):
        body = src.lstrip()
        cmd = COMMAND.match(body)
        if not cmd or cmd[1] not in KINDS:
            continue
        tail = body[cmd.end():]
        if not tail or not tail[0].isspace():
            continue
        name = NAME.match(tail.lstrip())
        if name and name[0] != '_' and not name[0].startswith('_lit_'):
            yield cmd[1], name[0], line


def git(root, *args, data=None):
    return subprocess.run(['git', '--no-replace-objects', '-C', root, *args],
                          check=True, input=data, stdout=subprocess.PIPE).stdout


def repository(cache, repo, sha, fetch):
    if not re.fullmatch(r'Svyable/[A-Za-z0-9_][A-Za-z0-9._-]*', repo) or not re.fullmatch(
            r'[0-9a-f]{40}(?:[0-9a-f]{24})?', sha):
        raise ValueError('Invalid owner, project or commit')
    root = cache / repo.split('/')[1]
    if fetch and not root.exists():
        root.mkdir(parents=True)
        fmt = 'sha256' if len(sha) == 64 else 'sha1'
        git(root, 'init', '--bare', '-q', '--object-format=' + fmt)
        git(root, 'fetch', '--quiet', '--depth=1', '--no-tags',
            'https://github.com/' + repo + '.git', sha)
    if git(root, 'cat-file', '-t', sha) != b'commit\n':
        raise ValueError('Expected a commit')
    return root


def lean_path(path):
    *dirs, name = path.split('/')
    return (name.endswith('.lean') and name.lower() != 'lakefile.lean'
            and not any(d.lower() in EXCLUDED or d in ('', '.', '..') for d in dirs))


def files(root, sha):
    pairs = []
    for entry in git(root, 'ls-tree', '-rz', sha).split(b'\0'):
        if not entry:
            continue
        info, path = entry.decode().split('\t', 1)
        mode, kind, oid = info.split()
        if mode in ('100644', '100755') and kind == 'blob' and lean_path(path):
            pairs.append([path, oid])
    return sorted(pairs)


def read_blobs(root, ids):
    if not ids:
        return
    data = git(root, 'cat-file', '--batch', data=('\n'.join(ids) + '\n').encode())
    start = 0
    for oid in ids:
        pos = data.index(b'\n', start)
        observed, kind, n = data[start:pos].decode().split()
        start = pos + 1 + int(n)
        if observed != oid or kind != 'blob' or data[start:start + 1] != b'\n':
            raise ValueError('Git blob framing error')
        yield oid, data[pos + 1:start]
        start += 1
    if start != len(data):
        raise ValueError('Extra Git data')


def counts(ids, scans):
    total = Counter()
    for oid in ids:
        total.update(scans[oid][0])
    return {kind: total[kind] for kind in KINDS}


def location(repo, sha, path):
    return dict(repo=repo, path=path, url=f'https://github.com/{repo}/blob/{sha}/'+quote(path))


def build(index, cache, fetch=False):
    if index['owner'] != OWNER or index.get('stale') or not index.get('complete', True):
        raise ValueError('Expected the complete inventory for this account')
    projects, scans, paths = [], {}, defaultdict(list)
    names, content = set(), defaultdict(list)
    manifest = hashlib.sha256()
    for row in index['projects']:
        repo, sha = row['repo'], row['sha']
        if repo.lower() in names:
            raise ValueError('Duplicate project')
        names.add(repo.lower())
        root = repository(cache, repo, sha, fetch)
        pairs = files(root, sha)
        if not pairs or ('files' in row and (row['files'] != len(pairs) or sorted(row['paths']) != pairs)):
            raise ValueError('Inventory and pinned paths differ for ' + repo)
        manifest.update(json.dumps([repo, sha, pairs], separators=(',', ':')).encode() + b'\n')
        ids = [b for _, b in pairs]
        for oid, raw in read_blobs(root, sorted(set(ids) - scans.keys())):
            content[hashlib.sha256(raw).digest()].append(oid)
            totals, first = Counter(), {}
            for kind, name, line in declarations(raw.decode('utf-8-sig')):
                totals[kind] += 1
                first.setdefault(kind, (name, line))
            scans[oid] = (totals, first)
        examples = {}
        for path, oid in pairs:
            loc = location(repo, sha, path)
            paths[oid].append(loc)
            for kind, (name, line) in scans[oid][1].items():
                if kind not in examples:
                    examples[kind] = dict(kind=kind, name=name, path=path, line=line,
                                          url=loc['url']+'#L'+str(line))
        projects.append(dict(repo=repo, sha=sha, paths=len(ids), blobs=len(set(ids)),
                             raw=counts(ids, scans), distinct=counts(set(ids), scans),
                             examples=[examples[k] for k in KINDS if k in examples]))
    shared = [dict(blob=oid, locations=locations) for oid, locations in sorted(paths.items())
              if len({loc['repo'] for loc in locations}) > 1]
    degree = Counter(repo for group in shared for repo in {l['repo'] for l in group['locations']})
    # A Git object name depends on the repository hash format. Identical
    # sources can carry different object IDs across SHA-1 and SHA-256 trees.
    overlaps = []
    grouped = Counter()
    for digest, ids in sorted(content.items()):
        if sum(len(paths[oid]) for oid in ids) < 2:
            continue
        locs = [dict(loc, blob=oid) for oid in ids for loc in paths[oid]]
        repos = {loc['repo'] for loc in locs}
        if len(repos) > 1:
            overlaps.append(dict(sha256=digest.hex(), locations=locs))
            grouped.update(repos)
    for project in projects:
        project['sharedBlobs'] = degree[project['repo']]
        project['sharedContents'] = grouped[project['repo']]
    total = sum(map(len, paths.values()))
    return dict(schema=1, owner=OWNER, at=index['at'], inventoryProjects=len(projects),
                inventoryFiles=total, paths=total, blobs=len(scans), sharedBlobs=len(shared),
                manifestSha256=manifest.hexdigest(), raw=counts((b for b in paths for _ in paths[b]), scans),
                distinct=counts(scans, scans), byteContents=len(content),
                byteDistinct=counts((ids[0] for ids in content.values()), scans),
                projects=projects, overlaps=shared, sharedContents=len(overlaps), contentOverlaps=overlaps)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache', type=Path, help='Directory of local bare Git repositories by name')
    parser.add_argument('--fetch', action='store_true', help='Fetch missing public commits into a new cache')
    parser.add_argument('--profile', type=Path, help='Build from a complete public profile instead of replaying')
    args = parser.parse_args()
    original = json.loads(args.profile.read_bytes())['inventory'] if args.profile else json.loads(SCAN.read_bytes())
    result = json.dumps(build(original, args.cache, args.fetch), separators=(',', ':'), ensure_ascii=False)
    if args.profile:
        print(result)
    elif result + '\n' != SCAN.read_text():
        raise SystemExit('Source inventory replay mismatch')
    else:
        print('Pinned source inventory replay passed')


if __name__ == '__main__':
    main()
