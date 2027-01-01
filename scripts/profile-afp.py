# SPDX-License-Identifier: 0BSD
"""Extract published AFP bylines from the same Git objects as the library index."""
import argparse
import json
import os
from pathlib import Path
import re
import runpy
import tomllib

# Reuse the release pin, no-replacements Git reader and batch TOML loader.
archive = runpy.run_path(str(Path(__file__).with_name('libraries-afp.py')))
SOURCE, REV, TEMPLATE = archive['SOURCE'], archive['REV'], archive['TEMPLATE']
git = archive['git']


def project(index, people, entries):
    if (index['source'], index['revision']) != (SOURCE, REV):
        raise ValueError('Different AFP release')
    ignored = {key for key, entry in entries.items() if entry.get('statistics_ignore')}
    if ignored != {TEMPLATE}:
        raise ValueError('Review AFP statistics exclusions')
    keys = sorted(entries.keys() - ignored)
    if keys != [row[0] for row in index['rows']]:
        raise ValueError('Entry IDs differ from the library index')
    rows, used = [], set()
    for key in keys:
        # TOML table order preserves the published byline. Never project affiliations.
        authors, contributors = entries[key]['authors'], entries[key]['contributors']
        if not isinstance(authors, dict) or not authors or not isinstance(contributors, dict):
            raise ValueError('Invalid byline for ' + key)
        if authors.keys() & contributors.keys():
            raise ValueError('Review overlapping roles for ' + key)
        rows.append([key, list(authors), list(contributors)])
        used.update(authors)
        used.update(contributors)
    names = {}
    for person in sorted(used):
        name = people.get(person, {}).get('name')
        if not re.fullmatch(r'[a-z][a-z0-9]*', person) or not isinstance(name, str) or not name.strip():
            raise ValueError('Invalid AFP author record for ' + person)
        if name != name.strip() or not name.isprintable() or re.search(r'[@<>]|://', name):
            raise ValueError('Review display name for ' + person)
        names[person] = name
    return dict(source=SOURCE, revision=REV, names=names, rows=rows)


def build(root):
    index = Path(__file__).resolve().parents[1] / 'docs/libraries/afp.json'
    people = tomllib.loads(git(root, 'show', REV + ':metadata/authors.toml').decode())
    tree = git(root, 'ls-tree', '-rz', REV, '--', 'metadata/entries')
    objects = {}
    for item in tree.rstrip(b'\0').split(b'\0'):
        info, path = item.decode().split('\t', 1)
        mode, kind, oid = info.split()
        entry = re.fullmatch(r'metadata/entries/([A-Za-z0-9_+-]+)\.toml', path)
        if not entry or entry[1] in objects or kind != 'blob' or mode not in ('100644', '100755'):
            raise ValueError('Invalid AFP metadata tree')
        objects[entry[1]] = oid
    return project(json.loads(index.read_text('utf-8')), people, archive['metadata'](root, objects))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mirror', type=Path)
    os.environ['GIT_NO_LAZY_FETCH'] = '1'
    print(json.dumps(build(parser.parse_args().mirror), ensure_ascii=False, separators=(',', ':')))
