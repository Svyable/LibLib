# SPDX-License-Identifier: 0BSD
"""Project factual AFP metadata and theory paths directly from a pinned Git tree."""
import argparse
import collections
import datetime
import html
import json
from pathlib import Path
import re
import subprocess
import tomllib

SOURCE = 'https://github.com/isabelle-prover/mirror-afp-2026'
REV = '12a158b68c170b8c2eb38bf3b96b9bdf65a41d02'
TEMPLATE = 'Example-Submission'


def git(root, *args, data=None):
    return subprocess.check_output(['git', '--no-replace-objects', '-C', root, *args], input=data)


def metadata(root, objects):
    """Read TOML blobs without trusting the worktree or checking out theories."""
    ids = sorted(set(objects.values()))
    raw = git(root, 'cat-file', '--batch', data=('\n'.join(ids)+'\n').encode())
    result = {}
    pos = 0
    for oid in ids:
        end = raw.index(b'\n', pos)
        actual, kind, size = raw[pos:end].decode().split()
        pos = end + 1 + int(size)
        if actual != oid or kind != 'blob' or raw[pos:pos+1] != b'\n':
            raise ValueError('Invalid metadata object')
        result[oid] = tomllib.loads(raw[end+1:pos].decode())
        pos += 1
    if pos != len(raw):
        raise ValueError('Unexpected additional metadata')
    return {name: result[oid] for name, oid in objects.items()}


def build(root):
    at = git(root, 'show', '-s', '--format=%cI', REV).decode().strip()
    entries = {}
    theories = collections.defaultdict(list)
    tree = git(root, 'ls-tree', '-rz', REV, '--', 'metadata/entries', 'thys')
    for item in tree.split(b'\0'):
        if not item:
            continue
        info, path = item.decode().split('\t', 1)
        mode, kind, oid = info.split()
        if mode not in ('100644', '100755') or kind != 'blob':
            continue
        if path.startswith('metadata/entries/'):
            match = re.fullmatch(r'metadata/entries/([A-Za-z0-9_+-]+)\.toml', path)
            if not match or match[1] in entries:
                raise ValueError('Invalid entry name or collision')
            entries[match[1]] = oid
        elif path.endswith('.thy'):
            if not re.fullmatch(r'thys/[A-Za-z0-9_+-]+/(?:[A-Za-z0-9_+-][A-Za-z0-9_.+-]*/)*[A-Za-z0-9_.+-]+\.thy', path):
                raise ValueError('Unexpected theory path')
            theories[path.split('/')[1]].append(path)
    if entries.keys() != theories.keys() or TEMPLATE not in entries:
        raise ValueError('Missing metadata or theory tree')
    topics = tomllib.loads(git(root, 'show', REV+':metadata/topics.toml').decode())
    data = metadata(root, entries)
    if {k for k, v in data.items() if v.get('statistics_ignore')} != {TEMPLATE}:
        raise ValueError('Review statistics exclusion policy')
    rows, lgpl, files = [], [], {}
    del data[TEMPLATE]
    for key, entry in sorted(data.items()):
        title = html.unescape(entry['title']).strip()
        date = entry['date']
        tags = entry['topics']
        if not title or type(date) is not datetime.date or not isinstance(tags, list) or not tags:
            raise ValueError('Malformed metadata for '+key)
        for tag in tags:
            node = topics
            for part in tag.split('/'):
                node = node[part]
        if entry['license'] == 'lgpl':
            lgpl.append(key)
        elif entry['license'] != 'bsd':
            raise ValueError('Unrecognized license')
        paths = theories[key]
        files[key] = sorted(p.split('/', 2)[2] for p in paths)
        preferred = 'thys/'+key+'/'+key+'.thy'
        example = min(paths, key=lambda p: (p != preferred, p.count('/'), p))
        rows.append([key, title, date.isoformat(), tags, 'https://isa-afp.org/entries/'+key+'.html',
                     example, len(paths)])
    return dict(source=SOURCE, revision=REV, at=at, lgpl=lgpl, rows=rows), files


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mirror', type=Path)
    parser.add_argument('--files', action='store_true', help='emit per-entry theory paths')
    args = parser.parse_args()
    archive, files = build(args.mirror)
    print(json.dumps(files if args.files else archive, ensure_ascii=False, separators=(',', ':')))
