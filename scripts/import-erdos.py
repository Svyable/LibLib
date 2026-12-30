#!/usr/bin/env python3
# SPDX-License-Identifier: 0BSD
"""Regenerate the read-only Erdős source index. Requires Python 3.10+, PyYAML 6, Git.

    git clone --no-checkout https://github.com/plasma-ai/erdos.git ../erdos
    python3 scripts/import-erdos.py ../erdos --check
    python3 scripts/import-erdos.py ../erdos --revision <reviewed-full-commit>

Reads only named Git objects, including in a partial working tree. No upstream
code is executed. With no --revision the existing JSON pin is used. To update,
review the source and diff together, including the separately curated claims.
Problem numbers and theory IDs are stable. Digest offsets are snapshot-local.
"""
import argparse
from collections import defaultdict
import json
from pathlib import Path
import re
import subprocess

import yaml

OUTPUT = Path(__file__).resolve().parents[1] / "docs/claims/erdos.json"
PROBLEM = re.compile(r"wiki/problems/([a-z0-9_]+)/E([0-9]{4})/_index\.md")
THEORY = re.compile(r"wiki/theory/(?:\w+/)+(L[0-9]+)_\w+/_index\.md")
RESEARCH = re.compile(r"wiki/research/[\w/]+\.md")
NEGATIVE = re.compile(
    r"\b(?:dead|walled|abandoned|blocked|fail(?:ed|ure|s|ures)?|obstructions?|"
    r"barriers?|impossibility|obstructed|disproved|disproof|counterexamples?|"
    r"refut(?:ed|ation)|invalid|unsuccessful|negative results?)\b", re.I
)
STOP = set("""
    asks whether what when whose where there this that some such these those than
    with from into every each all can any for and are the has have had does
    not its must also which how many large sufficiently infinitely given holds
    answer answers known open question problem fixed proved proof
""".split())


def require(condition, message):
    if not condition:
        raise ValueError(message)


def keywords(card):
    # Search terms from the authors' metadata. Omit TeX, quoted text and the
    # actual problem statements, held files, transcriptions and evidence assets.
    desc = re.sub(r'\$[^$]*\$|"[^"]*"|“[^”]*”', ' ', card['desc'])
    words = re.findall(r"[^\W\d_]{3,}", desc.lower())
    terms = [tag.lower() for tag in card.get('tags', [])]
    terms.extend(w for w in words if w not in STOP)
    return ' '.join(list(dict.fromkeys(terms))[:12])


def digests(text, paths):
    # Resolve each linked result or verification page to its source digest.
    # A link is a catalog reference only. It never creates a dependency.
    linked = set()
    for target in re.findall(r'\[\[\.\./library/([^|\]#]+)', text):
        require(re.fullmatch(r'\w+/\w+/[\w/]+', target), target)
        digest = '/'.join(target.split('/')[:2]) + '/_index'
        for page in (target, digest):
            require('library/' + page + '.md' in paths, page)
        linked.add(digest)
    return sorted(linked)


def problem_links(card, text):
    # Navigation only, via problem metadata, an explicitly numbered research
    # directory, or cross-references between pages. Never inferred by topic.
    numbers = set(card.get("problems", []))
    require(all(type(n) is int for n in numbers), numbers)
    if match := re.match(r"research/erdos_([0-9]+)(?:/|$)", card['name']):
        numbers.add(int(match[1]))
    numbers.update(int(n) for n in re.findall(r'\bproblems/\w+/E([0-9]{4})\b', text))
    return sorted(numbers)


def pages(repo, revision):
    require(re.fullmatch('[0-9a-f]{40}', revision), 'Expected a full commit ID')
    git = ['git', '--no-replace-objects', '-C', str(repo)]
    actual = subprocess.check_output(git + ['rev-parse', '--verify', revision + '^{commit}'])
    require(actual.decode().strip() == revision, 'Expected a commit, not a tag')
    tree = subprocess.check_output(git + ['ls-tree', '-rz', revision, 'wiki', 'library'])
    paths = {}
    for record in tree.split(b'\0')[:-1]:
        info, name = record.split(b'\t', 1)
        mode, _, oid = info.split()
        if mode in (b'100644', b'100755') and name.endswith(b'.md'):
            paths[name.decode()] = oid
    with subprocess.Popen(git + ['cat-file', '--batch'], stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE) as proc:
        for path, oid in paths.items():
            if '/evidence/' in path or not any(rx.fullmatch(path) for rx in (PROBLEM, THEORY, RESEARCH)):
                continue
            proc.stdin.write(oid + b'\n')
            proc.stdin.flush()
            found, kind, size = proc.stdout.readline().split()
            require(found == oid and kind == b'blob' and int(size) <= 8_000_000, path)
            text = proc.stdout.read(int(size)).decode()
            require(proc.stdout.read(1) == b'\n' and text.startswith('---\n'), path)
            _, front, _ = text.split('---\n', 2)
            card = yaml.load(front, Loader=getattr(yaml, 'CSafeLoader', yaml.SafeLoader))
            require(isinstance(card, dict) and isinstance(card.get('desc'), str), path)
            yield path, card, text, paths
        proc.stdin.close()
        require(proc.wait() == 0, 'Git could not finish reading the corpus')


def build(repo, revision):
    problems, theory, research = {}, {}, []
    backlinks = defaultdict(set)
    for path, card, text, paths in pages(repo, revision):
        if match := PROBLEM.fullmatch(path):
            topic, number = match.groups()
            number = int(number)
            require(number > 0 and number not in problems, path)
            require(card['status'] in {'open', 'claimed', 'solved'}, path)
            require(card['claim'] in {'none', 'answered', 'disproved', 'proved', 'independent'}, path)
            label = card.get('erdosproblems_label')
            require(label is None or isinstance(label, str), path)
            problems[number] = dict(number=number, topic=topic, status=card['status'],
                                    claim=card['claim'], label=label, keywords=keywords(card),
                                    library=digests(text, paths))
            for target in re.findall(r'\[\[((?:research|theory)/[\w/]+)[|#\]]', text):
                backlinks['wiki/' + target + '.md'].add(number)
            continue
        if path == 'wiki/research/_index.md':
            continue
        title = card.get('title') or card['name'].rsplit('/', 1)[-1].replace('_', ' ')
        require(isinstance(title, str) and title.strip(), path)
        common = dict(path=path, title=' '.join(title.split()), problems=problem_links(card, text))
        if match := THEORY.fullmatch(path):
            ident, dependencies = match[1], card['depends_on']
            require(ident == card['id'] and ident not in theory, path)
            require(card['status'] in {'open', 'proved', 'refuted'}, path)
            require(card.get('standing') in {None, 'stale'}, path)
            require(isinstance(dependencies, list) and len(dependencies) == len(set(dependencies)), path)
            lean = card.get('lean')
            require(lean is None or lean in (f'Erdos.{ident}.claim', f'Erdos.{ident}.refutation'), path)
            folder = path.removesuffix('_index.md')
            proof, refutation = folder + '_proof.md', folder + '_refutation.md'
            theory[ident] = dict(id=ident, **common, status=card['status'],
                                 stale=card.get('standing') == 'stale', lean=lean,
                                 dependsOn=dependencies, proof=proof if proof in paths else None,
                                 refutation=refutation if refutation in paths else None)
        else:
            # Blocked is upstream metadata. A keyword match is only a search lead.
            blocked = card.get('research_state') == 'blocked'
            matches = NEGATIVE.findall(title + ' ' + card['desc'])
            if blocked or matches:
                words = keywords(card).split()
                words.extend(' '.join(matches).lower().split())
                research.append(dict(**common, status='blocked' if blocked else 'mention',
                                     keywords=' '.join(dict.fromkeys(words))))
    require(problems and theory, 'Missing problem or theory index')
    for row in [*theory.values(), *research]:
        row['problems'] = sorted(set(row['problems']) | backlinks[row['path']])
        require(set(row['problems']) <= problems.keys(), row['path'])
    for ident, row in theory.items():
        require(set(row['dependsOn']) <= theory.keys() - {ident}, ident)
    library = sorted({p for row in problems.values() for p in row['library']})
    offsets = {p: i for i, p in enumerate(library)}
    for row in problems.values():
        row['library'] = [offsets[p] for p in row['library']]
    return dict(version=1, revision=revision, source='https://github.com/plasma-ai/erdos',
                attribution='Plasma AI, “Erdős problems: an open record” (CC BY 4.0). '
                            'LibLib selected and indexed metadata, extracted keywords and grouped links. '
                            'Problem numbering follows Thomas Bloom. Third-party works retain their own terms.',
                license='https://creativecommons.org/licenses/by/4.0/', library=library,
                problems=[problems[n] for n in sorted(problems)],
                theory=sorted(theory.values(), key=lambda row: int(row['id'][1:])),
                research=sorted(research, key=lambda row: row['path']))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('repo', type=Path)
    parser.add_argument('--revision')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    revision = args.revision or json.loads(OUTPUT.read_text(encoding='utf-8'))['revision']
    index = build(args.repo, revision)
    # One item per line for reviewable diffs. Dict insertion order is deliberate.
    def compact(value):
        return json.dumps(value, ensure_ascii=False, separators=(',', ':'))
    rows = []
    for key, value in index.items():
        encoded = '[\n' + ',\n'.join(map(compact, value)) + '\n]' if isinstance(value, list) else compact(value)
        rows.append(compact(key) + ':' + encoded)
    data = ('{\n' + ',\n'.join(rows) + '\n}\n').encode()
    if args.check:
        require(OUTPUT.read_bytes() == data, 'Snapshot differs from the pinned corpus')
    else:
        OUTPUT.write_bytes(data)
    print(revision, *(f'{len(v)} {k}' for k, v in index.items() if isinstance(v, list)))


if __name__ == '__main__':
    main()
