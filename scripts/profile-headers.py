# SPDX-License-Identifier: 0BSD
"""Extract explicit file bylines from a pinned Lean project without a checkout."""
import argparse
from io import BytesIO
import json
import os
from pathlib import Path
import re
import subprocess


MATHLIB = 'leanprover-community/mathlib4'
PROJECTS = {
    MATHLIB: ('366308a354b211e62779aa11011c3f9021ec3d88', ['Mathlib']),
    'leanprover-community/physlib': ('b0285e50a1a074bc7e65040a1772118d915379a3',
                                     ['Physlib', 'PhyslibAlpha', 'QuantumInfo']),
    'matheconlib/matheconlib': ('aca55a5f3b99acce6c22ef64f3a56c278854c041', ['MathEconLib']),
    'FormalChem/FormalChem': ('a87b61af0511edc93adf8abd148279577d28de5b', ['FormalChem']),
}
# These bylines use a comma as the delimiter. Keep initials, parenthetical names
# and model labels intact. Hold mixed roles and ambiguous separators for review.
WORD = r"[^\W\d_]+(?:[-'’—][^\W\d_]+)*"
TOKEN = rf"(?:{WORD}|[^\W\d_]\.|\({WORD}(?: {WORD})*\))"
LABEL = re.compile(rf"{TOKEN}(?: {TOKEN})*(?: [0-9]+(?:\.[0-9]+)?)?")
QUALIFIER = re.compile(r'\b(?:and|based|adapted|by|with|using|from|via|assisted)\b', re.I)


def byline(raw):
    """Return the Authors field's one-based line and its exact ordered labels."""
    first, end, rest = raw.partition(b'-/')
    if not end or (rest and not rest.startswith((b'\n', b'\r\n'))):
        return None
    block = first.decode('utf-8-sig').replace('\r\n', '\n')
    if not block.startswith('/-\nCopyright (c) ') or '/-' in block[2:]:
        return None
    preamble, header, field = block.partition('\nAuthors: ')
    if not header or 'Authors:' in preamble or not field.endswith('\n'):
        return None
    if not re.fullmatch(r'(?:Copyright \(c\) 20\d\d [^\n]+(?:,\n[^\n]+)*\.[ \n]All rights reserved\.\n)+'
                        r'Released under [^\n]+', preamble[3:]):
        return None
    lines = field[:-1].split('\n')
    if any(not line.endswith(',') for line in lines[:-1]):
        return None
    labels = [part.strip(' ') for line in lines for part in line.removesuffix(',').split(',')]
    if lines[-1].endswith(',') or any(not LABEL.fullmatch(x) or QUALIFIER.search(x) for x in labels):
        return None
    return preamble.count('\n') + 2, list(dict.fromkeys(labels))


def git(root, *args, data=None):
    return subprocess.check_output(['git', '--no-replace-objects', '-C', root, *args],
                                   input=data, env={**os.environ, 'GIT_NO_LAZY_FETCH': '1'})


def paths(tree, roots):
    files = {}
    for entry in tree.split(b'\0'):
        if not entry:
            continue
        info, path = entry.decode().split('\t', 1)
        mode, kind, oid = info.split()
        if mode not in ('100644', '100755') or kind != 'blob' or not path.endswith('.lean'):
            continue
        if path.split('/')[0] not in roots or not re.fullmatch(r'(?:[a-zA-Z0-9_]+/)+[a-zA-Z0-9_]+\.lean', path):
            raise ValueError('Review unexpected source path')
        if path in files:
            raise ValueError('Repeated source path')
        files[path] = oid
    if set(roots) != {p.split('/')[0] for p in files}:
        raise ValueError('Missing source root')
    return sorted(files.items())


def build(root, repo):
    rev, dirs = PROJECTS[repo]
    if git(root, 'cat-file', '-t', rev) != b'commit\n':
        raise ValueError('Expected commit')
    at = git(root, 'show', '-s', '--format=%cI', rev).decode().strip().replace('+00:00', 'Z')
    files = paths(git(root, 'ls-tree', '-rz', rev, '--', *dirs), dirs)
    rows = []
    for start in range(0, len(files), 512):
        batch = files[start:start+512]
        ids = ''.join(oid+'\n' for _, oid in batch).encode()
        stream = BytesIO(git(root, 'cat-file', '--batch', data=ids))
        for path, oid in batch:
            actual, kind, size = stream.readline().decode().split()
            raw = stream.read(int(size))
            if actual != oid or kind != 'blob' or stream.read(1) != b'\n':
                raise ValueError('Unexpected Git object')
            authors = byline(raw)
            if authors:
                rows.append([path, *authors])
        if stream.read(1):
            raise ValueError('Extra Git data')
    return dict(source='https://github.com/'+repo, revision=rev, at=at, scanned=len(files), rows=rows)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mirror', type=Path, help='Local Git repository containing the pinned commit')
    parser.add_argument('--repo', choices=PROJECTS, default=MATHLIB)
    args = parser.parse_args()
    print(json.dumps(build(args.mirror, args.repo), ensure_ascii=False, separators=(',', ':')))
