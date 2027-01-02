// SPDX-License-Identifier: 0BSD
import {chromium} from 'playwright'
import {testBylines} from './profile-bylines.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const json=path=>JSON.parse(readFileSync('docs/profiles/'+path+'.json','utf8'))
const directory=json('index'),sv=json('svyable'),links=json('links')
assert.deepEqual(json('data/'+sv.id%64)[sv.id],sv)
assert.equal(links[129682319],'svyable')
assert.equal(sv.giga.handle,'svyable')
assert.equal(sv.giga.files,sv.giga.rows.reduce((n,r)=>n+r[1],0))
assert.equal(sv.giga.decls,sv.giga.rows.reduce((n,r)=>n+r[2],0))
assert.equal(sv.main,sv.merges.filter(m=>!m[3]).length)
assert.equal(sv.fork,sv.merges.filter(m=>m[3]).length)
assert.equal(directory.version,3)
const svRow=directory.index.find(r=>r[0]===sv.id)
const main=sv.merges.filter(r=>!r[3])
assert.equal(svRow[6],new Set(main.map(r=>r[1].toLowerCase())).size)
assert.equal(svRow[7],new Set(main.map(r=>r[0])).size)
assert.equal(svRow[8],main.filter(r=>Date.parse(directory.at.slice(0,10))-Date.parse(r[0])<30*86400000).length)
for(const [role,n] of [['primary',sv.main],['fork',sv.fork]])
  assert.equal(Object.values(sv.bases[role]).reduce((x,y)=>x+y,0),n)
assert.equal(svRow[13],sv.bases.primary.default)
const joint=new Set(directory.histories.filter(r=>r[2]>1).map(r=>r[0]))
assert.equal(svRow[14],main.filter(r=>joint.has(r[1])).length)
const repoRank=1+directory.index.filter(r=>r[6]>svRow[6]).length
assert(directory.matched>1&&directory.accounts>=10000)
const ids=new Set(directory.index.map(row=>row[0]))
assert.equal(ids.size,directory.accounts)
for(const [id,h] of Object.entries(links)){
  assert(ids.has(Number(id)))
  assert.equal(directory.directory.find(r=>r[6]===Number(id))?.[0],h)
}
const unmatched=directory.index.find(r=>!links[r[0]])
const sampledAuthors=new Set()
for(const {repo,author,number,events} of json('reviews').pulls){
  if(!sampledAuthors.has(author.id))assert(ids.has(author.id))
  sampledAuthors.add(author.id)
  const profile=json('data/'+author.id%64)[author.id]
  const received=profile.reviewedBy.find(x=>x.repo===repo&&x.number===number)
  assert.deepEqual(received.sources,events.map(e=>e.source))
  assert.equal(received.by,sv.id)
}
assert.equal(sampledAuthors.size,29)
const base='http://127.0.0.1:4173/',browser=await chromium.launch()
try{
  await testBylines(browser,base)
  for(const width of [390,1280]){
    const p=await browser.newPage({viewport:{width,height:900}})
    const errors=[]
    p.setDefaultTimeout(10000)
    p.on('pageerror',e=>errors.push(e.message))
    const fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'layout overflow '+width+' '+p.url())
    const tab=async name=>p.getByRole('button',{name,exact:true}).click()
    await p.goto(base+'profiles/?id=129682319')
    await p.waitForSelector('#plot')
    assert.equal(await p.innerText('h1'),'Svyable')
    const external=p.locator('#external-projects')
    await external.locator('summary').click()
    const mel='matheconlib/matheconlib'
    const row=external.locator('tbody tr').filter({hasText:mel})
    assert.equal(await row.locator('td').nth(1).innerText(),main.filter(r=>r[1]===mel).length.toLocaleString('en-US')+' →')
    assert.equal(await row.locator('td').nth(2).locator('a').getAttribute('href'),
      'https://github.com/ricfulop/mit-cba-gigalean/blob/'+directory.catalog.revision+'/directory/by-repo/matheconlib__matheconlib.md')
    assert.equal(await row.locator('td').nth(3).innerText(),sv.giga.rows.some(r=>r[0].toLowerCase()===mel)?'Yes':'No')
    await fits()
    await external.locator('summary').click()
    const sensitivity=p.locator('#sensitivity')
    await sensitivity.locator('summary').click()
    const exclude=sensitivity.locator('select')
    const top=await exclude.inputValue()
    const lost=sv.merges.filter(m=>!m[3]&&m[1]===top).length
    assert(lost>0)
    assert.match(await sensitivity.innerText(),/GitHub-native merges only/)
    assert.ok((await sensitivity.innerText()).includes((sv.main-lost).toLocaleString('en-US')+' remaining'))
    await exclude.selectOption('TauCetiProject/TauCeti')
    const loss=new Map(directory.breakdown.projects.find(([repo])=>repo==='TauCetiProject/TauCeti')[1])
    const target=sv.main-(loss.get(sv.id)||0)
    const adjusted=directory.index.map(row=>row[2]-(loss.get(row[0])||0)).filter(n=>n>0)
    const expected=1+adjusted.filter(n=>n>target).length
    assert.equal(await sensitivity.locator('strong').first().textContent(),'#'+expected.toLocaleString('en-US')+' of '+adjusted.length.toLocaleString('en-US'))
    await fits()
    await sensitivity.locator('summary').click()
    assert.equal(await p.locator('.actions a[href="https://gigalean.org/@svyable"]').count(),1)
    assert((await p.innerText('.sheet')).includes(sv.giga.decls.toLocaleString('en-US')))
    await fits()
    assert.equal(await p.locator('.project-role').count(),1)
    assert.equal(await p.locator('.work-tile').count(),6)
    await p.locator('.work-tile').first().click()
    await p.waitForSelector('.references')
    assert.equal(await p.locator('.references .entry').count(),3)
    await tab('Placeholders')
    assert.match(await p.innerText('.research .pager'),/of 20/)
    await p.fill('.research input','no-such-name-999')
    assert.match(await p.innerText('.research'),/No records/)
    await fits()
    await tab('Reviews')
    await tab('Approvals')
    assert.equal(await p.locator('.entries a[href*="pullrequestreview-"]').count(),4)
    await fits()
    await tab('References')
    await tab('Palomar')
    assert.equal(await p.locator('.entries a[href*="palomar-registry.org/entry"]').count(),8)
    await fits()
    await tab('Source')
    await p.fill('.research input','WaveLib')
    assert(await p.locator('.research .entries a[href*="Svyable/WaveLib/"]').count())
    await p.locator('.research summary').click()
    await fits()
    await tab('Submissions')
    if(await p.locator('.research').count()){
      await tab('Issues')
      await fits()
    }
    await tab('Integrations')
    assert.match(await p.innerText('#content'),/PR author @hukq16/)
    assert.match(await p.innerText('#content'),/source commit author @Svyable/)
    assert.match(await p.innerText('#content'),/last verified/)
    assert.match(await p.innerText('#content'),/30 theorem headers/)
    assert.match(await p.innerText('#content'),/12 theorem headers/)
    assert.match(await p.innerText('#content'),/Closed unmerged PR · source landed manually/)
    assert.match(await p.innerText('#content'),/5 headlines and 60 constants/)
    assert.equal(await p.locator('#content a[href$="issuecomment-8306735773"]').count(),1)
    await p.locator('#content details summary').first().click()
    assert.equal(await p.locator('#content details[open] a[href*="/blob/f0443acc4a758041d05677f74671838794d794bf/"][href*="#L"]').count(),17)
    await fits()
    await tab('Activity')
    await tab('Outside namespace')
    await tab('Forks')
    await p.selectOption('select[aria-label="Activity period"]','All dates')
    assert((await p.innerText('#content')).includes(sv.fork.toLocaleString('en-US')))
    await p.locator('#plot button:enabled').first().click()
    await p.getByText('Clear date filter ×').click()
    await tab('Repositories')
    await tab('PR destinations')
    const dest=sv.merges.find(r=>r[3])[1]
    await p.fill('input[placeholder="Filter repositories"]',dest)
    await p.locator('#content a[href*="&repo='+encodeURIComponent(dest)+'#receipts"]').click()
    await p.waitForSelector('#receipts')
    assert.equal(await p.inputValue('select[aria-label="Filter pull requests by repository"]'),dest)
    assert.equal(await p.inputValue('select[aria-label="Activity period"]'),'All dates')
    await tab('Repositories')
    await tab('Outside GigaLean')
    const missing=sv.inventory.projects.find(p=>!sv.giga.rows.some(r=>r[0].toLowerCase()===p.repo.toLowerCase()))
    if(missing){
      await p.fill('input[placeholder="Filter repositories"]',missing.repo)
      await p.waitForSelector('#content a[href="https://github.com/'+missing.repo+'"]')
    }
    await fits()
    await tab('Credits')
    await p.waitForSelector('#content a[href$="#work/sharp"]')
    await p.waitForSelector('#profile-evidence a[href$="/pull/2018"]')
    await fits()
    await tab('Compare')
    const ranks=p.locator('#content table').first()
    await ranks.waitFor({state:'visible'})
    assert.equal(await ranks.locator('tbody tr').first().locator('td').nth(1).innerText(),sv.main.toLocaleString('en-US'))
    await fits()
    await p.locator('.sheet a[href*="sort=repos"]').click()
    await p.waitForSelector('tr.focused')
    const rank='#'+repoRank.toLocaleString('en-US')
    assert.equal(await p.locator('tr.focused td').first().innerText(),rank)
    await p.fill('#filter','Svyable')
    assert.equal(await p.locator('tr:has(a[href$="?id=129682319"]) td').first().innerText(),rank)
    await p.selectOption('select[aria-label="Sort by"]','Active days')
    assert.equal(await p.locator('tr:has(a[href$="?id=129682319"]) td').nth(2).innerText(),svRow[7].toLocaleString('en-US'))
    await p.goto(base+'profiles/?directory=1&q=Svyable')
    await p.waitForSelector('td a[href$="?id=129682319"]')
    await tab('GigaLean')
    await p.waitForSelector('td a[href="https://gigalean.org/@svyable"]')
    await fits()
    await p.goto(base+'profiles/?id='+unmatched[0])
    await p.waitForSelector('#content')
    assert.equal(await p.locator('a[href^="https://gigalean.org/@"]').count(),0)
    await p.goto(base+'credit/#person/gh-129682319')
    await p.waitForSelector('#card a[href="https://gigalean.org/@svyable"]')
    await p.goto(base+'credit/world.html#account/129682319')
    await p.waitForSelector('#rows a[href="https://gigalean.org/@svyable"]')
    await fits()
    await p.goto(base+'census/?id=129682319')
    await p.waitForSelector('#overview')
    assert.equal(await p.locator('#comparison .row').count(),4)
    assert.equal(await p.innerText('#account'),'Svyable →')
    assert.equal(await p.locator('#comparison .row b').nth(2).innerText(),svRow[10].toLocaleString('en-US'))
    await fits()
    await p.selectOption('#filter','direct')
    assert.match(await p.innerText('#count'),/of 30$/)
    await p.locator('#results summary').first().click()
    const a=p.locator('#results details[open] a[href^="https://raw.githubusercontent.com/"]').first()
    assert.match(await a.getAttribute('href'),/\/[0-9a-f]{40}\/.*\.lean$/)
    await fits()
    await p.click('#forward')
    assert.match(await p.innerText('#count'),/^16/)
    await p.selectOption('#filter','tracked')
    await p.fill('#query','TAUCETIPROJECT')
    assert.equal(await p.locator('#results summary b').first().innerText(),'TauCetiProject/TauCeti')
    await fits()
    assert.deepEqual(errors,[])
    console.log('Profile navigation, data reconciliation, missing match and viewport passed',width)
    await p.close()
  }

  for(const width of [320,390,1280]){
    const p=await browser.newPage({viewport:{width,height:900}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
    for(const id of [129682319,1121490,98733450,66352028]){
      await p.goto(base+'profiles/?id='+id+'&tab=credits#content');
      const root=p.locator('#credit-observatory');await root.waitFor({state:'visible'});
      const badge=k=>root.locator('#ce-metrics [data-lane="'+k+'"] strong');
      if(id===129682319){
        await root.locator('#ce-metrics [data-lane="adopted"]').getByText('4',{exact:true}).waitFor();
        assert.equal(await badge('allocated').textContent(),'5');assert.equal(await badge('reuseOut').textContent(),'12');assert.equal(await badge('audits').textContent(),'3');
        assert.equal(await root.getByRole('link',{name:'Impact time series',exact:true}).count(),1);
        await root.locator('#ce-metrics [data-lane="adopted"]').getByText('2 actual consumer merges in sample',{exact:true}).waitFor();
        await root.locator('[data-lane="adopted"]').first().click();
        assert.equal(await root.locator('.ce-record a[href="https://github.com/kent-tokyo/chematic/commit/59e9718a53f6e4acaa7737adbb5d4ff2d2214456"]').count(),1);
        assert.equal(await root.locator('.ce-record a[href="https://github.com/kent-tokyo/chematic/commit/3e707eeb4515b12be3ca1bda70a37a513916c288"]').count(),1);
        await root.locator('#ce-person').selectOption('98733450');assert.equal(await root.locator('.ce-record').count(),2);
        await root.locator('#ce-query').fill('bounded pareto');assert.equal(await root.locator('.ce-record').count(),1);assert.match(await root.locator('.ce-record').innerText(),/action required/);
        await root.locator('#ce-clear').click();await root.locator('#ce-lane').selectOption('audits');await root.locator('#ce-query').fill('continuous_action');assert.equal(await root.locator('.ce-record').count(),1);
        await root.locator('.ce-record summary').click();assert.match(await root.locator('.ce-record details').innerText(),/EnergyLib.WarningCapital.continuous_action/);
      }else if(id===1121490){
        await root.locator('#ce-metrics [data-lane="reuseIn"]').getByText('12',{exact:true}).waitFor();
        await root.locator('#ce-lane').selectOption('reuseIn');await root.locator('#ce-person').selectOption('129682319');
        assert.match(await root.locator('#ce-status').innerText(),/12 matching/);
        assert.match(await root.locator('.ce-record').first().innerText(),/Open draft client/);
      }else if(id===98733450){
        await root.locator('#ce-metrics [data-lane="implemented"]').getByText('2',{exact:true}).waitFor();assert.equal(await badge('adopted').textContent(),'—');
        await root.locator('#ce-lane').selectOption('implemented');assert.equal(await root.locator('.ce-record').count(),2);
        assert.equal(await root.locator('.ce-record').first().locator('a[href*="id=129682319"]').count(),1);
      }else{
        assert.equal(await badge('implemented').textContent(),'—');assert.equal(await badge('comment').textContent(),'8');
      }
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'credits viewport overflow '+width+' '+id);
    }assert.deepEqual(errors,[]);await p.close();
  }
  console.log('LIBLIB_CREDIT_OBSERVATORY_PASS real Svyable, Bo, Yuanhongde, Tetsuya profile URLs; source filters, exact audit names, missing coverage at 320/390/1280');

}finally{await browser.close()}
