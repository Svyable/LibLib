// SPDX-License-Identifier: 0BSD
// Synthetic regression only; never ingested into contributor profiles.
export const id=41,finance='formal-applied-math/mathfinlib',forkRepo='fixture/mathfinlib-fork',
  partial='fixture/partial',owned='fixture/owned',other='fixture/other';
export function fixture({landed=false,draft=false}={}){
  const at='2027-01-01T05:00:00Z',sha='a'.repeat(40);
  const account={id,login:'fixture-account',main:landed?1:0,fork:1,
    merges:[['2026-12-30',forkRepo,2,1],...(landed?[['2026-12-31',finance,9,0]]:[])],
    // An open submission is not an accepted merge event.
    submissions:draft?[{repo:finance,number:9,draft:true,merged:false}]:[],
    giga:{rows:[[owned,3,9,'repo_owner']]},inventory:{projects:[{repo:owned,files:5,sha}],at,complete:true}};
  const directory={version:3,at,gigaAt:at,revision:sha,index:[[id,account.login,account.main,1],
    [42,'fixture-peer',3,0],[43,'fixture-tie',1,0]],tracking:[
    [finance,'primary','complete'],[forkRepo,'fork','complete'],[partial,'primary','partial'],
    [other,'primary','complete']],histories:[[finance,4+Number(landed),2+Number(landed),0],
    [forkRepo,1,1,0],[partial,0,0,0],[other,0,0,0]],
    breakdown:{projects:[[finance,[[42,3],[43,1],...(landed?[[id,1]]:[])]]]}};
  const registry={libraries:[{repo:finance,name:'MathFinLib'},{repo:forkRepo,name:'Fixture fork'}]};
  return {directory,account,registry};
}
