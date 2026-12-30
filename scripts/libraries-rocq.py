# SPDX-License-Identifier: 0BSD
"""Read the pinned released Rocq opam manifests. No opam invocation or package downloads."""
import collections
import io
import json
import re
import subprocess
import sys

SOURCE = 'https://github.com/rocq-prover/opam'
REV = '39ff49be3a18fbb4e1b482004f793b3d7c026a0d'


def git(root, *args, data=None):
    return subprocess.check_output(['git', '--no-replace-objects', '-C', root, *args], input=data)


def fields(raw):
    # This is a projection for this archive revision, not a general opam parser.
    text = re.sub(r'""".*?"""', '', raw, flags=re.S)
    repos = re.findall(r'^dev-repo:\s*"([^"\n]*)"\s*$', text, re.M)
    if len(repos) != raw.count('dev-repo') or len(repos) > 1:
        raise ValueError('Review unexpected dev-repo syntax')
    repo = re.fullmatch(r'(?:git\+https|git)://github\.com/([A-Za-z0-9-]+/[A-Za-z0-9_.-]+?)'
                        r'(?:\.git)?/?(?:#[A-Za-z0-9._/-]+)?', repos[0] if repos else '')
    tags = re.findall(r'^tags:\s*(\[[^]]*\]|"[^"\n]*")', text, re.M)
    topics = set()
    for tag in tags:
        if re.sub(r'"[^"]*"|\s|\[|\]', '', tag):
            raise ValueError('Review unexpected tag syntax')
        topics.update(t.strip() for t in re.findall(r'"category:([^"]+)"', tag))
    return repo[1] if repo and repo[1].split('/')[1] not in ('.', '..') else None, topics


def build(root):
    at = git(root, 'show', '-s', '--format=%cI', REV).decode().strip()
    packages = collections.defaultdict(list)
    for item in git(root, 'ls-tree', '-rz', REV, '--', 'released/packages').split(b'\0'):
        if not item.endswith(b'/opam'):
            continue
        info, path = item.decode().split('\t', 1)
        mode, kind, oid = info.split()
        match = re.fullmatch(r'released/packages/([a-zA-Z0-9_-]+)/\1\.[^/]+/opam', path)
        if not match or mode not in ('100644', '100755') or kind != 'blob':
            raise ValueError('Unexpected manifest '+path)
        packages[match[1]].append(oid)
    if not packages:
        raise ValueError('No release manifests found')
    ids = sorted({oid for group in packages.values() for oid in group})
    stream = io.BytesIO(git(root, 'cat-file', '--batch', data=('\n'.join(ids)+'\n').encode()))
    manifests = {}
    for oid in ids:
        actual, kind, size = stream.readline().decode().split()
        data = stream.read(int(size))
        if actual != oid or kind != 'blob' or stream.read(1) != b'\n':
            raise ValueError('Invalid manifest object')
        manifests[oid] = fields(data.decode())
    rows = []
    for name, objects in sorted(packages.items()):
        repos, topics = set(), set()
        for oid in objects:
            repo, tags = manifests[oid]
            repos.add(repo)
            topics.update(tags)
        # A missing or unsupported URL in even one release prevents a match.
        rows.append([name, len(objects), repos.pop() if len(repos) == 1 else None, sorted(topics)])
    return dict(source=SOURCE, revision=REV, at=at, rows=rows)


if __name__ == '__main__':
    print(json.dumps(build(sys.argv[1]), ensure_ascii=False, separators=(',', ':')))
