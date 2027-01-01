# SPDX-License-Identifier: 0BSD
"""Pair Mizar release listings and add exact bibliography matches without reading proofs."""
import argparse
import configparser
import hashlib
import json
from pathlib import Path
import re

REVISION = '8.1.15_5.106.1517'
SOURCE = 'https://mizar.uwb.edu.pl/version/' + REVISION + '/'
BIBLIOGRAPHY = 'https://mizar.uwb.edu.pl/fm/fm.bib'


def listing(text, directory, extension):
    if f'<title>Index of /version/{REVISION}/{directory}</title>' not in text:
        raise ValueError('Incorrect release or listing for ' + directory)
    names = set()
    for path in re.findall(r'<a href="([^"]+)">', text):
        if not path.endswith(extension):
            continue
        name = path.removesuffix(extension)
        if not re.fullmatch('[a-z0-9_]+', name) or name in names:
            raise ValueError('Unsafe or duplicate filename ' + path)
        names.add(name)
    if not names:
        raise ValueError('Empty listing for ' + directory)
    return names


# Plain-text equivalents for typography and math in this bibliography only.
SYMBOLS = {
    r'\"{o}': 'ö', r'\"o': 'ö', r"\'o": 'ó', r'\`a': 'à', r'\ae': 'æ',
    r'\SCMFSA': 'SCM_FSA', r'\SCM': 'SCM', r'\Tzero': 'T₀', r'\Tone': 'T₁',
    r'\bmCz': 'C₀', r'\bmC': 'C', r'\Omega': 'Ω', r'\sigma': 'σ', r'\pi': 'π',
    r'\fxp': 'F[X]/⟨p⟩', r'\fx': 'F[X]', r'\f': 'F', r'\geq': '≥', r'\ast': '∗',
    r'\calE': 'ℰ', r'\calR': 'ℛ', r'\rmT': 'T', r'\mathbb{RP}': 'ℝℙ',
    r'\mathop': '', r'\hbox': '', r'\!': '', r'\bf ': '', r'\tt ': '',
    r'\_': '_', r'\&': '&', r'\\': ' ', r'\ ': ' ', '~': ' ', '--': '–',
    '``': '“', "''": '”', '^2': '²', '^3': '³', '^1': '¹', '_0': '₀', '_4': '₄',
    '^k': 'ᵏ', '^p': 'ᵖ', '^n': 'ⁿ', '^i': 'ⁱ', '^j': 'ʲ', '^{i+j}': 'ⁱ⁺ʲ', '^{N}': 'ᴺ',
}
LETTERS = {'R': 'ℝ', 'C': 'ℂ', 'Z': 'ℤ', 'F': '𝔽'}


def plain_title(raw):
    title = re.sub(r'\\mathbb(?:\{([RCZF])\}| ([RCZF]))',
                   lambda m: LETTERS[m[1] or m[2]], raw)
    for pattern, value in SYMBOLS.items():
        title = title.replace(pattern, value)
    if '\\' in title or title.count('{') != title.count('}') or title.count('$') % 2:
        raise ValueError('Review unfamiliar title markup ' + raw)
    return ' '.join(title.translate(str.maketrans('', '', '{}$')).split())


def titles(bibliography, names):
    result = {}
    # Restrict the parser to the observed entry and field layouts of fm.bib.
    for entry in re.split(r'^\s*@', bibliography, flags=re.M):
        key = re.match(r'(?:ARTICLE|MISC)\{([A-Z0-9_]+)\.ABS,', entry)
        if not key or key[1].lower() not in names:
            continue
        name = key[1].lower()
        links = re.findall(r'^\s*MML\s*=\s*\{([^{}]+)\}', entry, flags=re.M | re.I)
        if name in result or any(link.rsplit('/', 1)[-1] != name + '.miz' for link in links):
            raise ValueError('Ambiguous bibliography match for ' + name)
        fields = re.findall(r'^\s*TITLE\s*=\s*\{(.*?)\},\s*$', entry, flags=re.M | re.S)
        if len(fields) != 1:
            raise ValueError('Review title for ' + name)
        result[name] = plain_title(fields[0]) or None
    return result


def build(root):
    data = {file: (root / file).read_bytes() for file in ('mml_', 'html_', 'mml.ini', 'fm.bib')}
    config = configparser.ConfigParser()
    config.read_string(data['mml.ini'].decode())
    version = '.'.join(config['Mizar verifier']['Mizar' + k + 'Nbr']
                       for k in ('Release', 'Version', 'Variant'))
    articles = config['MML'].getint('NumberOfArticles')
    if f"{version}_{config['MML']['MMLVersion']}.{articles}" != REVISION:
        raise ValueError('Mizar version mismatch')
    names = listing(data['mml_'].decode(), 'mml', '.miz')
    if names != listing(data['html_'].decode(), 'html', '.html'):
        raise ValueError('Unpaired Mizar files')
    labels = titles(data['fm.bib'].decode(), names)
    digests = {file: hashlib.sha256(raw).hexdigest() for file, raw in data.items()}
    return dict(source=SOURCE, revision=REVISION, bibliography=BIBLIOGRAPHY,
                numberOfArticles=articles, sha256=digests, rows=[[k, labels.get(k)] for k in sorted(names)])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path, help='directory containing mml_, html_, mml.ini and fm.bib')
    print(json.dumps(build(parser.parse_args().directory), ensure_ascii=False, separators=(',', ':')))
