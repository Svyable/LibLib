// SPDX-License-Identifier: 0BSD
// Explicit, read-only six-file source check. Not invoked by the normal unit test.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pinKey,resolveFormalPaper,resolveSyntheticDojo} from './provider-lineage.mjs';
const data=JSON.parse(readFileSync(new URL('./provider-lineage-pilot.json',import.meta.url)));
const p=data.paper;
const pins=[p.manifest,p.notes,p.lock,p.toolchain,p.declaration,p.premise];
const docs=new Map();
for(const pin of pins){
  const allowed=['google-deepmind/formal-papers','google-deepmind/formal-papers-2024'];
  if(!allowed.includes(pin.repo)||!/^\w{40}$/.test(pin.revision)||!pin.path.split('/').every(x=>/^[\w.-]+$/.test(x)&&x!=='.'&&x!=='..'))throw Error('Invalid pilot source');
  const response=await fetch('https://raw.githubusercontent.com/'+pin.repo+'/'+pin.revision+'/'+pin.path,{redirect:'error',signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw Error('Source unavailable: '+response.status);
  const chunks=[];let length=0;
  for await(const chunk of response.body){length+=chunk.length;if(length>2_000_000)throw Error('Source exceeds bounded pilot');chunks.push(Buffer.from(chunk))}
  const bytes=Buffer.concat(chunks);
  const hash=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
  if(hash!==pin.blob)throw Error('Source blob mismatch: '+pin.path);
  docs.set(pinKey(pin),{sha:hash,content:bytes.toString('utf8')});
}
console.log(JSON.stringify({formalPaper:resolveFormalPaper(data,x=>docs.get(pinKey(x))),dojo:resolveSyntheticDojo(data)},null,2));
