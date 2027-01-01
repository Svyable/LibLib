import subprocess,resource,time,json,sys
start=time.perf_counter()
p=subprocess.run(['con-ron','--verified','--jobs=1',sys.argv[1]+'.ndjson'],capture_output=True,text=True)
print(json.dumps(dict(input=sys.argv[1],status=p.returncode,seconds=time.perf_counter()-start,rss_kib=resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss,verdict=(p.stdout+p.stderr)[-450:])))
sys.exit(p.returncode)
