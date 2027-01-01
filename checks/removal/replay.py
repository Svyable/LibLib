# SPDX-License-Identifier: 0BSD
"""Compile pinned MEL slices, replay both endpoints and run Probe.lean."""
import argparse
import datetime
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile

HERE = Path(__file__).resolve().parent
DATA = HERE.parents[1] / 'docs' / 'reuse'
PROBE = HERE / 'Probe.lean'
PILOT = DATA / 'pilot.json'
MEL = 'matheconlib/matheconlib'
TOOLCHAIN = 'leanprover/lean4:v4.36.0'
LOCK = '13c6a21db21494e3a6474f1fce9f2b2c440cf8fbe8d8612746829e1a5d03a232'
NAMES = {
    2003: 'MathEconLib.Examples.Choice.SerialExpansion.',
    1920: 'MathEconLibExamples.ComparativeStatics.Topkis.',
    1929: 'MathEconLib.Probability.FinDist.',
    2025: 'MathEconLib.Examples.Choice.ProductionLotPacks.',
    1451: '',
}
ANON_IMPORTS = ['MathEconLib.Probability.FinDist.StationaryEnergy',
                'MathEconLib.Probability.FinDist.RewardVariance',
                'Mathlib.Tactic.FinCases', 'Mathlib.Tactic.Linarith', 'Mathlib.Tactic.NormNum']
ADAPTER = 'StationarySite131'
FLAGS = ['--trust=0', '-DautoImplicit=false', '-DrelaxedAutoImplicit=false',
         '-DmaxSynthPendingDepth=3']


def sha(data):
    return hashlib.sha256(data).hexdigest()


def need(ok, msg):
    if not ok:
        raise ValueError(msg)


def run(cwd, *args, env=None, capture=False, timeout=900):
    # Nonzero exits and timeouts never count as rejection of the donor.
    p = subprocess.run(args, cwd=cwd, env=env, timeout=timeout, check=True,
                       stdout=subprocess.PIPE if capture else None, text=True)
    return p.stdout.strip() if capture else None


def adapt(contents):
    # Lean discards anonymous examples. Preserve every byte from the colon
    # through the end of the proof and narrow the umbrella to used imports.
    lines = contents.splitlines(keepends=True)
    need(lines[130] == 'example :\n' and lines[7] == 'import MathEconLib\n', 'adapter drift')
    lines[130] = 'private theorem site131 :\n'
    lines[7] = ''.join('import ' + name + '\n' for name in ANON_IMPORTS)
    return ''.join(lines)


def module(src):
    return src['path'].removesuffix('.lean').replace('/', '.')


def caller(number, edge):
    return NAMES[number] + ('site131' if number == 1451 else edge['clientSite'].split()[-1])


def sources(work, group):
    client = group['client']
    need(client['repository'] == MEL, 'unknown repository')
    need(run(work, 'git', 'rev-parse', 'HEAD', capture=True) == client['head'], 'head drift')
    need((work/'lean-toolchain').read_text().strip() == TOOLCHAIN, 'wrong toolchain')
    need(sha((work/'lake-manifest.json').read_bytes()) == LOCK, 'lock drift')
    need(run(work, 'git', 'diff', 'HEAD', '--name-only', capture=True) == '', 'dirty checkout')

    def source(pin):
        need(pin['repository'] == MEL, 'source repository')
        spec = pin['revision'] + ':' + pin['path']
        need(run(work, 'git', 'rev-parse', spec, capture=True) == pin['blob'], 'blob drift')
        return run(work, 'git', 'show', spec, capture=True).splitlines()[pin['line']-1:]

    def block(lines):
        end = next((i for i, line in enumerate(lines[1:], 1)
                    if line and not line.startswith((' ', '--'))), len(lines))
        return '\n'.join(lines[:end]).rstrip()

    for e in group['edges']:
        name = e['declaration'].split('.')[-1]
        original = source(e['definition'])
        resolved = source(e['resolvedDefinition'])
        need(e['resolvedDefinition']['revision'] == e['use']['revision'] == client['head'], 'wrong head')
        need(name in source(e['use'])[0], 'no invocation')
        need(name in original[0] and block(original) == block(resolved), 'donor drift: ' + name)


def closure(work, roots):
    modules, external = [], set()
    def visit(name):
        if name in modules:
            return
        if not name.startswith('MathEconLib'):
            external.add(name)
            return
        path = work / (name.replace('.', '/') + '.lean')
        for dep in re.findall(r'^(?:public )?import (?:all )?([a-zA-Z0-9_.]+)', path.read_text(), re.M):
            visit(dep)
        modules.append(name)
    for root in roots:
        visit(root)
    return modules, external


def execute(work, group, prepared=False):
    client, edges = group['client'], group['edges']
    n = client['number']
    print(f'Client #{n} at {client["head"]}', flush=True)
    sources(work, group)
    use = edges[0]['use']
    need(all(e['use']['path'] == use['path'] for e in edges), 'split client modules')
    mod = module(use)
    roots = ANON_IMPORTS if n == 1451 else [mod]
    modules, external = closure(work, roots)
    out = work / '.lake/build/lib/lean'
    packages = work / '.lake/packages'
    if not prepared:
        run(work, 'lake', 'exe', 'cache', 'get', *sorted(external), timeout=1200,
            env=dict(os.environ, MATHLIB_NO_CACHE_ON_UPDATE='1'))
    manifest = json.loads((work/'lake-manifest.json').read_text())
    for dep in manifest['packages']:
        d = packages/dep['name']
        need(run(d, 'git', 'rev-parse', 'HEAD', capture=True) == dep['rev'], 'wrong package revision')
    paths = [out] + [p/'.lake/build/lib/lean' for p in sorted(packages.iterdir()) if p.is_dir()]
    env = dict(os.environ, LEAN_PATH=os.pathsep.join(map(str, paths)))

    def compile_one(name, force=False):
        src = name.replace('.', '/') + '.lean'
        obj = out / (name.replace('.', '/') + '.olean')
        if force or not prepared or not obj.exists():
            obj.parent.mkdir(parents=True, exist_ok=True)
            run(work, 'lean', *FLAGS, '-o', obj, src, env=env)
    for name in modules:
        compile_one(name)
    probe_source = (work / use['path']).read_text()
    if n == 1451:
        mod = ADAPTER
        probe_source = adapt(probe_source)
        (work / (mod + '.lean')).write_text(probe_source)
        compile_one(mod, force=True)
    targets = list(dict.fromkeys([mod] + [module(e['resolvedDefinition']) for e in edges]))
    # One process per target keeps the largest Mathlib imports from overlapping.
    for target in targets:
        replay = run(work, 'leanchecker', '--verbose', target, env=env, capture=True)
        print(replay, flush=True)
        need('replaying '+target in replay.splitlines(), 'incomplete kernel replay')
    pairs = [v for e in edges for v in [caller(n, e), e['declaration']]]
    lines = run(work, 'lean', '-DwarningAsError=true', '--run', PROBE, mod, *pairs,
                env=env, capture=True).splitlines()
    need(len(lines) == len(edges), 'missing output')
    for e, line in zip(edges, lines):
        row = json.loads(line)
        need(row['declaration'] == e['declaration'], 'wrong donor')
        row.update(client=n, head=client['head'], provider=e['provider']['number'],
                   revision=e['definition']['revision'], line=e['use']['line'], replay=True,
                   module=mod, donorModule=module(e['resolvedDefinition']),
                   sourceSHA256=sha(probe_source.encode()),
                   scope='named-example-narrow-imports' if n == 1451 else 'original-module')
        print(json.dumps(row), flush=True)
        yield row


def report(rows):
    return dict(schemaVersion=1, toolchain=TOOLCHAIN, manifestSHA256=LOCK,
                observedAt=datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
                runner='LibLib/checks/removal/replay.py', probeSHA256=sha(PROBE.read_bytes()),
                pilotSHA256=sha(PILOT.read_bytes()), rows=rows)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--client', type=int, choices=NAMES, help='reproduce one client')
    parser.add_argument('--out', type=Path, help='save a separate run instead of comparing')
    args = parser.parse_args()
    need('611c117bfaf7b7ae1cfcf246ce6fba31e8f509e9' in run(HERE, 'lean', '--version', capture=True),
         'wrong Lean build')
    groups = json.loads(PILOT.read_text())['groups']
    need({g['client']['number'] for g in groups} == set(NAMES), 'client inventory changed')
    groups = [g for n in NAMES for g in groups if g['client']['number'] == n
              and (not args.client or n == args.client)]
    rows = []
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        run(root, 'git', 'init', '--bare', '-q', 'source.git')
        repo = root/'source.git'
        revisions = {g['client']['head'] for g in groups} | {
            e['definition']['revision'] for g in groups for e in g['edges']}
        need(all(re.fullmatch('[0-9a-f]{40}', s) for s in revisions), 'malformed revision')
        run(repo, 'git', 'fetch', '--depth=1', 'https://github.com/'+MEL+'.git', *sorted(revisions))
        first = None
        for group in groups:
            work = root / str(group['client']['number'])
            run(repo, 'git', 'worktree', 'add', '--detach', work, group['client']['head'])
            # Reuse external package builds only. Each client has its own new output directory.
            if first is None:
                first = work
            else:
                (work/'.lake').mkdir(exist_ok=True)
                (work/'.lake/packages').symlink_to(first/'.lake/packages', target_is_directory=True)
            rows.extend(execute(work, group))
    observed = report(rows)
    if args.out:
        args.out.write_text(json.dumps(observed, indent=2) + '\n')
        return
    expected = json.loads((DATA/'removal.json').read_text())
    if args.client:
        expected['rows'] = [r for r in expected['rows'] if r['client'] == args.client]
    expected['observedAt'] = observed['observedAt']
    need(observed == expected, 'replay differs from recorded snapshot')
    print(f'Reproduced {len(rows)} removal tests')


if __name__ == '__main__':
    main()

