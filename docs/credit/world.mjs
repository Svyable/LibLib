// SPDX-License-Identifier: 0BSD
const $=id=>document.getElementById(id)
const node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text})
function link(text,url){
  const u=new URL(url,location.href)
  if(u.protocol!=='https:'&&u.origin!==location.origin)throw Error('Invalid source')
  return Object.assign(node('a',text),{href:u.href})
}
function panel(tag,name,detail){
  const el=node('div','')
  el.className='panel'
  el.append(node('small',tag),node('h3',name),node('p',detail))
  return el
}
function render(d,ledger){
  const byAccount=new Set(),byPost=new Map(),byWork=new Map()
  for(const e of ledger?.events||[]){
    if(!['documented','reviewed'].includes(e.status))continue
    for(const k of Object.keys(e.shares))if(k.startsWith('gh-'))byAccount.add(k.slice(3))
    if(e.source.startsWith('https://x.com/'))byPost.set(e.source.split('/').at(-1),e)
    if(!byWork.has(e.source))byWork.set(e.source,[])
    byWork.get(e.source).push(e)
  }
  function addWork(el,e){
    el.append(link('Trace '+e.role.toLowerCase()+' →','./#work/'+e.id))
  }
  function profileLinks(host,id,name,label){
    if(!Number.isSafeInteger(id)||id<1||typeof name!=='string'||!/^[-a-z0-9]{1,39}$/i.test(name))return
    const a=link(label||'Contributor profile →','../profiles/?id='+id)
    if(label){host.append(a);return}
    const links=node('div','')
    links.append(a,link('GitHub ↗','https://github.com/'+name))
    host.append(links)
    import('../profiles/links.mjs').then(({enhance})=>enhance(links,id)).catch(()=>{})
  }
  const people=new Map()
  for(const g of d.groups){
    for(const [id,name,n] of g.rows){
      if(!people.has(id))people.set(id,{id,name,work:[]})
      people.get(id).work.push({field:g.field,repo:g.repo,n,name})
    }
  }
  const fields=[...new Set(d.groups.filter(g=>g.rows.length).map(g=>g.field))].sort()
  if(d.accounts!==people.size||d.fields!==fields.length)throw Error('Invalid snapshot totals')
  for(const f of fields)$('field').add(new Option(f,f))
  const reviews=d.pulls.filter(p=>p.approval)
  const matches=d.posts.filter(p=>p.state.endsWith('matched')).length
  $('stamp').textContent='Observed '+d.at.replace('T',' ').slice(0,16)+' UTC'+(d.stale?' · refresh failed, showing prior data':'')
  for(const [n,label] of [[d.accounts,'GitHub accounts'],[d.fields,'Project fields'],[d.rows,'Account–project pairs'],[d.posts.length,'X citations'],[reviews.length,'PRs with head approval']]){
    const item=node('span',label)
    item.prepend(node('strong',n.toLocaleString('en-US')))
    $('summary').append(item)
  }
  const fraud=d.pulls.filter(p=>p.url.includes('/Svyable/FraudLib/'))
  $('featured').textContent=fraud.length+' sampled FraudLib PRs'
  const evidenceDate=(d.evidenceAt||d.at).slice(0,10)
  $('coverage').textContent='Citations and reviews checked '+evidenceDate+' UTC. '+'Up to 100 contributor rows per added Lean project and 300 per original sample project. Known bot patterns excluded. Additional automation or multiple accounts may remain. '+matches+' X posts matched publisher metadata. All X links are unscored. Missing data is unknown.'
  for(const error of d.errors)$('missing').append(node('p',error))
  for(const g of d.groups.filter(g=>g.error||!g.rows.length))$('missing').append(node('p',g.repo+' · '+(g.error||'No eligible rows')))
  const accounts=[...people.values()].sort((a,b)=>b.work.length-a.work.length||a.name.localeCompare(b.name))
  const modes={
    'Accounts':[accounts,'Ranked by distinct sampled projects, with ties. Each card lists account-linked GitHub commit counts. Filters preserve global rank.'],
    'Fields':[d.groups,'Fields are editorial labels. A capped sample can omit contributors.'],
    'X citations':[d.posts,'A mismatch can reflect an incorrect link or a rename. A post link alone does not establish attribution. Open the citing source to evaluate the relationship.'],
    'Merged PRs':[d.pulls,'A sample of merged work, including recent FraudLib activity and cross-platform citations.'],
    'Head approvals':[reviews,'A distinct GitHub account approved the exact PR head before merge. This checks the public review record only. It cannot establish personal independence or scientific validity.']
  }
  let last=0
  accounts.forEach((a,i)=>{if(a.work.length!==accounts[i-1]?.work.length)last=i+1
    a.position=last;a.search=[a.id,...a.work.flatMap(w=>[w.name,w.field,w.repo])].join(' ').toLowerCase()})
  function card(x){
    if(x.work){
      const el=panel('#'+x.position+' · GitHub '+x.id,x.name,x.work.length+' sampled projects')
      profileLinks(el,x.id,x.name)
      el.append(link('Account ID ↗','https://api.github.com/user/'+x.id))
      if(byAccount.has(String(x.id)))el.append(link('View credited roles →','./#person/gh-'+x.id))
      for(const w of x.work)el.append(link(w.field+' · '+w.n+' commits','https://github.com/'+w.repo+'/commits?author='+encodeURIComponent(w.name)))
      return el
    }
    if(x.rows){
      const el=panel(x.error||(!x.closed?'Capped':'Sampled'),x.field,x.rows.length+' accounts')
      el.append(link(x.repo,'https://github.com/'+x.repo+'/graphs/contributors'))
      return el
    }
    if(x.sources){
      const el=panel(x.state,'@'+x.url.split('/')[3],x.publishedHandle?'Publisher · @'+x.publishedHandle+(x.authorId?' · ID '+x.authorId:''):'Unresolved · '+(x.error||'citation only'))
      el.append(link('Post ↗',x.url))
      const record=byPost.get(x.id)
      if(record&&x.sources.includes(record.citation))addWork(el,record)
      x.sources.forEach((url,i)=>el.append(link('Citing source '+(i+1)+' ↗',url)))
      return el
    }
    const el=panel(x.approval?'Head approved':'No qualifying review indexed',x.url.split('/').slice(4).join(' '),x.login+' · ID '+x.id+' · '+x.merged.slice(0,10))
    el.append(link('Merged PR ↗',x.url),link(x.head.slice(0,10),x.url+'/commits/'+x.head))
    profileLinks(el,x.id,x.login,'Author profile →')
    const notes={
  "f02d085c248177d93166221d9f7c6ebae0ca5c92": "The supplemental replay labels the restored count as a sensitivity check. It does not supply a corrected clinical test.",
  "99dd113db63dd31ca546d73e08734cd861656214": "The diff explains histogram binning and directs readers with pre-binned counts to other plotting methods. The PR cites the post as motivation.",
  "15d5074f980894f39e8faa3723e06b999593e657": "The diff adds 19 alt directives. The PR attributes some wording to a post. The extent of reuse was not independently measured.",
  "778ba49dd5df26166c027c258b5958923a5b29ca": "The change handles pandas inputs and adds tests for Series. This review checked the diff without executing Astropy."
}
    if(notes[x.head])el.append(node('p','LibLib source check · '+notes[x.head]))
    for(const e of byWork.get(x.url)||[])if(Object.hasOwn(e.shares,'gh-'+x.id))addWork(el,e)
    if(x.approval){
      el.append(link('Approval · '+x.approval.by+' ↗',x.approval.source))
      profileLinks(el,x.approval.id,x.approval.by,'Reviewer profile →')
    }
    return el
  }
  let mode='Accounts',page=0
  function display(){
    const [rows,scope]=modes[mode],q=$('query').value.trim().toLowerCase()
    const filtered=rows.filter(x=>(/^\d+$/.test(q)&&(mode==='Accounts'||mode==='X citations')?String(x.id)===q:!q||(x.search||(x.rows?x.repo+' '+x.field:JSON.stringify(x)).toLowerCase()).includes(q))&&
      (!x.work||!$('field').value||x.work.some(w=>w.field===$('field').value)))
    $('scope').textContent=scope
    $('fieldLabel').hidden=mode!=='Accounts'
    $('fieldLabel').style.display=mode==='Accounts'?'block':'none'
    $('rows').replaceChildren(...filtered.slice(page*18,page*18+18).map(card))
    $('count').textContent=filtered.length+' results · '+(page+1)+' / '+Math.max(1,Math.ceil(filtered.length/18))
    $('prev').disabled=!page
    $('next').disabled=(page+1)*18>=filtered.length
    for(const b of $('tabs').children)b.classList.toggle('active',b.textContent===mode)
  }
  function switchTo(name,q=''){mode=name;page=0;$('query').value=q;$('field').value='';display()}
  for(const name of Object.keys(modes)){
    const b=node('button',name)
    b.onclick=()=>switchTo(name)
    $('tabs').append(b)
  }
  $('prev').onclick=()=>{page--;display()}
  $('next').onclick=()=>{page++;display()}
  $('field').onchange=$('query').oninput=()=>{page=0;display()}
  $('focus').onclick=()=>{switchTo('Merged PRs','Svyable/FraudLib');$('index').scrollIntoView()}
  display()
  function route(){
    const m=location.hash.match(/^#(post|account)\/([1-9]\d*)$/)
    if(!m)return
    switchTo(m[1]==='post'?'X citations':'Accounts',m[2])
    $('index').scrollIntoView()
  }
  window.addEventListener('hashchange',route)
  route()
}
Promise.all([fetch('world.json').then(r=>r.json()),fetch('v1.json').then(r=>r.json()).catch(()=>null)]).then(([d,ledger])=>render(d,ledger)).catch(e=>{$('stamp').textContent='Snapshot unavailable · '+e.message})
