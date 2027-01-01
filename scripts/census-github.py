# SPDX-License-Identifier: 0BSD
"""Regenerate GitHub discovery metadata from bounded searches or cached responses."""
import calendar
import hashlib
import json
import re
import subprocess
import sys
import time
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.parse import urlencode

PERIODS = [('<2025-01-01', 7), ('2025-01-01..2025-12-31', 7)] + [
    (f'2026-{m:02}-01..2026-{m:02}-{calendar.monthrange(2026,m)[1]:02}', 3) for m in range(1,13)
]

def search(cache, query, page):
    url = 'https://api.github.com/search/repositories?' + urlencode(
        dict(q=query, sort='stars', order='desc', per_page=100, page=page))
    headers = cache / 'header'
    data = subprocess.check_output(['curl','-fsS','--max-time','45','-D',str(headers),url])
    h = dict(s.split(': ',1) for s in headers.read_text().splitlines() if ': ' in s)
    r = json.loads(data)
    if r.get('incomplete_results') is not False:
        raise ValueError('Incomplete results for '+url)
    fields = ['id','full_name','language','private','archived','disabled','fork','visibility']
    rows = [{k:x[k] for k in fields} | {'owner': {k:x['owner'][k] for k in ('id','type','login')}}
            for x in r['items']]
    time.sleep(max(6.5, int(h['x-ratelimit-reset'])-time.time()+2 if int(h['x-ratelimit-remaining'])<=1 else 0))
    return dict(q=query,page=page,at=h['date'],total=r['total_count'],
                sha256=hashlib.sha256(data).hexdigest(),items=rows)

def project(cache):
    pages, repos, names = [], {}, {}
    for page in range(1,8):
        for span,count in PERIODS:
            if page>count:
                continue
            q='language:Lean fork:false archived:false created:'+span
            path=cache/(span.strip('<')+'-'+str(page)+'.json')
            if not path.exists():
                path.write_text(json.dumps(search(cache,q,page)))
            data=json.loads(path.read_text())
            assert data['q']==q and data['page']==page
            pages.append([span,page,parsedate_to_datetime(data['at']).isoformat(),data['total'],data['sha256']])
            for r in data['items']:
                owner=r['owner']
                if (r['language']!='Lean' or r['fork'] or r['private'] or r['archived'] or r['disabled']
                        or r['visibility']!='public' or owner['type'] not in ('User','Organization')):
                    continue
                name=r['full_name']
                assert re.fullmatch(r'[A-Za-z0-9-]+/[A-Za-z0-9_.-]+',name)
                assert name.split('/')[0]==owner['login'] and name.split('/')[1] not in ('.','..')
                assert r['id']>0 and owner['id']>0
                if r['id'] in repos:
                    assert repos[r['id']][1:3]==[name,owner['id']]
                    continue
                assert name.lower() not in names
                names[name.lower()]=r['id']
                repos[r['id']]=[r['id'],name,owner['id'],owner['type']=='Organization',len(pages)-1]
    return {'pages':pages,'rows':list(repos.values())}

if __name__=='__main__':
    cache=Path(sys.argv[1])
    cache.mkdir(parents=True,exist_ok=True)
    print(json.dumps(project(cache),separators=(',',':')))
