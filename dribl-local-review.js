/* Local review bridge; no automatic writes or production mounting. */
(function(root){
"use strict";
const CLASS="sxi_football_classifications_v1", META="sxi_football_competitions_v1";
function read(storage,key){const v=JSON.parse(storage.getItem(key)||"{}");if(!v||typeof v!=="object"||Array.isArray(v))throw Error("Invalid saved data");return v;}
function save(storage,activity,decision){
 const id=String(activity.stravaId||"");
 if(!/^[1-9][0-9]*$/.test(id)||!/^\d{4}-\d{2}-\d{2}$/.test(activity.date)||Number(activity.date.slice(0,4))<2027)throw Error("Historical or invalid activity");
 const parsed=new Date(activity.date+"T00:00:00Z");
 if(!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==activity.date)throw Error("Invalid activity date");
 if(activity.sport_type!==undefined&&activity.sport_type!=="Soccer")throw Error("Not a football activity");
 const key="strava:"+id;
 if(read(storage,"sxi_football_exclusions_v1")[key])throw Error("Excluded activity");
 const links=read(storage,"pitchpulse_v84").links||{};
 if(Object.values(links).includes(key))throw Error("Existing fixture link requires separate review");
 const classes=read(storage,CLASS),meta=read(storage,META);
 const {action,competition,fixture_id}=decision;
 if(action!=="match"&&competition!=null)throw Error("Unexpected competition");
 if(fixture_id!=null)throw Error("Fixture association not enabled");
 if(action==="automatic"){delete classes[key];delete meta[key];}
 else if(action==="training"){classes[key]="training";delete meta[key];}
 else if(action==="match"&&["league","cup","preseason_friendly"].includes(competition)){classes[key]="match";meta[key]=competition;}
 else throw Error("Invalid classification");
 const old=[storage.getItem(CLASS),storage.getItem(META)];
 try{storage.setItem(CLASS,JSON.stringify(classes));storage.setItem(META,JSON.stringify(meta));}
 catch(e){for(const [i,k] of [CLASS,META].entries()){try{if(old[i]===null)storage.removeItem(k);else storage.setItem(k,old[i]);}catch{}}throw e;}
}
const api={save,CLASS,META};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.SXILocalReview=api;
})(typeof window!=="undefined"?window:globalThis);
