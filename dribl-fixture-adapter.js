/* StrideEleven PR91: read-only Dribl fixture adapter.
 * Manual verification fixture only; NOT a live Dribl API response.
 * Never writes Strava data, links, goals, assists, or localStorage.
 */
(function(root){
'use strict';
const sample=Object.freeze({
 source:'dribl-manual-verified',id:'zdBvQPbqPd',date:'2024-04-05',
 home:'Adelaide Hills 2A',away:'Concordia 2A',homeScore:1,awayScore:2,
 venue:'Hawks Nest Pitch 1',season:'2024',division:'CSL Division 2A',
 url:'https://csl.dribl.com/matchcentre?m=zdBvQPbqPd',
 playerEvents:[{player:'Jayden Miller',shirt:11,type:'yellow',minute:5}],
 eventCoverage:'unverified-completeness'
});
const mercedes=Object.freeze({
 source:'dribl-manual-verified',id:'AN06WRnwkd',date:'2024-04-13',
 home:'Mercedes 2A',away:'Adelaide Hills 2A',homeScore:1,awayScore:7,
 venue:'Wita Wirra Park (Park 18)',season:'2024',division:'CSL Division 2A',
 round:'2',kickoff:'15:00',url:'https://csl.dribl.com/matchcentre?m=AN06WRnwkd',
 playerEvents:[{player:'Jayden Miller',shirt:11,type:'goal',minute:31},{player:'Jayden Miller',shirt:11,type:'yellow',minute:41},{player:'Jayden Miller',shirt:11,type:'substitution',minute:90}],
 eventCoverage:'unverified-completeness'
});
function normalise(raw){
 if(!raw||typeof raw!=='object')throw Error('Fixture must be an object');
 const id=String(raw.id||'').trim(),date=String(raw.date||'');
 if(!/^[a-zA-Z0-9_-]{4,80}$/.test(id)||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date)||!Number.isFinite(Date.parse(date+'T12:00:00Z')))throw Error('Invalid fixture identifier or date');
 const home=String(raw.home||'').trim(),away=String(raw.away||'').trim();
 if(!home||!away)throw Error('Both teams required');
 const score=n=>n===null||n===undefined?null:(Number.isInteger(n)&&n>=0?n:(()=>{throw Error('Invalid score')})());
 const events=Array.isArray(raw.playerEvents)?raw.playerEvents.map(e=>({player:String(e.player||''),shirt:Number.isInteger(e.shirt)?e.shirt:null,type:String(e.type||''),minute:Number.isInteger(e.minute)?e.minute:null})):[];
 return {source:String(raw.source||'manual'),id,date,home,away,homeScore:score(raw.homeScore),awayScore:score(raw.awayScore),venue:String(raw.venue||''),season:String(raw.season||''),division:String(raw.division||''),url:String(raw.url||''),playerEvents:events,eventCoverage:String(raw.eventCoverage||'unknown')};
}
function activityId(m){return m&&m.stravaId?'strava:'+m.stravaId:null}
function suggestions(fixture,activities){
 const f=normalise(fixture);
 return (Array.isArray(activities)?activities:[]).filter(m=>m&&m.date===f.date&&activityId(m)).map(m=>({
 fixtureId:f.id,activityId:activityId(m),date:f.date,
 activityName:String(m.name||m.opponent||'Football activity'),
 status:'requires-user-confirmation'
 }));
}

// Session-only snapshot: retain only fields needed for matching.
let latestActivities=null;
function captureActivities(rows){
 if(!Array.isArray(rows))throw Error('Invalid Strava snapshot');
 latestActivities=rows.filter(a=>a&&a.sport_type==='Soccer').map(a=>({id:a.id,sport_type:a.sport_type,start_date:a.start_date,name:typeof a.name==='string'?a.name:null}));
}
function previewPayload(snapshot,activities, classifications, exclusions, savedLinks){
 if(!snapshot||!Array.isArray(snapshot.fixtures)||!Array.isArray(activities))throw Error('Fixture snapshot and Strava sync required');
 const manual=new Set(), links={};
 for(const [key,value] of Object.entries(classifications||{})){
  if(/^strava:[1-9][0-9]*$/.test(key)&&['match','training'].includes(value))manual.add(Number(key.slice(7)));
 }
 for(const [key,value] of Object.entries(exclusions||{})){
  if(/^strava:[1-9][0-9]*$/.test(key)&&value===true)manual.add(Number(key.slice(7)));
 }
 for(const [fixture,activity] of Object.entries(savedLinks||{})){
  if(typeof activity!=='string'||!/^strava:[1-9][0-9]*$/.test(activity))continue;
  const id=activity.slice(7);
  if(Object.hasOwn(links,id))throw Error('Conflicting saved links');
  links[id]=fixture.replace(/^dribl:/,'');
 }
 return {competition:snapshot.competition,season:snapshot.season,team:snapshot.team,year:snapshot.year,
  fixtures:snapshot.fixtures,activities,manual_ids:[...manual],existing_links:links};
}
async function runPreview(snapshot){
 const read=key=>JSON.parse(root.localStorage.getItem(key)||'{}');
 const payload=previewPayload(snapshot,latestActivities,read('sxi_football_classifications_v1'),read('sxi_football_exclusions_v1'),read('pitchpulse_v84').links);
 const response=await root.fetch('/api/dribl/matching-preview',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
 const result=await response.json();
 if(!response.ok||result.read_only!==true||!Array.isArray(result.proposals))throw Error(result.error||'Preview unavailable');
 return result;
}
const api=Object.freeze({captureActivities,previewPayload,runPreview,sample,mercedes,fixtures:Object.freeze([sample,mercedes]),normalise,suggestions});
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.SXIDriblFixtureAdapter=api;
})(typeof window!=='undefined'?window:globalThis);
