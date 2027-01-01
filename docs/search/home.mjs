// SPDX-License-Identifier: 0BSD
import {fmt, loadProjects, selectProjects} from './catalog.mjs';
import {fold} from './order.mjs';
const $=id=>document.getElementById(id);
const form=$('finderForm'), input=$('finderQuery'), tab=$('finderMode'), menu=$('suggestions');
let seq=0, selected=-1;
const placeholders={projects:'Project, owner or topic',modules:'Module or file path',declarations:'Declaration name',palomar:'Title, ID or author'};
function close(){
  seq++;selected=-1;
  menu.hidden=true;menu.replaceChildren();
  input.removeAttribute('aria-activedescendant');
  input.setAttribute('aria-expanded','false');
}
function add(title,note,params){
  const a=document.createElement('a');
  a.href='./search/?'+new URLSearchParams(params);
  a.id='suggestion-'+menu.childElementCount;
  a.setAttribute('role','option');a.setAttribute('aria-selected','false');
  const b=document.createElement('b'),s=document.createElement('span');
  b.textContent=title;s.textContent=note;
  a.append(b,s);menu.append(a);
}
async function suggest(){
  close();
  const ticket=seq,q=input.value.trim();
  if(!q||tab.value!=='projects')return;
  try{
    const items=await loadProjects();
    if(ticket!==seq)return;
    if('palomar'.startsWith(fold(q))||fold(q).startsWith('palomar'))
      add('Palomar Registry','Search the result sample',{tab:'palomar',q:q.replace(/^palomar\s*/i,'')});
    for(const item of selectProjects(items,{q}).slice(0,5))
      add(item.name,item.repo+(item.files==null?'':' · '+fmt(item.files)+' files'),{repo:item.repo});
    add('Search for “'+q+'”','All projects →',{tab:'projects',q});
    menu.hidden=false;
    input.setAttribute('aria-expanded','true');
  }catch{close()}
}
input.addEventListener('input',suggest);
input.addEventListener('focus',suggest);
input.addEventListener('keydown',e=>{
  if(e.isComposing)return;
  if(e.key==='Escape'){e.preventDefault();close();return}
  if(menu.hidden)return;
  if(e.key==='Enter'&&selected>=0){e.preventDefault();menu.children[selected].click();return}
  if(!['ArrowDown','ArrowUp'].includes(e.key))return;
  e.preventDefault();
  const n=menu.childElementCount;
  selected=selected<0?(e.key==='ArrowUp'?n-1:0):(selected+(e.key==='ArrowUp'?-1:1)+n)%n;
  for(const a of menu.children)a.setAttribute('aria-selected',String(a===menu.children[selected]));
  input.setAttribute('aria-activedescendant',menu.children[selected].id);
  menu.children[selected].scrollIntoView({block:'nearest'});
});
tab.onchange=()=>{close();input.placeholder=placeholders[tab.value];input.focus()};
document.addEventListener('pointerdown',e=>{if(!form.contains(e.target))close()});
form.addEventListener('focusout',e=>{if(e.relatedTarget&&!form.contains(e.relatedTarget))close()});
document.addEventListener('keydown',e=>{
  if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.closest('input:not(#pause-lib-motion),select,textarea,dialog,[contenteditable]')){
    e.preventDefault();input.focus();input.select();
  }
});
