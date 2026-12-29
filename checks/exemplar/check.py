# SPDX-License-Identifier: 0BSD
"""Validate submitted declaration pins and evidence coordinates offline."""
from hashlib import sha256
from pathlib import Path
import json
import re
import subprocess
import sys

here = Path(__file__).resolve().parent
root = Path(sys.argv[1]).resolve()
manifest = json.loads((here / 'manifest.json').read_text())
ledger = (here / 'ExemplarLedger.lean').read_text()
revision = subprocess.check_output(['git','-C',str(root),'rev-parse','HEAD'],text=True).strip()
assert revision == manifest['revision']
assert f'def revision := "{revision}"' in ledger
digest = lambda b: sha256(b).hexdigest()
dep = digest((root/'lean-toolchain').read_bytes() + (root/'lake-manifest.json').read_bytes())
assert dep == manifest['dependencyDigest'] and f'def dependencies := "{dep}"' in ledger
assert f'def verification := "{manifest["verification"]}"' in ledger
for path, expected in manifest['sources'].items():
    assert digest((root/path).read_bytes()) == expected, path
seen = set()
expected_names = {
    'MathEconLib.Examples.Decision.Exemplar.' + n
    for p in manifest['sources'] if p.startswith('MathEconLibExamples/Decision/')
    for n in re.findall(r'^theorem (\w+)', (root / p).read_text(), re.M)
}
entries = re.findall(r'artifact "(\w+)" "(\w+)"\s+"([0-9a-f]{64})"',
                     ledger.split('def entries')[1].split('def bundle')[0])
for pin in manifest['declarations']:
    mod, name = pin['module'].split('.')[-1], pin['name'].split('.')[-1]
    assert pin['name'] == 'MathEconLib.Examples.Decision.Exemplar.' + name
    assert pin['module'] == 'MathEconLibExamples.Decision.' + mod
    text = (root / (pin['module'].replace('.', '/') + '.lean')).read_text()
    suffix = ''.join(text.splitlines(True)[pin['start']-1:])
    assert suffix.startswith('theorem '+name+' ')
    signature, sep, _ = suffix.partition(' := by\n')
    assert sep and digest(signature.encode()) == pin['signatureSha256']
    assert (mod, name, pin['signatureSha256']) in entries
    assert pin['name'] not in seen
    seen.add(pin['name'])
assert seen == expected_names and len(entries) == len(seen) == manifest['namedAudits'] == 25
print(f"{len(seen)} exact declaration signatures at {revision}, including dependency pin")

assert manifest['job'].startswith(manifest['verification'] + '/job/')
assert set(manifest['axioms']) == seen
for axioms in manifest['axioms'].values():
    assert set(axioms) <= {'propext', 'Classical.choice', 'Quot.sound'}
modules = list(dict.fromkeys(pin['module'] for pin in manifest['declarations']))
assert manifest['replays'] == ['replaying ' + mod for mod in modules] + [
    'replaying MathEconLibExamples.Decision.ExemplarPrivate with --fresh']
