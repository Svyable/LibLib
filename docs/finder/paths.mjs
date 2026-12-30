// SPDX-License-Identifier: 0BSD
self.onmessage=async({data:{revision,r,words}})=>{
  let n=0
  const list=[]
  try{
    if(!/^[a-f0-9]{40,64}$/.test(revision))throw Error()
    for(const part of r.parts){
      if(!/^index\/repos\/[\w.-]+\.jsonl\.gz$/.test(part))throw Error()
      const url='https://raw.githubusercontent.com/ricfulop/mit-cba-gigalean/'+revision+'/'+part
      const response=await fetch(url,{credentials:'omit',signal:AbortSignal.timeout(60000)})
      if(!response.ok)throw Error()
      const reader=response.body.pipeThrough(new DecompressionStream('gzip')).pipeThrough(new TextDecoderStream()).getReader()
      let rest=''
      for(;;){
        const {value,done}=await reader.read()
        const lines=(rest+(value||'')).split('\n')
        rest=done?'':lines.pop()
        for(const line of lines){
          if(!line)continue
          const row=JSON.parse(line)
          if(row.r.toLowerCase()!==r.repo.toLowerCase()||row.p.split('/').some(x=>['','.','..'].includes(x)))throw Error()
          if(words.every(w=>row.p.toLowerCase().includes(w))){
            n++
            if(list.length<100)list.push([row.p,null])
          }
        }
        if(done)break
      }
    }
    postMessage({n,list})
  }catch{postMessage({error:'Unable to read the pinned GigaLean paths. Use the GitHub source link or retry.'})}
}
