// SPDX-License-Identifier: 0BSD
// The trusted publisher only writes a validated data checkout, never code.
import {readFile,writeFile,mkdir,lstat} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {publicationDecision} from '../docs/radar/validate.mjs';
const [dirArg,candidateArg,baseArg]=process.argv.slice(2);
if(process.argv.length!==5 || !dirArg||!candidateArg||!baseArg)throw Error('Use <data-checkout> <candidate-json> <base-file>');
const dir=resolve(dirArg);
const git=(...args)=>execFileSync('git',args,{cwd:dir,encoding:'utf8'}).trim();
const base=(await readFile(baseArg,'utf8')).trim();
if(!/^[a-f0-9]{40}$/.test(base)||git('rev-parse','HEAD')!==base)throw Error('Data branch head changed');
if(git('status','--porcelain'))throw Error('Dirty data checkout');
const paths=git('ls-files').split('\n').filter(Boolean);
const permit=/^docs\/radar\/(?:live\.json|observations\/[a-f0-9]{64}\.json)$/;
if(!paths.includes('docs/radar/live.json')||paths.some(p=>!permit.test(p)))throw Error('Data branch not restricted to radar data');
const live=join(dir,'docs/radar/live.json');
for(const p of ['docs','docs/radar','docs/radar/live.json',...paths.filter(p=>p!=='docs/radar/live.json')]){
 const st=await lstat(join(dir,p));
 if(st.isSymbolicLink())throw Error('Unexpected symlink in data branch');
}
const previous=JSON.parse(await readFile(live,'utf8')),candidate=JSON.parse(await readFile(candidateArg,'utf8'));
if(candidate.poll?.kind!=='github-rest')throw Error('Candidate lacks poll receipt');
const decision=publicationDecision(previous,candidate);
if(!decision.publish){console.log('unchanged: no data write');process.exit(0);}
const eventsDir=join(dir,'docs/radar/observations');
await mkdir(eventsDir,{recursive:true});
if((await lstat(eventsDir)).isSymbolicLink())throw Error('Unexpected event directory symlink');
for(const e of decision.events){
 const file=join(eventsDir,createHash('sha256').update(e.key).digest('hex')+'.json');
 // New ledger keys must be new files: an existing path is an integrity failure, never overwritten.
 await writeFile(file,JSON.stringify(e,null,2)+'\n',{flag:'wx'});
}
await writeFile(live,JSON.stringify(candidate,null,2)+'\n');
git('add','--','docs/radar/live.json');
if(decision.events.length)git('add','--','docs/radar/observations');
const diff=git('diff','--cached','--name-status').split('\n').filter(Boolean);
if(diff.length!==1+decision.events.length||!diff.includes('M\tdocs/radar/live.json')||
 diff.some(line=>line!=='M\tdocs/radar/live.json'&&!/^A\tdocs\/radar\/observations\/[a-f0-9]{64}\.json$/.test(line)))
 throw Error('Unexpected staged diff');
console.log(JSON.stringify({reason:decision.reason,events:decision.events.length,base}));
