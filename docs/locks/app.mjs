// SPDX-License-Identifier: 0BSD
import {graph, certify, differences, bounds, twoChoices} from './solver.mjs';
import {orderRepos, nameOf, matches, featured} from '../search/order.mjs';

const $ = id => document.getElementById(id);
const show = (id, text) => { $(id).textContent = text; };
const number = x => x.toLocaleString('en-US');
function el(tag, value, cls) {
  const node = document.createElement(tag);
  if (value != null) node.textContent = value;
  if (cls) node.className = cls;
  return node;
}
function link(label, url) {
  const a = el('a', label);
  a.href = url;
  return a;
}
async function read(file) {
  const response = await fetch('./' + file + '.json');
  if (!response.ok) throw new Error('Unavailable ' + file);
  return response.json();
}
const scopes = ['full','direct'];
const tabs = ['cohort','cliques','environments','obstruction'];
const examples = [
  ['mathlib','Mathlib + Tau Ceti','leanprover-community/mathlib4','TauCetiProject/TauCeti'],
  ['physlib','Physlib + MEL','leanprover-community/physlib','matheconlib/matheconlib'],
  ['mel','MEL + Formal Conjectures','matheconlib/matheconlib','google-deepmind/formal-conjectures'],
  ['agri','AgriLib + FormalChem','Svyable/AgriLib','FormalChem/FormalChem'],
  ['example','Same Mathlib, different Tau Ceti','vlad902/dart-lean','kim-em/exotic-s4']
];

// Search suggestions are separate from the native picker. Typing or dismissing
// the search never changes the active pair, certificate order or permalink.
function setupPicker(select, slugs, index) {
  const input = $(select.id + 'Search');
  const results = $(select.id + 'Results');
  const status = $(select.id + 'Count');
  const label = slug => nameOf(slug) === slug ? slug : nameOf(slug) + ' · ' + slug;
  for (const [title,major] of [['Featured projects',true],['Other projects',false]]) {
    const group = el('optgroup');
    group.label = title;
    for (const slug of slugs.filter(s => featured(s) === major)) {
      group.append(new Option(label(slug),index(slug)));
    }
    if (group.children.length) select.append(group);
  }
  function clear() {
    input.value = '';
    results.replaceChildren();
    status.textContent = '';
  }
  input.oninput = () => {
    const q = input.value.trim();
    const found = q ? orderRepos(slugs.filter(slug => matches(slug,q)),q) : [];
    results.replaceChildren();
    status.textContent = !q ? '' : !found.length ? 'No matches in this snapshot.' :
      found.length + (found.length === 1 ? ' match.' : ' matches.') + ' Enter selects the first.';
    for (const slug of found) {
      const button = el('button',label(slug));
      button.onclick = () => {
        select.value = index(slug);
        select.focus();
        select.dispatchEvent(new Event('change'));
      };
      results.append(button);
    }
  };
  input.onkeydown = event => {
    if (event.isComposing) return;
    if (event.key === 'Escape') clear();
    if (event.key === 'Enter') {
      event.preventDefault();
      results.firstElementChild?.click();
    }
  };
  return clear;
}

function start(tracked, discovered, all, direct) {
  const rows = [...tracked.libraries, ...discovered.libraries];
  const ids = rows.map((_,i) => i);
  const plans = {full:all, direct};
  const graphs = {};
  for (const scope of scopes) {
    const input = scope === 'full' ? rows : rows.map(row => ({
      ...row, packages:row.packages.filter(p => !p.inherited)
    }));
    const check = certify(input);
    if (JSON.stringify(check) !== JSON.stringify(plans[scope]))
      throw new Error('Plan does not match observations');
    graphs[scope] = {...graph(input), records:input.flatMap(row => row.packages).length};
  }
  const index = slug => rows.findIndex(r => r.repo === slug);
  const params = new URLSearchParams(location.search);
  let scope = params.get('view') === 'direct' ? 'direct' : 'full';
  let tab = 'cohort';
  let order, selected;
  const canvas = $('matrix');
  const a = $('left'), b = $('right');
  const slugs = orderRepos(rows.map(row => row.repo));
  const clearSearch = [a,b].map(select => setupPicker(select,slugs,index));
  const presets = [];
  for (const [id,label,left,right] of examples) {
    const pair = [index(left),index(right)];
    if (pair.includes(-1)) continue;
    const button = el('button',label);
    button.id = id;
    button.onclick = () => selectPair(...pair);
    $('examples').append(button);
    presets.push({button,pair});
  }
  const query = [index(params.get('a')),index(params.get('b'))];
  const defaults = presets[0]?.pair ?? ids.slice(0,2);
  [a.value,b.value] = query.map((id,k) => id < 0 ? defaults[k] : id);

  function draw() {
    const ctx = canvas.getContext('2d');
    const step = canvas.width / ids.length;
    const [first,second] = [a,b].map(sel => order.indexOf(+sel.value));
    const {adj} = graphs[scope];
    for (let i = 0; i < order.length; i++) {
      for (let j = 0; j < order.length; j++) {
        ctx.fillStyle = i === j ? '#fff' : adj[order[i]].has(order[j]) ? '#16454d' : '#c3efe0';
        ctx.fillRect(j*step,i*step,step,step);
      }
    }
    ctx.fillStyle = '#ffffff5e';
    let offset = 0;
    for (const block of plans[scope].environments) {
      offset += block.length * step;
      ctx.fillRect(offset-1,0,1,canvas.height);
      ctx.fillRect(0,offset-1,canvas.width,1);
    }
    ctx.fillStyle = '#ff74409e';
    ctx.fillRect(0,first*step,canvas.width,step);
    ctx.fillRect(second*step,0,step,canvas.height);
    const x = second*step + step/2, y = first*step + step/2;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    ctx.fillStyle = '#fa602c';
    ctx.beginPath();
    ctx.arc(x,y,8,0,Math.PI*2);
    ctx.fill();
    ctx.stroke();
  }

  function point(event) {
    const rect = canvas.getBoundingClientRect();
    const at = t => order[Math.max(0,Math.min(order.length-1,Math.floor(t*order.length)))];
    return [at((event.clientY-rect.top)/rect.height), at((event.clientX-rect.left)/rect.width)];
  }
  function hint(i,j) {
    const status = i === j ? 'Same project' : graphs[scope].adj[i].has(j) ? 'Conflict' : 'No conflict';
    show('pointer', status + ' · ' + rows[i].repo + ' × ' + rows[j].repo);
  }
  canvas.onpointermove = event => hint(...point(event));
  canvas.onpointerleave = () => hint(+a.value,+b.value);
  canvas.onclick = event => selectPair(...point(event));

  function chips(ids) {
    const list = el('div',null,'names');
    for (const id of ids) {
      const button = el('button',rows[id].repo);
      button.dataset.id = id;
      button.onclick = () => {
        if (selected == null) {
          selected = id;
          for (const chip of document.querySelectorAll('.names button')) {
            chip.classList.toggle('chosen',+chip.dataset.id === id);
          }
          show('choice','First project selected. Choose another project to compare.');
          return;
        }
        selectPair(selected,id);
        $('compare').scrollIntoView();
      };
      list.append(button);
    }
    return list;
  }
  function groups(blocks, name) {
    const out = document.createDocumentFragment();
    blocks.forEach((block,i) => {
      const section = el('div',null,'group');
      section.append(el('h4',name + ' ' + (i+1) + '  ·  ' + block.length),chips(block));
      out.append(section);
    });
    return out;
  }
  function clearChoice() {
    selected = null;
    show('choice','Choose two project names below to compare their pins.');
    for (const chip of document.querySelectorAll('.names .chosen')) chip.classList.remove('chosen');
  }
  function renderProof() {
    clearChoice();
    const plan = plans[scope];
    const k = plan.cohort.length, m = plan.environments.length;
    const explanations = {
      cohort:'These ' + k + ' projects agree on every shared source key. In this direct-only group, 213 of 351 pairs share no key.',
      cliques:'Every two projects in each block disagree on a revision. A shared group can take at most one per block, so its size is at most ' + k + '.',
      environments:'Each project appears once in these ' + m + ' groups. All recorded pins within each group agree.',
      obstruction:'Every pair among these ' + m + ' projects disagrees on a dependency. They require at least ' + m + ' separate environments.'
    };
    show('reason',explanations[tab]);
    for (const button of $('tabs').children) button.setAttribute('aria-pressed',String(button.dataset.view === tab));
    const choices = tab === 'cohort' && twoChoices(graphs[scope].adj,k);
    if (choices) {
      const {fixed,alternatives} = choices;
      show('reason','There are exactly two maximum groups. Both contain the same ' + fixed.length +
        ' projects. Choose either FormalChem snapshot to reach ' + k + '. Their chemlib revisions differ.');
      const compare = el('button','Compare the two chemlib pins ↗');
      compare.onclick = () => { selectPair(...alternatives); $('compare').scrollIntoView(); };
      const line = el('div',null,'presets');
      line.append(compare,link('Lean proof ↗','https://github.com/Svyable/LibLib/blob/main/LibLibTest/LockAlternatives.lean'));
      $('members').replaceChildren(line, el('h3','Choose one of two'),chips(alternatives),
        el('h3','Common to both groups'),chips(fixed));
      return;
    }
    $('members').replaceChildren(tab === 'cliques' || tab === 'environments'
      ? groups(plan[tab],tab === 'cliques' ? 'Block' : 'Environment') : chips(plan[tab]));
  }

  function renderPair() {
    clearChoice();
    for (const reset of clearSearch) reset();
    const i = +a.value, j = +b.value;
    for (const {button,pair} of presets)
      button.setAttribute('aria-pressed',String(pair[0] === i && pair[1] === j));
    const {table,adj} = graphs[scope];
    const x = table[i], y = table[j];
    const keys = [...x.keys()].filter(k => y.has(k));
    keys.sort((u,v) => Number(x.get(u) === y.get(u)) - Number(x.get(v) === y.get(v)) || u.localeCompare(v));
    const bad = differences(x,y).length;
    const missed = differences(graphs.full.table[i],graphs.full.table[j]).length - bad;
    const title = i === j ? 'Same project' : bad ? bad + ' revision conflict' + (bad === 1 ? '' : 's') :
      keys.length ? 'All shared pins agree' : 'No common source key';
    const pair = $('pair');
    pair.replaceChildren(el('h3',title,bad ? 'bad' : ''));
    pair.append(el('p',keys.length + ' shared keys · ' + x.size + ' in the first project · ' + y.size + ' in the second'));
    if (missed) pair.append(el('p','Including inherited entries reveals ' + missed + ' additional disagreement(s).','omitted'));
    if (keys.length) {
      const table = el('table');
      const header = el('tr');
      for (const label of ['Source','First','Second']) header.append(el('th',label));
      table.append(header);
      for (const k of keys) {
        const tr = el('tr',null,x.get(k) === y.get(k) ? '' : 'issue');
        tr.append(el('td',k));
        for (const rev of [x.get(k), y.get(k)]) {
          const cell = el('td');
          const anchor = link(rev.slice(0,8),'https://github.com/' + k.split('#')[0] + '/commit/' + rev);
          anchor.title = rev;
          cell.append(anchor);
          tr.append(cell);
        }
        table.append(tr);
      }
      pair.append(table);
    } else if (i !== j) {
      pair.append(el('p','With no shared keys there is no recorded conflict. This comparison gives no evidence of a successful build.'));
    }
    const source = n => link(rows[n].repo + ' · ' + rows[n].head.slice(0,8) + ' ↗',
      'https://github.com/' + rows[n].repo + '/blob/' + rows[n].head + '/lake-manifest.json');
    $('sourceLinks').replaceChildren(el('strong','Pinned manifests'),source(i),source(j));
    const options = ids.filter(v => !adj[i].has(v));
    const bound = bounds(adj,options,false);
    const count = bound.exact ? bound.witness.length : bound.witness.length + '–' + bound.blocks.length;
    show('anchorTitle','Keep ' + rows[i].repo);
    show('anchorText','Largest group including this project · ' + count + ' of ' + ids.length +
      '. ' + adj[i].size + ' projects conflict with it directly.');
    $('anchorProof').replaceChildren(chips(bound.witness),
      el('p','Among the remaining eligible projects, at most one can come from each block, including the singleton for the required project.'),
      groups(bound.blocks,'Block'));
    const url = new URL(location.href);
    url.search = new URLSearchParams({a:rows[i].repo,b:rows[j].repo,view:scope});
    url.hash = 'compare';
    $('share').href = url.href;
    history.replaceState(null,'',url.search + location.hash);
    draw();
    hint(i,j);
  }
  function selectPair(i,j) {
    a.value = i;
    b.value = j;
    renderPair();
  }
  function changeScope(next) {
    scope = next;
    const plan = plans[scope], {records, table} = graphs[scope];
    order = plan.environments.flat();
    show('largest',plan.cohort.length);
    show('minimum',plan.environments.length);
    show('pins',number(records));
    show('total',number(plan.edges.length));
    show('keyCount',new Set(table.flatMap(map => [...map.keys()])).size + ' source keys');
    show('denominator','of ' + number(ids.length*(ids.length-1)/2) + ' comparisons');
    show('summary',scope === 'full'
      ? 'Includes 779 inherited pins. The largest group shrinks by five and the minimum plan needs five more environments.'
      : 'Excludes 779 inherited entries. This simplified view misses 1,470 conflicting pairs.');
    $('download').href = scope === 'full' ? 'plan.json' : 'direct.json';
    renderPair();
    renderProof();
  }
  for (const input of document.querySelectorAll('input[name=scope]')) {
    input.checked = input.value === scope;
    input.onchange = () => changeScope(input.value);
  }
  for (const button of $('tabs').children)
    button.onclick = () => { tab = button.dataset.view; renderProof(); };
  $('groupLink').onclick = () => { tab = 'cohort'; renderProof(); };
  $('planLink').onclick = () => { tab = 'environments'; renderProof(); };
  a.onchange = b.onchange = renderPair;
  changeScope(scope);
  $('atlas').hidden = false;
  if (['#compare','#proof'].includes(location.hash)) $(location.hash.slice(1)).scrollIntoView();
}
Promise.all(['tracked','discovery','plan','direct'].map(read)).then(data => start(...data)).catch(error => {
  $('atlas').hidden = true;
  show('summary','Unable to verify the snapshot. Reload or inspect the linked data files.');
  console.error(error);
});
