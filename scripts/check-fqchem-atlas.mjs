// SPDX-License-Identifier: 0BSD
// Offline source receipt audit: no donor code execution and no network access.
import {readFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {parseGraph,parseLiterature,checkSampleAgainstGraph} from '../docs/bridges/fqchem/model.mjs';
const d=JSON.parse(await readFile(new URL('../docs/bridges/fqchem/snapshot.json',import.meta.url)));
const args=process.argv.slice(2);
assert.equal(args.length,3,'usage: node scripts/check-fqchem-atlas.mjs library.js kitaev.js literature.js');
const payload=[];
for(const [i,k] of ['library','integration','literature'].entries()){
 const file=args[i],info=await stat(file);assert.ok(info.isFile()&&info.size<=2_000_000,'oversized donor data');
 const bytes=await readFile(file),blob=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
 assert.equal(blob,d.provider.files[k].blob,k+' source blob');payload.push(bytes.toString('utf8'));
}
const G=parseGraph(payload[0]),K=parseGraph(payload[1]),L=parseLiterature(payload[2]);
function stats(rows){const c={nodes:rows.length,direct:0,via:0,external:0,private:0,shared:0};
 for(const n of rows){for(const [,k] of n.deps)c[k]++;if(n.external)c.external++;if(n.private)c.private++;if(n.shared)c.shared++;}
 return c;
}
assert.deepEqual(stats(G),d.corpus.library);assert.deepEqual(stats(K),d.corpus.integration);
const names=new Set([...G,...K].map(n=>n.module+'/'+n.name));
assert.equal(names.size,d.corpus.uniqueMappedDeclarations);
assert.equal(Object.keys(L.byNode).length,names.size);assert.ok([...names].every(n=>Object.hasOwn(L.byNode,n)));
assert.equal(Object.keys(L.papers).length,d.corpus.distinctPublications);
assert.equal([...names].filter(n=>L.groups[L.byNode[n]].relation==='source-note').length,d.corpus.sourceCitationOnly);
assert.equal(L.targets.filter(t=>t.status==='published').length,d.corpus.publishedIncomplete);
assert.equal(L.targets.filter(t=>t.status==='hypothesis').length,d.corpus.literatureHypotheses);
console.log('PASS exact donor graph and literature blob identities; corpus counts; selected evidence:',checkSampleAgainstGraph(d,G,L));
