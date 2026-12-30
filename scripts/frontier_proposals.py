# SPDX-License-Identifier: 0BSD
"""A bounded view of open PRs with observed Lean paths. No code execution."""
import json
import os
import re
from urllib.request import Request, urlopen

SELECTION = """
  pullRequests(states:[OPEN], first:20, orderBy:{field:UPDATED_AT,direction:DESC}) {
    totalCount
    nodes {
      number title isDraft updatedAt headRefOid
      author {login}
      files(first:100) {totalCount nodes {path changeType}}
    }
  }
"""

def extract(repo, data):
    rows=[]
    capped=0
    for pr in data['nodes']:
        if not pr['files']:
            capped+=1
            continue
        files=pr['files']['nodes']
        truncated=pr['files']['totalCount']>len(files)
        capped+=int(truncated)
        paths=[[f['path'], f['changeType']] for f in files if f['path'].endswith('.lean')
               and f['path'].split('/')[-1]!='lakefile.lean'
               and not set(f['path'].split('/')) & {'..','.', '.lake', 'lake-packages','vendor'}]
        if not paths or not re.fullmatch('[0-9a-f]{40,64}',pr['headRefOid'] or ''):
            continue
        rows.append(dict(repo=repo,number=int(pr['number']),title=pr['title'],draft=pr['isDraft'],
                         updated=pr['updatedAt'],sha=pr['headRefOid'],paths=paths,partial=truncated,
                         author=(pr['author'] or {}).get('login')))
    return rows,dict(open=data['totalCount'],read=len(data['nodes']),partial=capped)

def lookup(batch):
    fields=[]
    for i,repo in enumerate(batch):
        owner,name=repo.split('/')
        fields.append('r%d:repository(owner:%s,name:%s){%s}'%(i,json.dumps(owner),json.dumps(name),SELECTION))
    query='query ScienceProposals {'+' '.join(fields)+'}'
    req=Request('https://api.github.com/graphql',data=json.dumps({'query':query}).encode(),
                headers={'Authorization':'Bearer '+os.environ['GH_TOKEN'],'Content-Type':'application/json'})
    with urlopen(req,timeout=40) as response:
        result=json.load(response)
    if not result.get('data'):
        raise ValueError('GraphQL data unavailable')
    return result['data']

def proposals(projects,get):
    checks,rows,missing={},[],[]
    repos=list(projects)
    for start in range(0,len(repos),5):
        batch=repos[start:start+5]
        try:
            data=lookup(batch)
        except (ValueError,KeyError,OSError):
            data={}
        for i,repo in enumerate(batch):
            try:
                obj=(data.get('r'+str(i)) or {}).get('pullRequests')
                if obj is None:
                    # Limit REST fallback to two recent PRs per repository.
                    url='https://api.github.com/repos/'+repo+'/pulls'
                    prs=json.loads(get(url+'?state=open&sort=updated&per_page=2',3000000,True))
                    obj={'nodes':[], 'totalCount':None}
                    for pr in prs:
                        paths=json.loads(get(url+f"/{pr['number']}/files?per_page=100",5000000,True))
                        obj['nodes'].append(dict(number=pr['number'],title=pr['title'],isDraft=pr['draft'],
                            updatedAt=pr['updated_at'],author=pr['user'],headRefOid=pr['head']['sha'],
                            files=dict(totalCount=len(paths)+int(len(paths)==100),
                              nodes=[dict(path=x['filename'],changeType=x['status'].upper()) for x in paths])))
                found,coverage=extract(repo,obj)
                rows.extend(found)
                checks[repo]=coverage
            except (TypeError,ValueError,KeyError,OSError):
                missing.append(repo)
    rows.sort(key=lambda p:p['updated'],reverse=True)
    print('Proposal scan',len(rows),'in',len(set(r['repo'] for r in rows)),'projects, checked',len(checks),'partial',sum(x['partial'] for x in checks.values()),'unavailable',missing)
    return rows,dict(coverage=checks,missing=missing,count=len(rows))
