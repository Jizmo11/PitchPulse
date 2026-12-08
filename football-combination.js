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
function summarizeGroup(group,matches){
 const members=group.memberIds.map(x=>matches.find(m=>id(m)===x));
 if(members.some(m=>!m))throw Error('A source recording is missing.');
 const valid=n=>n!==null&&n!==undefined&&n!==''&&Number.isFinite(Number(n))&&Number(n)>=0;
 const sum=key=>members.every(m=>valid(m[key]))?members.reduce((n,m)=>n+Number(m[key]),0):null;
 const km=sum('km'),elapsedMin=sum('elapsedMin');
 // Elapsed-time average, not moving speed. Match trimming is a separate calculation.
 const elapsedAverage=km!==null&&elapsedMin>0?km*60/elapsedMin:null;
 const top=members.every(m=>valid(m.top)&&Number(m.top)<50)?Math.max(...members.map(m=>Number(m.top))):null;
 return {id:group.id,date:group.date,kind:group.kind,memberIds:group.memberIds.slice(),km,elapsedMin,elapsedAverage,top,recordingCount:members.length};
}
// Store metadata in the existing backup-compatible database, not in source activities.
function savedGroups(database){return Array.isArray(database.footballRecordingGroups)?database.footballRecordingGroups:[];}
function saveGroup(database,selection){
 const groups=savedGroups(database);
 const group=createGroup({...selection,matches:database.matches||[],groups});
 database.footballRecordingGroups=[...groups,group];
 return group;
}
function undoGroup(database,groupId){
 const groups=savedGroups(database);
 if(!groups.some(g=>g.id===groupId))return false;
 database.footballRecordingGroups=removeGroup(groups,groupId);
 return true;
}
// Read-only projection for consumers of session totals. Incomplete or partially
// excluded groups fall back to their visible original recordings.
function projectSessions(database,include=()=>true){
 const originals=(database.matches||[]).filter(include);
 const consumed=new Set(),combined=[];
 for(const group of savedGroups(database)){
  if(!Array.isArray(group.memberIds)||group.memberIds.length<2||new Set(group.memberIds).size!==group.memberIds.length)continue;
  if(group.memberIds.some(x=>consumed.has(x)||!originals.some(m=>id(m)===x)))continue;
  const summary=summarizeGroup(group,originals);
  if(summary.km===null)continue;
  combined.push({...summary,halfBounds:group.halfBounds,halfBreakdown:group.halfBreakdown,combined:true,name:group.kind==='match'?'Combined Match':'Combined Club Training'});
  group.memberIds.forEach(x=>consumed.add(x));
 }
 return [...originals.filter(m=>!consumed.has(id(m))),...combined];
}
function recordingTimeline(group,matches){
 const segments=group.memberIds.map(x=>{
  const m=matches.find(m=>id(m)===x);
  const start=Date.parse(m?.startDate||'');
  const duration=Number(m?.elapsedMin)*60;
  if(!Number.isFinite(start)||!Number.isFinite(duration)||duration<=0)throw Error('Recording timestamps unavailable. Sync Strava first.');
  return {id:x,start,end:start+duration*1000,duration};
 }).sort((a,b)=>a.start-b.start);
 const origin=segments[0].start;
 let gapSeconds=0;
 for(let i=0;i<segments.length;i++){
  const s=segments[i];s.offset=(s.start-origin)/1000;
  if(i){const gap=(s.start-segments[i-1].end)/1000;if(gap<0)throw Error('Recording times overlap. Review the original activities.');gapSeconds+=gap;}
 }
 return {segments,gapSeconds,elapsedSeconds:(segments.at(-1).end-origin)/1000};
}
function segmentStreams(timeline,streamsById){
 return timeline.segments.map(segment=>{
  const streams=streamsById[segment.id];
  if(!streams||!Array.isArray(streams.time)||!Array.isArray(streams.latlng)||streams.time.length!==streams.latlng.length)throw Error('GPS stream unavailable for recording '+segment.id);
  const points=streams.time.map((t,i)=>({time:segment.offset+Number(t),latlng:streams.latlng[i]})).filter(p=>Number.isFinite(p.time)&&Array.isArray(p.latlng)&&p.latlng.length>=2&&p.latlng.every(Number.isFinite)&&Math.abs(p.latlng[0])<=90&&Math.abs(p.latlng[1])<=180&&p.time>=segment.offset&&p.time<=segment.offset+segment.duration);
  if(points.length<2)throw Error('Insufficient GPS samples for recording '+segment.id);
  return {id:segment.id,points};
 });
}
async function loadCombinedStreams(group,matches,load){
 const timeline=recordingTimeline(group,matches);
 const result={time:[],latlng:[],distance:[],velocity_smooth:[],segmentIds:[]};
 let offset=0;
 for(const segment of timeline.segments){
  const st=await load(segment.id);
  const t=st?.time,d=st?.distance,p=st?.latlng,v=st?.velocity_smooth;
  if(!Array.isArray(t)||!Array.isArray(d)||!Array.isArray(p)||t.length<2||d.length!==t.length||p.length!==t.length)throw Error('Incomplete streams for recording '+segment.id);
  const base=Number(d[0]);
  for(let i=0;i<t.length;i++){
   if(!Number.isFinite(t[i])||!Number.isFinite(d[i])||t[i]<0||t[i]>segment.duration||(i>0&&(t[i]<=t[i-1]||d[i]<d[i-1])))throw Error('Invalid timeline or distance stream for recording '+segment.id);
   result.time.push(segment.offset+t[i]);result.distance.push(offset+d[i]-base);
   result.latlng.push(p[i]);result.velocity_smooth.push(Number.isFinite(v?.[i])?v[i]:null);result.segmentIds.push(segment.id);
  }
  offset+=d.at(-1)-base;
 }
 return result;
}
const api={createGroup,removeGroup,groupForRecording,summarizeGroup,savedGroups,saveGroup,undoGroup,projectSessions,recordingTimeline,segmentStreams,loadCombinedStreams};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.SXIFootballCombination=api;
})(typeof globalThis!=='undefined'?globalThis:this);
