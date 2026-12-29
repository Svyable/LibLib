# SPDX-License-Identifier: 0BSD
"""Run in the reader build directory. Give one or more NDJSON files."""
import hashlib, json, pathlib, re, sys, time, subprocess, os
def run(cmd):
    start = time.monotonic()
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    out = p.stdout.read().decode()
    _, status, usage = os.wait4(p.pid, 0)
    p.returncode = os.waitstatus_to_exitcode(status)
    if p.returncode:
        raise SystemExit(f'{cmd}: {out}')
    return dict(seconds=round(time.monotonic()-start,4), rssKiB=usage.ru_maxrss, log=out.strip())
for arg in sys.argv[1:]:
    path = pathlib.Path(arg)
    with path.open('rb') as f:
        digest=hashlib.file_digest(f,'sha256').hexdigest()
    plan=run([sys.executable,str(pathlib.Path(__file__).with_name('plan.py')),arg])
    _, peak, flags = map(int,plan['log'].rsplit(' ',3)[1:])
    print(json.dumps(dict(export=arg,sha256=digest,bytes=path.stat().st_size,plan=plan)),flush=True)
    for mode in [False,True] * int(os.environ.get("LIVE_TRIALS","3")):
        r=run(['./reader',arg]+([arg+'.flags'] if mode else []))
        n,live,c=map(int,re.search(r'expressions=(\d+) peak=(\d+) constants=(\d+)',r['log']).groups())
        if live != (peak if mode else n) or 'kernel replay passed' not in r['log']:
            raise SystemExit(r)
        print(json.dumps(dict(export=arg,evict=mode,**r)),flush=True)
