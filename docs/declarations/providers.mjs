// SPDX-License-Identifier: 0BSD
import {providerPlan} from "./semantic-model.mjs";
export function externalLinks(provider,query,consent){
 const plan=providerPlan(provider,query,{publicQuery:consent});
 return provider==="loogle"
  ?[{href:plan.site,label:"Open Loogle results ↗"}]
  :[{href:plan.api,label:"Open LeanExplore API response ↗"},{href:plan.site,label:"Open LeanExplore website ↗"}];
}
if(typeof document!=="undefined"){
 const form=document.getElementById("provider-form"),provider=document.getElementById("provider-choice"),query=document.getElementById("provider-query"),consent=document.getElementById("provider-consent"),status=document.getElementById("provider-status"),links=document.getElementById("provider-links");
 function clear(){links.replaceChildren();links.hidden=true;status.textContent="No query prepared."}
 // Any edit invalidates the prepared link; freshly confirm the changed query.
 function invalidate(){consent.checked=false;clear()}
 query.addEventListener("input",invalidate);provider.addEventListener("change",invalidate);
 consent.addEventListener("change",clear);
 form.addEventListener("submit",event=>{
  event.preventDefault();clear();
  try{
   for(const {href,label} of externalLinks(provider.value,query.value,consent.checked)){
    const a=document.createElement("a");a.href=href;a.textContent=label;a.target="_blank";a.rel="noopener noreferrer";links.append(a);
   }
   links.hidden=false;status.textContent="Link prepared. Open it yourself to send this public query to "+(provider.value==="loogle"?"Loogle":"LeanExplore")+". No request was made.";
  }catch(error){status.textContent=error.message}
 });
}
