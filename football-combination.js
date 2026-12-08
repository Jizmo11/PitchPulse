/* Pure group metadata helpers. No source recording mutation. */
(function(root){
'use strict';
const id=m=>String(m?.stravaId??'');
function createGroup({matches=[],groups=[],ids=[],kind,date}={}){
 if(!['match','training'].includes(kind))throw Error('Choose a session classification.');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date||''))throw Error('Choose a session date.');
 const selected=ids.map(String);
 if(selected.length<2||new Set(selected).size!==selected.length||selected.some(x=>!x))throw Error('Select at least two distinct recordings.');
 const used=new Set(groups.flatMap(g=>g.memberIds));
 const members=selected.map(x=>matches.find(m=>id(m)===x));
 if(members.some((m,i)=>!m||m.combined||used.has(selected[i])||String(m.date||'').slice(0,10)!==date))throw Error('Select ungrouped recordings from the same date.');
 return {id:'football-group:'+selected.slice().sort().map(encodeURIComponent).join('+'),memberIds:selected,kind,date};
}
function removeGroup(groups,groupId){return groups.filter(g=>g.id!==groupId);}
function groupForRecording(groups,recordingId){return groups.find(g=>g.memberIds.includes(String(recordingId)))||null;}
const api={createGroup,removeGroup,groupForRecording};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.SXIFootballCombination=api;
})(typeof globalThis!=='undefined'?globalThis:this);
