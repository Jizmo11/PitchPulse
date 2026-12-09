(function(root){
'use strict';
function reconcile(templates,snapshot,planId,team){
 if(!Array.isArray(templates)||!Array.isArray(snapshot?.fixtures)||!planId||!team)throw Error('Plan, team and fixture snapshot required');
 const norm=s=>String(s||'').trim().toLowerCase();
 const next=templates.map(t=>({...t}));let added=0,updated=0,unchanged=0,skipped=0;
 const seen=new Set();
 for(const f of snapshot.fixtures){
 const id=String(f.id||''),date=String(f.date||'');
 if(!/^[a-zA-Z0-9_-]{4,80}$/.test(id)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date+'T12:00:00Z'))||seen.has(id)){skipped++;continue;}
 const home=norm(f.home)===norm(team),away=norm(f.away)===norm(team);
 if(home===away||!(home?f.away:f.home)){skipped++;continue;}
 seen.add(id);
 const existing=next.findIndex(t=>t.planId===planId&&t.driblFixtureId===id);
 const fields={name:String(home?f.away:f.home),matchDate:date,day:['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][new Date(date+'T12:00:00Z').getUTCDay()],kickoff:/^\d{2}:\d{2}$/.test(f.kickoff||'')?f.kickoff:'',venue:String(f.venue||''),homeAway:home?'Home':'Away'};
 if(existing>=0){const old=next[existing];if(Object.keys(fields).every(k=>old[k]===fields[k]))unchanged++;else{next[existing]={...old,...fields};updated++;}}
 else{next.push({...fields,id:'dribl-'+planId+'-'+id,planId,driblFixtureId:id,type:'Match',matchType:'League',exercises:[],recurring:false});added++;}
 }
 return {templates:next,added,updated,unchanged,skipped};
}
const api=Object.freeze({reconcile});
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.SXIPlannerFixtureImport=api;
})(typeof window!=='undefined'?window:globalThis);
