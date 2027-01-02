// SPDX-License-Identifier: 0BSD
// Optional snapshots never alter directory rankings or ledger allocations.
const github='https://github.com/'
const mel='matheconlib/matheconlib'
const short=repo=>repo===mel?'MathEconLib':repo==='google-deepmind/formal-conjectures'?'Formal Conjectures':repo
const lower=x=>String(x).toLowerCase()
const unique=xs=>new Set(xs).size
const count=(xs,state)=>xs.filter(x=>x.state===state).length
const pathURL=(repo,sha,path,line)=>github+repo+'/blob/'+sha+'/'+path.split('/').map(encodeURIComponent).join('/')+(line?'#L'+line:'')
export const files=['upstream','reviews','web-index','source-scan','submissions','integrations']
export async function getResearch(a,load){
  if(a.id!==129682319||lower(a.login)!=='svyable')return null
  const data={}
  await Promise.all(files.map(async name=>{
    try{
      const r=await load(name+'.json')
      const id=({'web-index':r.githubId,reviews:r.reviewer?.id,submissions:r.actor?.id})[name]??r.owner
      if(id===a.id)data[name]=r
    }catch{} // Missing evidence does not imply zero activity.
  }))
  return data
}

export function research(a,data,{node,box,para,line,link,kpi,control,paginate,fmt,date}){
  const {upstream:u,reviews:r,'web-index':w,'source-scan':s,submissions:q,integrations:i}=data
  const docs=github+'Svyable/LibLib/blob/main/docs/profiles/'
  const tiles=box('work-strip'),views={}
  const jump=label=>'?id='+a.id+'&tab='+lower(label)+'#content'
  const stats=(...items)=>box('kpis',...items.map(([n,label])=>kpi(n,label)))
  const info=(label,url)=>link(label+' ↗',url)
  const row=(heading,body,...links)=>box('entry',heading,body,box('entry-links',...links))
  function tile(tab,n,label,caption,make){
    const t=link('',jump(tab),'work-tile')
    t.append(node('span',label),node('b',n===null?'—':fmt(n)),node('small',caption))
    tiles.append(t)
    views[tab]=make
  }
  function panel(name,stamp,note,source){
    const p=box('panel research')
    p.append(line(node('span','Evidence / '+date(stamp)+' UTC','eyebrow'),box('entry-links',
      link('Method',docs+source+'.md'),link('JSON',source+'.json'))),node('h2',name),para(note))
    return p
  }
  function explorer(p,rows,hint,filters,render,searchText){
    const host=box(''),input=node('input')
    input.type='search'
    input.placeholder=hint
    input.setAttribute('aria-label',hint)
    let test=()=>true
    const choices=control(['All',...Object.keys(filters)],'All',v=>{test=filters[v]||(()=>true);update()})
    function update(){
      const needle=lower(input.value.trim())
      const matches=rows.filter(x=>test(x)&&(!needle||lower(searchText(x)).includes(needle)))
      paginate(host,matches,items=>box('entries',...items.map(render)),8)
    }
    input.oninput=update
    p.append(box('searchbar',input,choices),host)
    update()
  }
  const pr=(repo,num)=>info(short(repo)+' #'+num,github+repo+'/pull/'+num)
  const headers=u?.pulls.flatMap(p=>p.headers.map(([file,line,kind,name,status])=>({p,file,line,kind,name,status})))
  if(u)tile('Upstream',u.pulls.length,'Upstream merges',fmt(headers.length)+' Lean headers',()=>{
    const p=panel('Changes in upstream Lean files',u.at,
      'Each merged file is compared with the first parent. A header is new to its path. It may have moved or have several authors. No compilation or proof validity is inferred.','upstream')
    p.append(stats([headers.length,'Theorem or lemma headers'],[headers.filter(h=>h.status==='body').length,'Body detected'],
      [headers.filter(h=>h.status==='gap').length,'Placeholder detected'],[u.pulls.filter(x=>!x.headers.length).length,'PRs without new headers']))
    p.append(node('h3','Later references in MathEconLib'),para('Other PR authors used these names in new Lean files. Each example has a unique matching theorem or lemma in the sampled source and an import path. This is a source check.'))
    const refs=box('references')
    for(const ref of u.references){
      const origin=u.pulls.find(x=>x.repo===mel&&x.number===ref.provider)
      refs.append(row(node('b',ref.name.split('.').at(-1)),para('PR #'+ref.provider+' → #'+ref.client+' by @'+ref.login),
        info('Original',pathURL(mel,origin.merge,ref.origin,ref.line)),info('Later use',pathURL(mel,ref.merge,ref.path,ref.use)),
        ...ref.via.map(path=>info('Import',pathURL(mel,ref.merge,path)))))
    }
    p.append(refs,node('h3','Search merged files'),para('Body detection looks for a declaration body without a visible sorry or admit. Open the exact line to inspect each result.'))
    const empty=u.pulls.filter(x=>!x.headers.length).map(p=>({p,file:p.files[0],name:'No new theorem or lemma header',status:'none'}))
    explorer(p,[...headers,...empty],'Declaration, path or PR number',{
      MathEconLib:x=>x.p.repo===mel,'Formal Conjectures':x=>x.p.repo!==mel,
      'Body detected':x=>x.status==='body',Placeholders:x=>x.status==='gap','Other PRs':x=>x.status==='none'
    },x=>row(node('b',x.name),para((x.kind?x.kind+' · ':'')+({body:'Body detected',gap:'Placeholder',statement:'Statement',none:'Other change'})[x.status]+' · '+date(x.p.at)),
      pr(x.p.repo,x.p.number),...(x.file?[info(x.file.split('/').at(-1)+(x.line?' L'+x.line:''),pathURL(x.p.repo,x.p.merge,x.file,x.line))]:[]),
      info('Changes',github+x.p.repo+'/commit/'+x.p.merge)),
    x=>[x.name,x.p.repo,x.p.number,...x.p.files].join(' '))
    return p
  })
  if(r){
    const events=r.pulls.flatMap(p=>p.events.map(e=>({...e,p}))).sort((x,y)=>y.at.localeCompare(x.at))
    tile('Reviews',events.length,'Reviews',fmt(r.pulls.length)+' PRs by others',()=>{
      const p=panel('Reviews submitted by Svyable',r.observedAt,
        'Submitted reviews on public PRs by other accounts outside this namespace. Several submissions may concern one PR. An approval applies to the reviewed revision and can be superseded.','reviews')
      p.append(stats([unique(r.pulls.map(x=>x.author.id)),'Author accounts'],[count(events,'COMMENTED'),'Comment reviews'],[count(events,'APPROVED'),'Approvals'],
        [r.omitted.length,'Search results excluded']))
      explorer(p,events,'PR number, author or project',{Comments:e=>e.state==='COMMENTED',Approvals:e=>e.state==='APPROVED',
        'Repeat reviews':e=>e.p.events.length>1},e=>row(info(short(e.p.repo)+' #'+e.p.number+' · '+e.state.toLowerCase(),e.source),
          para('PR by @'+e.p.author.login+' · '+e.at.slice(0,16).replace('T',' ')+' UTC'),
          link('Author profile','?id='+e.p.author.id+'&tab=credits#content'),pr(e.p.repo,e.p.number),info('Reviewed revision '+e.commit.slice(0,8),github+e.p.repo+'/commit/'+e.commit)),
        e=>[e.p.repo,e.p.number,e.p.author.login,e.commit,e.id].join(' '))
      return p
    })
  }
  if(w){
    const sources=new Map(w.sources.map(src=>[src.id,src]))
    const refs=w.records.filter(x=>x.kind==='reference')
    const regs=w.records.filter(x=>x.kind==='registration')
    const hex=refs.find(x=>x.source==='hexagon')
    tile('References',refs.length,'References','Plus '+fmt(regs.length)+' registrations',()=>{
      const p=panel('Where the work is referenced',w.observedOn,
        'These records link directly to repositories in the Svyable namespace. Several sources can discuss the same result. A mention or registration does not establish acceptance, personal authorship or independent verification.','web-index')
      p.append(stats([refs.length,'Reference documents'],[regs.length,'Palomar registrations'],
        [unique(w.records.map(x=>lower(x.repo))),'Cited repositories']))
      if(hex)p.append(box('feature',node('b','Erdős #327 · Prime truncation'),para('Giedrius Keraitis cites the density limit and bound in the Svyable/500 project. Section 1.2 discusses the result and reference 14 identifies the commit.'),
        box('entry-links',info('Discussion on page 3',hex.url.split('#')[0]+'#page=3'),info('Reference 14',hex.url),
          info('Cited files',github+hex.repo+'/tree/'+hex.pin+'/novel/erdos-327-height'))))
      explorer(p,[...refs,...regs],'Problem, source or repository',{'Documents':x=>x.kind==='reference',Palomar:x=>x.kind==='registration'},
        x=>row(info(x.title,x.url),para(sources.get(x.source).label+' · '+x.kind+(x.date?' · '+x.date:'')),
          info(x.repo,x.witness),info('Source collection',sources.get(x.source).url)),
        x=>[x.title,x.repo,x.url,x.witness,sources.get(x.source).label].join(' '))
      return p
    })
  }
  if(s)tile('Source',s.projects.length,'Lean projects',fmt(s.byteContents)+' distinct files',()=>{
    const p=panel('Lean source in public repositories',s.at,
      'Pinned public, non-fork projects in this namespace. Counts describe source text, including shared or generated work and possible placeholders. They cannot establish authorship or a proof count.','source-scan')
    const b=s.byteDistinct
    p.append(stats([s.paths,'Lean paths'],[s.byteContents,'Distinct file contents'],[b.theorem+b.lemma,'Theorem and lemma headers'],[b.def+b.abbrev,'Definitions and abbreviations']))
    const overlap=node('details')
    overlap.append(node('summary',fmt(s.sharedContents)+' file contents shared across repositories'),
      para('The scan compares file bytes across Git formats. Changes in whitespace produce another digest. Global counts use each distinct file once. Project rows deduplicate within each project.'))
    const host=box('stack')
    paginate(host,s.contentOverlaps,xs=>box('entries',...xs.map(x=>row(node('b','SHA-256 · '+x.sha256.slice(0,16)),para('Identical file bytes'),...x.locations.map(l=>info(l.repo+' / '+l.path,l.url))))),4)
    overlap.append(host)
    p.append(overlap)
    explorer(p,s.projects,'Project or example declaration',{'Shared files':x=>s.contentOverlaps.some(e=>e.locations.some(l=>l.repo===x.repo))},
      x=>row(info(x.repo,github+x.repo+'/tree/'+x.sha),para(fmt(x.paths)+' paths · '+fmt(x.distinct.theorem+x.distinct.lemma)+' theorem or lemma headers · '+fmt(x.distinct.def+x.distinct.abbrev)+' definitions or abbreviations'),
        ...x.examples.map(e=>info(e.name,e.url)),link('Find files','../finder/?repo='+encodeURIComponent(x.repo))),
      x=>[x.repo,...x.examples.map(e=>e.name)].join(' '))
    return p
  })
  if(q&&(q.prs.length||q.issues.length)){
    const merged=new Set(a.merges.filter(m=>!m[3]).map(m=>lower(m[1])+'#'+m[2]))
    const seen=x=>merged.has(lower(x.repo)+'#'+x.number)
    const prRows=q.prs.map(x=>({...x,pr:true}))
    const other=prRows.filter(x=>x.state==='merged'&&!seen(x))
    const missing=kind=>!q.complete&&!q[kind].length&&q.reported[kind]!==0
    const caption=missing('issues')?'Issues unavailable':fmt(q.issues.length)+' issues filed'
    tile('Submissions',missing('prs')?null:q.prs.length,'External PRs',caption+(q.stale?' · cached':q.complete?'':' · partial'),()=>{
      const p=panel('Public submissions outside this namespace',q.observedAt,
        'A daily GitHub search covers public projects in all languages. Search can lag the PR records. Drafts, open work, closed issues and untracked merges earn no extra PR points.','submissions')
      if(!q.complete||q.stale)p.append(node('p',(q.stale?'Previous snapshot':'Partial search')+' · '+q.errors.join(' · '),'status'))
      if(!missing('prs'))p.append(stats([count(prRows,'merged'),'Merged in search'],[count(prRows,'open'),'Open, excluding drafts'],[count(prRows,'draft'),'Open drafts'],[other.length,'Merged outside profile records']))
      const labels={open:'Open',closed:'Closed',draft:'Open draft',merged:'Merged','closed-unknown':'Closed, merge unknown'}
      const types={PRs:x=>x.pr,Issues:x=>!x.pr,Drafts:x=>x.state==='draft',Open:x=>x.state==='open',
        Merged:x=>x.state==='merged',Closed:x=>x.state.startsWith('closed'),'Missing from merges':x=>x.pr&&x.state==='merged'&&!seen(x)}
      explorer(p,[...prRows,...q.issues].sort((a,b)=>b.createdAt.localeCompare(a.createdAt)),'Repository, number or status',types,
        x=>row(info(x.repo+' #'+x.number,x.url),para((x.pr?'PR':'Issue')+' · '+labels[x.state]+' · Opened '+date(x.createdAt)+(x.mergedAt?' · Merged '+date(x.mergedAt):'')),
          ...(x.pr&&seen(x)?[link('Primary merge records',jump('Activity').replace('#content','&repo='+encodeURIComponent(x.repo)+'#receipts'))]:[])),
        x=>[x.repo,x.number,x.state].join(' '))
      return p
    })
  }
  if(i){
    const verified=i.records.filter(r=>r.status==='verified'||r.status==='stale')
    const headers=rows=>rows.reduce((n,r)=>n+r.modules.reduce((s,m)=>s+m.declarations.length,0),0)
    const ordinary=verified.filter(r=>r.method!=='manual-commit'),manual=verified.filter(r=>r.method==='manual-commit')
    const stale=i.records.some(r=>r.status!=='verified')
    tile('Integrations',verified.length||null,'Maintainer integrations',fmt(headers(ordinary))+' source theorem headers via merged PRs'+(manual.length?' · '+fmt(headers(manual))+' via manual commits':'')+(stale?' · check incomplete':''),()=>{
      const p=box('panel research',node('h2','Maintainer integrations'),para('A maintainer integrated authored source via an ordinary merged PR or a documented manual commit. Separate evidence, never extra primary merge points.'),
        box('entry-links',link('Method',docs+'integrations.md'),link('JSON','integrations.json')))
      for(const r of i.records){
        if(r.status==='unavailable'){
          p.append(row(node('b',short(r.repo)+' #'+r.number),para('Integration evidence unavailable · attempted '+date(r.lastAttempt)),pr(r.repo,r.number)))
          continue
        }
        const count=r.modules.reduce((n,m)=>n+m.declarations.length,0)
        const manual=r.method==='manual-commit', landed=manual?r.landed:r.merge
        const ack=manual?github+r.repo+'/pull/'+r.number+'#issuecomment-'+r.ack.id:null
        const role=manual?'Closed unmerged PR · source landed manually · acknowledged by @'+r.integrator.login+' '+date(r.ack.at):'PR author @'+r.integrator.login+' · merged '+date(r.mergedAt)
        p.append(row(node('b',short(r.repo)+' · '+fmt(count)+' theorem headers'),para(role+' · source commit author @'+r.author.login+' · last verified '+r.lastVerified.replace('T',' ').replace('Z',' UTC')+(r.status==='stale'?' · stale (latest check incomplete)':'')),
          pr(r.repo,r.number),info(manual?'Exact landed commit':'Exact merge',github+r.repo+'/commit/'+landed),
          ...(manual?[info('Maintainer-reported replay',ack),info('Observed upstream',github+r.repo+'/commit/'+r.upstream)]:r.runs.map((run,n)=>info('Exact-head CI '+(n+1),github+r.repo+'/actions/runs/'+run)))))
        if(manual)p.append(para('Maintainer reports '+fmt(r.ack.replay.modules)+' modules replayed, '+fmt(r.ack.replay.headlines)+' headlines and '+fmt(r.ack.replay.constants)+' constants for this module; axioms '+r.ack.replay.axioms.join(', ')+'. Not independently replayed here.'))
        for(const m of r.modules){
          const detail=node('details')
          detail.append(node('summary',m.path.split('/').at(-1)+' · '+fmt(m.declarations.length)+' headers'),
            box('entry-links',info('Authored commit',github+r.repo+'/commit/'+m.commit),info('Identical landed source',pathURL(r.repo,landed,m.path)),
            manual?info('Original source revision',pathURL(r.sourceRepo,r.head,m.path)):info('Original #'+m.original+' closed unmerged',github+r.repo+'/pull/'+m.original)))
          for(const [name,line] of m.declarations){
            const title=para(name)
            title.style.overflowWrap='anywhere'
            detail.append(title,box('entry-links',info('Source L'+line,pathURL(r.repo,landed,m.path,line))))
          }
          p.append(detail)
        }
      }
      return p
    })
  }
  for(const name of files){
    if(!data[name]||name==='submissions'&&!views.Submissions){
      const label={upstream:'Upstream',reviews:'Reviews','web-index':'References','source-scan':'Source',submissions:'Submissions',integrations:'Integrations'}[name]
      tiles.append(box('work-tile',node('span',label),node('b','—'),node('small','Sample unavailable')))
      views[label]=()=>box('panel',node('h2',label),para('This sample is unavailable. Please try again after the next refresh.'))
    }
  }
  return {tiles,views}
}
