/* Isolated review control. Caller owns validation and persistence. */
(function(root){
"use strict";
function mount(container, options){
 const doc=container.ownerDocument;
 let classification=options.classification||"automatic", competition=options.competition||null, fixture=null, busy=false;
 const choices=Array.isArray(options.candidates)?options.candidates:[];
 const panel=doc.createElement("details");
 panel.open=Boolean(options.needsReview);
 const summary=doc.createElement("summary");
 summary.textContent=options.needsReview?"Review classification":"Edit classification";
 panel.append(summary);
 const body=doc.createElement("div");panel.append(body);
 function render(){
  body.replaceChildren();
  function group(label,items,value,change){
   const field=doc.createElement("fieldset");
   const legend=doc.createElement("legend");legend.textContent=label;field.append(legend);
   field.style.cssText="display:flex;flex-wrap:wrap;gap:6px;border:0;padding:6px 0;margin:0";
   for(const [key,title] of items){
    const btn=doc.createElement("button");btn.type="button";btn.textContent=title;
    btn.style.cssText=key===value?"background:#b7f36b!important;color:#182019!important;border:1px solid #b7f36b!important":"background:#293235!important;color:#e5e9e7!important;border:1px solid #596368!important";btn.setAttribute("aria-pressed",String(key===value));btn.disabled=busy;
    btn.onclick=()=>{change(key);render();};field.append(btn);
   }
   body.append(field);
  }
  group("Classification",[["automatic","Automatic"],["match","Match"],["training","Training"]],classification,v=>{classification=v;fixture=null;});
  if(classification==="match"){
   group("Competition",[["league","League"],["cup","Cup"],["preseason_friendly","Friendly"]],competition,v=>{competition=v;fixture=null;});
   const eligible=choices.filter(c=>c.competition===competition);
   if(eligible.length===1&&competition!=="preseason_friendly")fixture=eligible[0].fixture_id;
   if(competition&&competition!=="preseason_friendly"&&eligible.length>1){
    group("Fixture",[["","No fixture"],...eligible.map(c=>[c.fixture_id,c.label||c.fixture_id])],fixture||"",v=>{fixture=v||null;});
   }
  }
  const status=doc.createElement("div");status.setAttribute("role","status");
  const confirm=doc.createElement("button");confirm.type="button";confirm.textContent=busy?"Saving…":"Confirm classification";
  confirm.disabled=busy||(classification==="match"&&!competition);
  confirm.onclick=async()=>{
   if(confirm.disabled||busy)return;
   busy=true;render();
   try{
    await options.onConfirm({action:classification,competition:classification==="match"?competition:null,fixture_id:classification==="match"?fixture:null});
    busy=false;render();panel.open=false;summary.textContent="Edit classification";
   }catch(e){busy=false;render();body.querySelector('[role="status"]').textContent="Could not save. Please try again.";}
  };
  body.append(confirm,status);
 }
 render();container.append(panel);return panel;
}
function fixtureStatus({classification,competition,linked=false,coverageComplete=false,candidates=[],requiresReview=false}={}){
 if(classification==="training"||competition==="preseason_friendly")return null;
 if(linked===true)return "matched";
 if(requiresReview===true||Array.isArray(candidates)&&candidates.length>0)return "review";
 return coverageComplete===true?"unmatched":"awaiting";
}
const api={mount,fixtureStatus};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.SXIReviewControl=api;
})(typeof window!=="undefined"?window:globalThis);
