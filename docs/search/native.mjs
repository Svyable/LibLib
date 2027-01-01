// SPDX-License-Identifier: 0BSD
import {validDeclarationProjects,validKindCounts} from './partitions.mjs';
const positive=n=>Number.isSafeInteger(n)&&n>0;
const git=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
export function validNativeBundle(b){
  return b?.schemaVersion===1&&b.evidence==='source-header'&&b.pins==='../recon/lean-native-source-pins.json'&&
    Array.isArray(b.projects)&&(!b.projects.some(p=>p?.selection)&&b.additionalPins===undefined||
      Array.isArray(b.additionalPins)&&b.additionalPins.length===1&&
      b.additionalPins[0]==='../recon/lean-native-source-pins-2.json')&&
    typeof b.scope==='string'&&b.scope.length>0&&validDeclarationProjects(b.projects)&&b.projects.length>0&&
    b.projects.every(p=>p.evidence==='source-header'&&p.file==='decls/'+p.id+'.bin'&&p.id.startsWith('native-')&&
      !p.partitions&&p.count===p.inputCount&&positive(p.sourceFiles)&&positive(p.sourceBytes)&&
      positive(p.paths)&&p.paths<=p.sourceFiles&&git(p.licenseBlob)&&validKindCounts(p.kindCounts,p.count)&&
      (!p.selection||(typeof p.selection==='string'&&typeof p.licenseType==='string'&&
        positive(p.distinctSourceBlobs)&&p.distinctSourceBlobs<=p.sourceFiles&&
        p.duplicateSourceLocations===p.sourceFiles-p.distinctSourceBlobs&&
        positive(p.uniqueBlobHeaderLocations)&&p.uniqueBlobHeaderLocations<=p.count&&
        p.duplicateBlobHeaderLocations===p.count-p.uniqueBlobHeaderLocations)))&&
    b.count===b.projects.reduce((n,p)=>n+p.count,0);
}
// Native sources may not silently replace or duplicate a historical repository.
export function combineDeclarationBundles(historical,native){
  const old=historical?.projects;
  if(!validDeclarationProjects(old)||historical.count!==old.reduce((n,p)=>n+p.count,0))throw Error('Invalid historical index');
  if(!validNativeBundle(native))throw Error('Invalid native header index');
  const all=[...old,...native.projects];
  if(!validDeclarationProjects(all))throw Error('Overlapping native and historical sources');
  return all;
}
