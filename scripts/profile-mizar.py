# SPDX-License-Identifier: 0BSD
"""Project ordered bibliography bylines for the exact Mizar library snapshot."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import runpy

HERE = Path(__file__).resolve().parent
INDEX = HERE.parent / 'docs/libraries/mizar.json'
# Reuse the library indexer's title, link and collision checks.
MIZAR = runpy.run_path(str(HERE / 'libraries-mizar.py'))

# Only the typography observed in this edition. Preserve the distinction
# between e with cedilla and e with ogonek even when the names look similar.
TEX = {
    r'\c{e}': 'ȩ', r'\k{e}': 'ę', r'\k{a}': 'ą',
    r'\"o': 'ö', r'\.{Z}': 'Ż', r'\.Z': 'Ż', r'\.z': 'ż',
    r"\'{S}": 'Ś', r"\'s": 'ś', r"\'{e}": 'é', r"\'e": 'é', r"\'{o}": 'ó',
    r"\'o": 'ó', r"\'{n}": 'ń', r"\'n": 'ń',
}


def display(raw):
    raw = re.sub(r'\\([lL])(?:\{\}| |(?=[},]|$))', lambda m: 'ł' if m[1] == 'l' else 'Ł', raw)
    for token, letter in TEX.items():
        raw = raw.replace(token, letter)
    # The remaining braces protect single letters against case conversion.
    raw = re.sub(r'\{([^\W\d_])\}', r'\1', raw)
    parts = [part.strip() for part in raw.split(',')]
    if len(parts) == 1 and raw in ('Kanchun', 'Library Committee of the Association of Mizar Users'):
        return raw
    if len(parts) != 2 or any(not re.fullmatch(r"[^\W\d_](?:[^\W\d_]|[ '.-])*", p) for p in parts):
        raise ValueError('Review unrecognized byline ' + raw)
    return ' '.join(reversed(parts))


def build(index, raw):
    digest = hashlib.sha256(raw).hexdigest()
    if digest != index['sha256']['fm.bib']:
        raise ValueError('Bibliography digest differs from the Mizar index')
    for key in ('source', 'revision', 'bibliography'):
        if index[key] != MIZAR[key.upper()]:
            raise ValueError('Mizar source mismatch for ' + key)
    labels = dict(index['rows'])
    text = raw.decode()
    expected = {k: v for k, v in labels.items() if v is not None}
    if len(labels) != len(index['rows']) or not expected or MIZAR['titles'](text, labels) != expected:
        raise ValueError('Mizar title coverage mismatch')

    rows = []
    for entry in re.split(r'^\s*@', text, flags=re.M):
        key = re.match(r'(?:ARTICLE|MISC)\{([A-Z0-9_]+)\.ABS,', entry)
        if not key or key[1].lower() not in expected:
            continue
        slug = key[1].lower()
        fields = re.findall(r'^\s*AUTHOR\s*=\s*\{(.*?)\},\s*$', entry, flags=re.M | re.S)
        if len(fields) != 1:
            raise ValueError('Review author field for ' + slug)
        names = [display(part) for part in ' '.join(fields[0].split()).split(' and ')]
        if len(set(names)) != len(names):
            raise ValueError('Duplicate byline for ' + slug)
        rows.append([slug, names])
    if sorted(row[0] for row in rows) != sorted(expected):
        raise ValueError('Mizar byline coverage mismatch')
    return dict(source=index['source'], revision=index['revision'], bibliography=index['bibliography'],
                sha256=digest, rows=sorted(rows))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('bibliography', type=Path, help='local copy of fm.bib')
    parser.add_argument('--index', type=Path, default=INDEX)
    args = parser.parse_args()
    result = build(json.loads(args.index.read_bytes()), args.bibliography.read_bytes())
    print(json.dumps(result, ensure_ascii=False, separators=(',', ':')))
