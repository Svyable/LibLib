import subprocess,time,resource,json,sys
start=time.monotonic()
p=subprocess.run(sys.argv[1:],stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
r=resource.getrusage(resource.RUSAGE_CHILDREN)
print(json.dumps(dict(cmd=sys.argv[1:],exit=p.returncode,wall=time.monotonic()-start,cpu=r.ru_utime+r.ru_stime,rssKiB=r.ru_maxrss,out=p.stdout.decode()[-800:])),flush=True)
sys.exit(p.returncode)
