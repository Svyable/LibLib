// SPDX-License-Identifier: 0BSD
let matches
export function gigaURL(handle){
  return typeof handle==='string' && /^[a-z0-9][a-z0-9._-]{0,79}$/i.test(handle)
    ? 'https://gigalean.org/@'+handle : null
}
export async function enhance(container,id){
  if(!Number.isSafeInteger(id)||id<1)return
  matches??=fetch(new URL('links.json',import.meta.url)).then(r=>r.ok?r.json():null).catch(()=>null)
  const href=gigaURL((await matches)?.[id])
  if(!href||container.querySelector('a[data-giga]'))return
  const a=document.createElement('a')
  a.href=href
  a.dataset.giga='true'
  a.textContent='GigaLean ↗'
  a.title='Public GigaLean profile linked through GitHub. Account control is unverified.'
  container.append(a)
}
