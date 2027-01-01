// SPDX-License-Identifier: 0BSD
// Source-header locations, not elaborated declarations or proof counts.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {validNativeBundle} from '../docs/search/native.mjs';
const root=new URL('../docs/search/',import.meta.url);
const pins=JSON.parse(readFileSync(new URL('../docs/recon/lean-native-source-pins.json',import.meta.url)));
const metadata=new URL('native-declarations.json',root);
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const blob=bytes=>createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
const safe=p=>p.split('/').every(s=>s&&s!=='.'&&s!=='..')&&!/[\\\x00-\x1f]/.test(p);
const kinds='theorem|lemma|def|abbrev|opaque|instance|axiom|structure|class|inductive';
// Conservative line-start lexical scan: comment/string bodies are masked with
// whitespace, preserving original line positions. No namespace inference or Lean execution.
export function sourceHeaders(text){
  let depth=0,quote=false,raw=null,masked='',i=0;
  const space=c=>c==='\n'?'\n':' ';
  while(i<text.length){
    const ch=text[i],two=text.slice(i,i+2);
    if(depth){if(two==='/-'){depth++;masked+='  ';i+=2;}else if(two==='-/'){depth--;masked+='  ';i+=2;}else{masked+=space(ch);i++;}continue;}
    if(raw!==null){
      const end='"'+'#'.repeat(raw);
      if(text.startsWith(end,i)){masked+=' '.repeat(end.length);i+=end.length;raw=null;}
      else {masked+=space(ch);i++;}continue;
    }
    if(quote){
      if(ch==='\\'&&i+1<text.length){masked+=' '+space(text[i+1]);i+=2;}
      else {if(ch==='"')quote=false;masked+=space(ch);i++;}continue;
    }
    if(two==='/-'){depth++;masked+='  ';i+=2;continue;}
    if(two==='--'){while(i<text.length&&text[i]!=='\n'){masked+=' ';i++;}continue;}
    const rawStart=ch==='r'&&text.slice(i).match(/^r(#+)?"/);
    if(rawStart&&(i===0||!/[_\p{L}\p{N}]/u.test(text[i-1]))){
      raw=(rawStart[1]||'').length;masked+=' '.repeat(rawStart[0].length);i+=rawStart[0].length;continue;
    }
    if(ch==='"'){quote=true;masked+=' ';i++;continue;}
    masked+=ch;i++;
  }
  // Named instance requires an explicit identifier; anonymous syntax starts
  // with :, [, ( or { and is not counted. Quoted identifiers are retained.
  const name='(?:«[^»\\n]+»|[\\p{L}_][\\p{L}\\p{M}\\p{N}_\'!?]*)';
  const rx=new RegExp('^\\s*(?:@\\[[^\\]]*\\]\\s*)*(?:(?:private|protected|noncomputable|unsafe|partial|local|scoped|nonrec)\\s+)*('+kinds+')\\s+('+name+'(?:\\.'+name+')*)(?=\\s|[:({\\[=]|$)','u');
  const rows=[];
  for(const [n,line] of masked.split('\n').entries()){
    const m=rx.exec(line);
    if(m&&m[2]!=='_'&&m[2]!=='where'&&m[2]!=='extends')rows.push([m[2],m[1],n+1]);
  }
  return rows;
}
function fetchSource(dir){
  let bytes=0,files=0;
  for(const p of pins.projects){
    for(const f of [...p.files,p.license]){
      assert.ok(safe(f.path));const url='https://raw.githubusercontent.com/'+p.repo+'/'+p.head+'/'+f.path.split('/').map(encodeURIComponent).join('/');
      const got=spawnSync('curl',['--fail','--silent','--show-error','--location','--max-time','25','--max-filesize','1048576',url],{maxBuffer:1200000});
      assert.equal(got.status,0,'Fetch failed '+p.repo+'/'+f.path+' '+got.stderr);
      assert.equal(blob(got.stdout),f.sha);if(f.size!==undefined)assert.equal(got.stdout.length,f.size);
      const target=resolve(dir,p.root,f.path);mkdirSync(dirname(target),{recursive:true});writeFileSync(target,got.stdout);
      bytes+=got.stdout.length;files++;
    }
    console.log('Exact source',p.repo,p.head,p.files.length,'Lean files');
  }
  console.log(files,'source/license blobs,',bytes,'bytes');
}
function sourceProjection(dir,p){
  const paths=[],rows=[];
  for(const f of p.files){
    const src=readFileSync(resolve(dir,p.root,f.path));assert.equal(blob(src),f.sha);
    assert.equal(src.length,f.size);
    const found=sourceHeaders(new TextDecoder('utf-8',{fatal:true}).decode(src));
    if(found.length){const index=paths.length;paths.push(f.path);for(const [name,k,line] of found)rows.push([name,k,index,line]);}
  }
  const lic=readFileSync(resolve(dir,p.root,p.license.path));assert.equal(blob(lic),p.license.sha);
  return Buffer.from(JSON.stringify({paths,rows}));
}
function readProjection(raw,p){
  const {paths,rows}=JSON.parse(raw);assert.ok(rows.length&&paths.length);
  const files=new Set(p.files.map(f=>f.path));assert.equal(new Set(paths).size,paths.length);
  assert.ok(paths.every(path=>files.has(path)));
  const seen=new Set(),used=new Set(),kindCounts={};
  for(const r of rows){
    const [name,k,index,line]=r;
    assert.ok(r.length===4&&typeof name==='string'&&name.trim()&&new Set(kinds.split('|')).has(k));
    assert.ok(Number.isSafeInteger(index)&&index>=0&&index<paths.length&&Number.isSafeInteger(line)&&line>0);
    const key=JSON.stringify(r);assert.ok(!seen.has(key));seen.add(key);used.add(index);
    kindCounts[k]=(kindCounts[k]||0)+1;
  }
  assert.equal(used.size,paths.length);
  return {count:rows.length,paths:paths.length,kindCounts};
}
export function run(args){
  const mode=args[0];if(mode==='--fetch'){assert.equal(args.length,2);fetchSource(args[1]);return;}
  const write=mode==='--write',local=mode==='--check';const dir=write?args[1]:mode;
  assert.ok(local?args.length===1:write?args.length===2:args.length===1);
  const projects=[];
  for(const p of pins.projects){
    const file='decls/native-'+p.root.toLowerCase()+'.bin',url=new URL(file,root);
    const expected=local?null:sourceProjection(dir,p);
    const compressed=write?gzipSync(expected,{level:9}):readFileSync(url);
    const raw=gunzipSync(compressed,{maxOutputLength:32*1024*1024});
    if(expected)assert.ok(expected.equals(raw));
    const stats=readProjection(raw,p);
    projects.push({id:'native-'+p.root.toLowerCase(),repo:p.repo,head:p.head,evidence:'source-header',
      sourceFiles:p.files.length,sourceBytes:p.files.reduce((n,f)=>n+f.size,0),licenseBlob:p.license.sha,
      inputCount:stats.count,...stats,file,bytes:compressed.length,sha256:sha(compressed),jsonSha256:sha(raw)});
    if(write)writeFileSync(url,compressed);
    console.log(p.repo,stats.count,'source header locations',p.files.length,'source paths',compressed.length,'bytes');
  }
  const bundle={schemaVersion:1,evidence:'source-header',scope:pins.scope,
    pins:'../recon/lean-native-source-pins.json',count:projects.reduce((n,p)=>n+p.count,0),projects};
  assert.ok(validNativeBundle(bundle));
  if(write)writeFileSync(metadata,JSON.stringify(bundle,null,2)+'\n');else assert.deepEqual(bundle,JSON.parse(readFileSync(metadata)));
}
if(process.argv[1]===fileURLToPath(import.meta.url))run(process.argv.slice(2));
