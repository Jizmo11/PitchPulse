/* PitchPulse v8.4 foundation. Additive data only: never modifies pitchpulse_v1 or Strava. */
(()=>{
'use strict';
const KEY='pitchpulse_v84',LEGACY='pitchpulse_v1';
const defaults=()=>({version:1,team:{club:'Mt Barker United',season:'2026 Winter',division:'Division 2A'},fixtures:[],checkins:[],goals:{},assists:{},links:{},achievements:[],notes:{},schedule:[]});
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))||fallback}catch{return fallback}};
let state=Object.assign(defaults(),read(KEY,{}));
const base=()=>read(LEGACY,{runs:[],matches:[],injuries:[],workouts:[],done:{}});
const save=()=>{localStorage.setItem(KEY,JSON.stringify(state));draw();drawSoccerMatch()};
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const recent=(arr,n)=>arr.filter(x=>x.date&&Date.now()-new Date(x.date+'T12:00:00').getTime()<=n*86400000&&new Date(x.date+'T12:00:00').getTime()<=Date.now()+86400000);
const activityName=x=>x.name||x.opponent||'Soccer activity';
const idFor=x=>x.stravaId?'strava:'+x.stravaId:'manual:'+x.date+':'+activityName(x);
const fmt=n=>Number(n||0).toFixed(1);
function fixtureCandidates(f,matches){return matches.filter(m=>m.date===f.date&&(!state.links[f.id]||state.links[f.id]===idFor(m))).map(m=>({m,score:(String(activityName(m)).toLowerCase().includes(f.opponent.toLowerCase())?2:0)+(/round\s*\d+/i.test(activityName(m))&&String(activityName(m)).toLowerCase().includes('round '+f.round)?2:0)})).sort((a,b)=>b.score-a.score)}
function readiness(){const c=state.checkins.find(x=>x.date===today());if(!c)return 'Not checked in';if(+c.pain>=5||+c.fatigue>=4)return 'Consider recovery';if(+c.pain>=3||+c.fatigue>=3||+c.sleep<=2)return 'Take it easier';return 'Feeling ready (self-report)'}
function weekly(){const b=base(),runs=recent(b.runs||[],7),matches=recent(b.matches||[],7);return {runs,matches,km:runs.reduce((n,x)=>n+(+x.km||0),0)+matches.reduce((n,x)=>n+(+x.km||0),0)}}
function card(title,body){return '<article class="card"><h3>'+title+'</h3>'+body+'</article>'}
function draw(){
const root=document.getElementById('v84Root');if(!root)return;
const b=base(),w=weekly(),inj=recent(b.injuries||[],14),up=state.fixtures.filter(x=>x.date>=today()).sort((a,b)=>a.date.localeCompare(b.date)),past=state.fixtures.filter(x=>x.date<today()).sort((a,b)=>b.date.localeCompare(a.date));
const latest=state.checkins.find(x=>x.date===today());
const form='<form id="v84Checkin"><div class="grid"><label>Sleep (1–5)<select name="sleep">'+[1,2,3,4,5].map(n=>'<option '+(latest?.sleep==n?'selected':'')+'>'+n+'</option>').join('')+'</select></label><label>Fatigue (1–5)<select name="fatigue">'+[1,2,3,4,5].map(n=>'<option '+(latest?.fatigue==n?'selected':'')+'>'+n+'</option>').join('')+'</select></label><label>Soreness (0–10)<input type="number" name="pain" min="0" max="10" value="'+(latest?.pain??0)+'" required></label></div><button type="submit">Save check-in</button></form>';
const report='Last 7 days: '+w.runs.length+' runs, '+w.matches.length+' soccer activities, '+fmt(w.km)+' km recorded. '+inj.length+' symptom entries in the last 14 days.';
const selected=(b.matches||[]).find(m=>idFor(m)===state.selectedMatchId);const selectedId=selected?idFor(selected):null;const matchParts=selected?activityName(selected).match(/\bround\s*(\d+)\s+(?:vs\.?|v\.?|versus)\s+(.+?)(?:\s+\d+\s*[-:]\s*\d+\s*[WDL])?\s*$/i):null;const inferredRound=matchParts?matchParts[1]:'';const inferredOpponent=matchParts?matchParts[2].trim():'';const relevantFixtures=selected?state.fixtures.filter(f=>state.links[f.id]===selectedId||(!state.links[f.id]&&f.date===selected.date&&((inferredOpponent&&f.opponent.toLowerCase()===inferredOpponent.toLowerCase())||(inferredRound&&String(f.round)===inferredRound)))):state.fixtures;const fixtureRows=relevantFixtures.slice().sort((a,b)=>a.date.localeCompare(b.date)).map(f=>{const c=fixtureCandidates(f,b.matches||[]);const linked=(b.matches||[]).find(m=>idFor(m)===state.links[f.id]);const manual=state.goals[f.id];const official=f.officialGoals;const conflict=manual!==undefined&&official!==''&&official!==undefined&&Number(manual)!==Number(official);return '<div class="item"><strong>'+esc(f.date)+' · Round '+esc(f.round)+' vs '+esc(f.opponent)+'</strong><div class="muted">'+esc(f.result||'Fixture')+' · '+(linked?'Linked: '+esc(activityName(linked)):'Not linked')+'</div>'+(conflict?'<p class="warn">Goal discrepancy: manual '+esc(manual)+' vs official '+esc(official)+'. Neither has been overwritten.</p>':'')+'<div class="muted">Goals (manual): '+esc(manual??'—')+' · Official: '+esc(official??'—')+' · Assists: '+esc(state.assists[f.id]??'—')+' · Cards: '+esc(f.cards||'—')+'</div><div class="row" style="flex-wrap:wrap"><button class="secondary smallbtn" data-edit="'+esc(f.id)+'">Match stats</button>'+(c.length?'<button class="secondary smallbtn" data-link="'+esc(f.id)+'">Match activity ('+c.length+')</button>':'')+'</div></div>'}).join('');
const selectedFixture=selected&&state.fixtures.find(f=>state.links[f.id]===idFor(selected));
const timeline=[...(b.runs||[]).map(x=>({date:x.date,text:'Run: '+activityName(x)})),...(b.matches||[]).map(x=>({date:x.date,text:'Soccer: '+activityName(x)})),...(b.injuries||[]).map(x=>({date:x.date,text:'Symptom: '+(x.area||'')})),...state.fixtures.map(x=>({date:x.date,text:'Fixture: '+x.opponent}))].filter(x=>x.date).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,20);
root.innerHTML=card('Selected soccer match', '<label>Match selected in Soccer or choose here<select id="v84SelectedMatch"><option value="">All matches / no selection</option>'+(b.matches||[]).map(m=>'<option value="'+esc(idFor(m))+'" '+(state.selectedMatchId===idFor(m)?'selected':'')+'>'+esc(m.date+' · '+activityName(m))+'</option>').join('')+'</select></label>'+(selected?'<p><strong>'+esc(activityName(selected))+'</strong> · '+esc(selected.date)+' · '+fmt(selected.km)+' km · Avg '+fmt(selected.avg)+' km/h · Top '+fmt(selected.top)+' km/h</p><p class="muted">'+(selectedFixture?'Linked fixture: Round '+esc(selectedFixture.round)+' vs '+esc(selectedFixture.opponent):'No linked fixture yet')+'. Dribl automatic sync is not connected yet.</p>':'<p class="muted">Choose a match in Soccer to view its performance here.</p>'))+card('Readiness · '+esc(readiness()),'<p class="muted">Self-reported wellbeing, not medical clearance or an injury prediction.</p>'+form)
+card('Weekly workload & report','<div class="grid"><div class="stat"><strong>'+w.runs.length+'</strong><small>Runs</small></div><div class="stat"><strong>'+w.matches.length+'</strong><small>Soccer sessions</small></div><div class="stat"><strong>'+fmt(w.km)+'</strong><small>Km logged</small></div></div><p>'+esc(report)+'</p><button class="secondary" id="v84Export">Export v8.4 data</button>')
+card('Team & season','<form id="v84Team"><label>Club<input name="club" required value="'+esc(state.team.club)+'"></label><label>Season<input name="season" required value="'+esc(state.team.season)+'"></label><label>Division<input name="division" required value="'+esc(state.team.division)+'"></label><button>Save team selection</button></form><p class="muted">Dribl-ready configuration. Live Dribl access is not connected yet.</p>')
+card('Matchday mode',up.length?'<strong>Next match: '+esc(up[0].date)+' vs '+esc(up[0].opponent)+'</strong><p class="muted">Warm up, check symptoms, hydrate, and record your match reflection afterwards.</p>':'<p class="muted">Your next fixture will appear here.</p>')
+card('Milestones & achievements','<p class="muted">Personal records and season milestones are recorded locally.</p><form id="v84Achievement"><label>Achievement<input name="name" required placeholder="e.g. 5 km personal best"></label><button>Add milestone</button></form>'+state.achievements.slice(-5).reverse().map(x=>'<div class="item">'+esc(x.date)+' · '+esc(x.name)+'</div>').join(''))
+card('Season timeline',timeline.map(x=>'<div class="item"><small>'+esc(x.date)+'</small> · '+esc(x.text)+'</div>').join('')||'<p class="muted">Your existing training and matches will appear here.</p>')
+card('Advanced injury tracking','<p>'+inj.length+' symptom entries in the last 14 days. Continue using the existing Recovery body diagram to record locations and severity. Head injury requires medical assessment.</p>')
+card('Advanced match analytics','<p>'+past.length+' past fixtures recorded in v8.4. Official goals and cards can be stored separately from manual stats; assists remain manual.</p>');
root.querySelectorAll('article.card').forEach(article=>{const heading=article.querySelector(':scope > h3');if(!heading)return;const name=heading.textContent;const details=document.createElement('details');details.className='v84Collapse';details.open=/^(Selected soccer match|Matchday mode)/.test(name);const summary=document.createElement('summary');const titles={'Selected soccer match':'Selected match','Weekly workload & report':'Weekly report','Team & season':'Team & season','Milestones & achievements':'Milestones','Advanced injury tracking':'Injury tracking','Advanced match analytics':'Match analytics'};const icons={'Selected soccer match':'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M8 5v14M16 5v14"/>','Readiness':'<path d="M3 12h4l3-6 4 12 3-6h4"/>','Weekly workload & report':'<path d="M4 19V11M10 19V5M16 19v-9M22 19V8"/>','Team & season':'<path d="M12 2 20 5v7c0 5-3.5 8-8 10-4.5-2-8-5-8-10V5z"/><path d="M8 9h8M8 13h8"/>','Matchday mode':'<circle cx="12" cy="12" r="9"/><path d="m12 7 3 3-1 4h-4l-1-4z"/>','Milestones & achievements':'<path d="M7 3h10v7a5 5 0 0 1-10 0zM7 5H3v3a4 4 0 0 0 4 4M17 5h4v3a4 4 0 0 1-4 4M12 15v5M8 21h8"/>','Season timeline':'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>','Advanced injury tracking':'<rect x="3" y="8" width="18" height="8" rx="3" transform="rotate(-35 12 12)"/><path d="m10 11 4 2m-3-4 4 2"/>','Advanced match analytics':'<path d="M4 19V11M10 19V5M16 19v-9M22 19V8"/>'};const iconKey=Object.keys(icons).find(k=>name===k||name.startsWith(k+' ·'));const iconPath=icons[iconKey]||icons['Season timeline'];const icon='<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="#b7f36b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none;vertical-align:-4px;margin-right:9px">'+iconPath+'</svg>';summary.innerHTML=icon+esc(titles[name]||name);summary.style.cssText='font-weight:700;font-size:1.1em;cursor:pointer;padding:5px 0';details.appendChild(summary);heading.remove();while(article.firstChild)details.appendChild(article.firstChild);article.appendChild(details)});
root.querySelector('#v84Checkin').onsubmit=e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.target));state.checkins=state.checkins.filter(x=>x.date!==today());state.checkins.push({date:today(),sleep:+d.sleep,fatigue:+d.fatigue,pain:+d.pain});save()};
root.querySelector('#v84Team').onsubmit=e=>{e.preventDefault();state.team=Object.fromEntries(new FormData(e.target));save()};

root.querySelector('#v84Achievement').onsubmit=e=>{e.preventDefault();state.achievements.push({date:today(),name:new FormData(e.target).get('name')});save()};
root.querySelectorAll('[data-done]').forEach(el=>el.onclick=()=>{const x=state.schedule.find(x=>x.id===el.dataset.done);if(x){x.done=!x.done;save()}});
root.querySelector('#v84SelectedMatch').onchange=e=>{state.selectedMatchId=e.target.value;save()};
root.querySelector('#v84Export').onclick=()=>{const blob=new Blob([JSON.stringify({v84:state,legacy:base()},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='pitchpulse-backup-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
}

// Match management lives in Soccer; legacy v8.4 fixture IDs and stats are preserved.
function parseMatch(m){
 const match=activityName(m).match(/\bround\s*(\d+)\s+(?:vs\.?|v\.?|versus)\s+(.+?)(?:\s+\d+\s*[-:]\s*\d+\s*[WDL])?\s*$/i);
 return {date:m.date,round:match?match[1]:'',opponent:match?match[2].trim():''};
}
function findFixture(m){
 if(!m)return null;
 const id=idFor(m),p=parseMatch(m);
 return state.fixtures.find(f=>state.links[f.id]===id)
 ||state.fixtures.find(f=>!state.links[f.id]&&f.date===p.date&&((p.round&&String(f.round)===p.round&&p.opponent&&f.opponent.toLowerCase()===p.opponent.toLowerCase())));
}
function drawSoccerMatch(){
 const root=document.getElementById('v84SoccerMatch');if(!root)return;
 const matches=base().matches||[];
 const selected=matches.find(m=>idFor(m)===state.selectedMatchId);
 const fixture=findFixture(selected);
 const visible=(typeof filteredSoccer==='function'?filteredSoccer().map(x=>x.m):matches);const opts=visible.map(m=>'<option value="'+esc(idFor(m))+'" '+(selected&&idFor(selected)===idFor(m)?'selected':'')+'>'+esc(m.date+' · '+activityName(m))+'</option>').join('');
 const manual=fixture?state.goals[fixture.id]:undefined,assists=fixture?state.assists[fixture.id]:undefined;
 const official=fixture?fixture.officialGoals:undefined;
 const discrepancy=manual!==undefined&&official!==undefined&&official!==''&&Number(manual)!==Number(official);
 const p=selected?parseMatch(selected):null;
 const score=fixture?.result||'';
 const recordedScore=(activityName(selected||{}).match(/\b(\d+)\s*[-:]\s*(\d+)\s*[WDL]\b/i)||[]).slice(1).join(' – ');
 const scoreText=score||recordedScore||'Awaiting result';
 const tile=(label,value,unit='')=>'<div class="stat" style="min-width:0"><strong style="font-size:1.35em">'+esc(value)+'</strong><small>'+esc(label)+(unit?' · '+esc(unit):'')+'</small></div>';
 const displayGoals=manual??(official!==undefined&&official!==''?official:'—');
 const stats=selected?'<div style="text-align:center;padding:12px 4px"><div class="muted">'+esc(p?.round?'Round '+p.round+' · ':'')+esc(p?.opponent||activityName(selected))+' · '+esc(selected.date)+'</div><div style="font-size:1.9em;font-weight:800;margin:8px 0">'+esc(scoreText)+'</div><small class="muted">'+(fixture?.result?'Saved match result':'Result not yet verified by Dribl')+'</small></div><h4>My match statistics</h4><div class="grid">'+tile('Goals',displayGoals)+tile('Assists',assists??'—')+tile('Yellow / red cards',fixture?.cards||'—')+'</div><h4>Strava GPS performance</h4><div class="grid">'+tile('Distance',Number(selected.km||0).toFixed(2),'km')+tile('Average speed',Number(selected.avg||0).toFixed(2),'km/h')+tile('Top speed',Number(selected.top||0).toFixed(2),'km/h')+'</div>':'<p class="muted">Select a match to see its combined dashboard.</p>';
 const edit=selected?'<details style="margin-top:12px"><summary style="cursor:pointer;font-weight:700;padding:12px 0">Edit goals & assists</summary><form id="v84SoccerStats"><div class="grid"><label>My goals<input type="number" min="0" step="1" name="goals" value="'+esc(manual??'')+'" placeholder="Not entered"></label><label>My assists<input type="number" min="0" step="1" name="assists" value="'+esc(assists??'')+'" placeholder="Not entered"></label></div><p class="muted">Official goals: '+esc(official??'Not synced')+' · Cards: '+esc(fixture?.cards||'Not synced')+'. Dribl sync is not connected yet.</p>'+(discrepancy?'<p class="warn">Goal discrepancy: manual '+esc(manual)+' vs official '+esc(official)+'. Neither was overwritten.</p>':'')+'<button type="submit">Save match stats</button></form></details>':'';
 const archive=state.fixtures.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(f=>{
  const linked=matches.find(m=>state.links[f.id]===idFor(m));
  return '<div class="item"><strong>'+esc(f.date)+' · Round '+esc(f.round)+' vs '+esc(f.opponent)+'</strong><div class="muted">'+(linked?'Linked: '+esc(activityName(linked)):'Not linked')+' · Goals '+esc(state.goals[f.id]??'—')+' · Assists '+esc(state.assists[f.id]??'—')+'</div><button type="button" class="secondary smallbtn" data-v84remove="'+esc(f.id)+'">Remove fixture</button></div>';
 }).join('');
 const adapter=window.SXIDriblFixtureAdapter;
 const fixtureSamples=adapter?(adapter.fixtures||[adapter.sample]).map(f=>adapter.normalise(f)):[];
 const selectedFixtureId=state.driblPreviewId||'AN06WRnwkd';
 const sample=fixtureSamples.find(f=>f.id===selectedFixtureId)||fixtureSamples[0];
 const linkedSample=sample&&state.fixtures.find(f=>f.id==='dribl:'+sample.id);
 const candidates=sample?adapter.suggestions(sample,matches):[];
 const samplePreview=sample?'<details style="margin:12px 0" open><summary style="cursor:pointer;font-weight:700;padding:10px 0">2024 Dribl match · linking test</summary><label>Verified fixture<select id="sxiDriblFixture">'+fixtureSamples.map(f=>'<option value="'+esc(f.id)+'" '+(f.id===sample.id?'selected':'')+'>'+esc(f.date+' · '+f.home+' vs '+f.away)+'</option>').join('')+'</select></label><p class="muted">Manually verified sample, not a live Dribl sync. '+esc(sample.date)+' · '+esc(sample.home)+' '+esc(sample.homeScore)+'–'+esc(sample.awayScore)+' '+esc(sample.away)+'. '+esc(sample.venue)+'.</p><p class="muted">Jayden Miller: '+esc(sample.playerEvents.map(e=>e.type+' '+e.minute+'′').join(', '))+'. Assists remain manual; other events may be incomplete.</p><p class="muted">'+(linkedSample?'Linked fixture saved.':'No saved link yet.')+' Matching Strava activities on this date: '+candidates.length+'.</p><label>Choose Strava recording<select id="sxiDriblCandidate"><option value="">Select recording to confirm</option>'+candidates.map(c=>'<option value="'+esc(c.activityId)+'" '+(linkedSample&&state.links[linkedSample.id]===c.activityId?'selected':'')+'>'+esc(c.activityName)+' ('+esc(c.activityId)+')</option>').join('')+'</select></label><button type="button" class="secondary" id="sxiDriblConfirm">Confirm match link</button><div id="sxiDriblStatus" class="muted" aria-live="polite"></div></details>':'';
 root.innerHTML='<h3>Selected match · Dribl &amp; statistics</h3>'+samplePreview+'<details style="margin:12px 0"><summary style="cursor:pointer;font-weight:700;padding:10px 0">Discover Dribl fixtures · read only</summary><p class="muted">Mt Barker United · 2026 Winter · Division 2A. Read-only fixture check; no goals, cards or match records are changed.</p><button type="button" class="secondary" id="v84DriblTest">Find fixtures</button><div id="v84DriblResult" class="muted" aria-live="polite"></div></details><label>Soccer match<select id="v84SoccerSelect"><option value="">Select a match</option>'+opts+'</select></label>'+stats+edit+'<details><summary style="cursor:pointer;font-weight:700;padding:12px 0">Manage saved fixtures ('+state.fixtures.length+')</summary><p class="muted">Existing fixtures and statistics are preserved. Remove only unwanted manual fixtures; original Strava activities are never deleted.</p>'+archive+'</details>';

 if(new URLSearchParams(location.search).get('sxidriblpreview')==='1'&&adapter?.runPreview){
  const panel=document.createElement('details');
  const summary=document.createElement('summary');summary.textContent='Temporary fixture matching diagnostic';panel.append(summary);
  const label=document.createElement('label');label.textContent='Canonical fixture snapshot (JSON)';
  const input=document.createElement('textarea');input.rows=4;label.append(input);panel.append(label);
  const button=document.createElement('button');button.type='button';button.textContent='Preview matches';panel.append(button);
  const output=document.createElement('pre');output.style.whiteSpace='pre-wrap';output.setAttribute('aria-live','polite');panel.append(output);
  button.onclick=async()=>{button.disabled=true;output.textContent='Checking…';try{
   const result=await adapter.runPreview(JSON.parse(input.value));
   output.textContent=JSON.stringify(result.proposals,null,2);
  }catch(e){output.textContent=e.message;}finally{button.disabled=false;}};
  const exportButton=document.createElement('button');exportButton.type='button';exportButton.textContent='Export 2026 Strava validation data';panel.append(exportButton);
  exportButton.onclick=async()=>{exportButton.disabled=true;output.textContent='Fetching 2026 football recordings…';try{
   const response=await fetch('/api/dribl/strava-validation-export',{method:'POST',credentials:'same-origin',cache:'no-store'});
   const data=await response.json();if(!response.ok||data.pagination_complete!==true)throw Error(data.error||'Incomplete export');
   const classifications=JSON.parse(localStorage.getItem('sxi_football_classifications_v1')||'{}');
   const exclusions=JSON.parse(localStorage.getItem('sxi_football_exclusions_v1')||'{}');
   const ids=new Set(data.activities.map(a=>'strava:'+a.id));
   data.classifications=Object.fromEntries(Object.entries(classifications).filter(([k,v])=>ids.has(k)&&['match','training'].includes(v)));
   data.exclusions=Object.fromEntries(Object.entries(exclusions).filter(([k,v])=>ids.has(k)&&v===true));
   const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
   const link=document.createElement('a');link.href=url;link.download='sxi-strava-validation-2026.json';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
   output.textContent=data.activities.length+' football recordings exported.';
  }catch(e){output.textContent=e.message;}finally{exportButton.disabled=false;}};
  root.append(panel);
 }
 const fixtureSelector=root.querySelector('#sxiDriblFixture');
 if(fixtureSelector)fixtureSelector.onchange=e=>{state.driblPreviewId=e.target.value;save();};
 const confirmSample=root.querySelector('#sxiDriblConfirm');
 if(confirmSample)confirmSample.onclick=()=>{
  const candidate=root.querySelector('#sxiDriblCandidate')?.value;
  const status=root.querySelector('#sxiDriblStatus');
  if(!candidate||!candidates.some(c=>c.activityId===candidate)){status.textContent='Choose a matching Strava recording first.';return}
  if(!confirm('Link this Dribl fixture to the selected Strava recording? Existing manual goals and assists will be preserved.'))return;
  const fixtureId='dribl:'+sample.id;
  const existing=state.fixtures.find(f=>f.id===fixtureId);
  if(existing&&state.links[fixtureId]&&state.links[fixtureId]!==candidate){status.textContent='A different recording is already linked. Remove the existing fixture before relinking.';return}
  if(state.fixtures.some(f=>f.id!==fixtureId&&state.links[f.id]===candidate)){status.textContent='This Strava recording is already linked to another fixture. No changes made.';return}
  if(!existing)state.fixtures.push({id:fixtureId,date:sample.date,round:sample.round||'',opponent:sample.home.includes('Adelaide Hills')?sample.away:sample.home,result:sample.homeScore+' – '+sample.awayScore,officialGoals:sample.playerEvents.filter(e=>e.player==='Jayden Miller'&&e.type==='goal').length,cards:sample.playerEvents.filter(e=>e.player==='Jayden Miller'&&e.type==='yellow').length?'Yellow '+sample.playerEvents.filter(e=>e.player==='Jayden Miller'&&e.type==='yellow').map(e=>e.minute+'′').join(', '):'',source:'dribl-manual-verified',driblMatchId:sample.id});
  state.links[fixtureId]=candidate;
  state.selectedMatchId=candidate;
  save();
  const activity=matches.find(m=>idFor(m)===candidate);
  if(activity)window.dispatchEvent(new CustomEvent('pitchpulse:soccer-selected',{detail:activity}));
 };
 const driblButton=root.querySelector('#v84DriblTest');
 driblButton.onclick=async()=>{
  const out=root.querySelector('#v84DriblResult');driblButton.disabled=true;out.textContent='Connecting to Dribl…';
  try{
   const response=await fetch('/api/dribl/fixtures',{credentials:'same-origin',cache:'no-store'});
   const data=await response.json();
   if(!response.ok)throw Error(data.error||'Dribl unavailable');
   const fixtures=Array.isArray(data.fixtures)?data.fixtures:[];
   const fields=Object.keys(fixtures[0]||{}).slice(0,20);
   const str=v=>typeof v==='string'||typeof v==='number'?String(v):'';
   const pick=(f,keys)=>{for(const key of keys){const value=f[key];if(value!==null&&value!==undefined&&str(value))return str(value)}return ''};
   const name=(f,side)=>{const value=f[side]||f[side+'_team']||f[side+'Team'];return typeof value==='object'&&value?pick(value,['name','display_name','team_name','title']):str(value)};
   const rows=fixtures.slice(0,30).map((f,i)=>{
    const date=pick(f,['date','match_date','start_date','kick_off','kickoff','scheduled_at']);
    const home=name(f,'home'),away=name(f,'away');
    const round=pick(f,['round','round_name','round_number']);
    const id=pick(f,['id','match_id','fixture_id']);
    return '<div class="item"><strong>'+esc((date||'Date unverified')+' · '+(home&&away?home+' vs '+away:'Fixture '+(i+1)))+'</strong><div class="muted">'+esc((round?'Round '+round+' · ':'')+(id?'Dribl ID '+id:'No ID provided'))+'</div></div>';
   }).join('');
   out.innerHTML='<p class="muted">'+esc(fixtures.length)+' fixtures returned'+(data.more?' (additional pages exist)':'')+'. Showing up to 30 read-only entries. No match links, goals, cards or assists were changed.</p>'+(rows||'<p class="muted">No fixtures returned for the currently configured 2026 Mt Barker competition.</p>')+'<details><summary>Dribl response fields · diagnostics</summary><p class="muted">'+esc(fields.join(', ')||'none')+'</p></details>';
   
  }catch(error){out.textContent='Dribl connection not confirmed: '+error.message;}
  finally{driblButton.disabled=false;}
 };
 root.querySelector('#v84SoccerSelect').onchange=e=>{state.selectedMatchId=e.target.value;save();const m=matches.find(x=>idFor(x)===state.selectedMatchId);window.dispatchEvent(new CustomEvent('pitchpulse:soccer-selected',{detail:m||null}))};
 const form=root.querySelector('#v84SoccerStats');
 if(form)form.onsubmit=e=>{
  e.preventDefault();
  const d=Object.fromEntries(new FormData(form)),p=parseMatch(selected);
  if(!fixture&&(!p.round||!p.opponent))return alert('This activity title does not include a round and opponent. No match statistics were changed.');
  let f=fixture;
  if(!f){f={id:'fixture-'+Date.now()+'-'+Math.random().toString(36).slice(2,6),date:p.date,round:p.round,opponent:p.opponent,officialGoals:'',cards:''};state.fixtures.push(f);}
  state.links[f.id]=idFor(selected);
  if(d.goals==='')delete state.goals[f.id];else state.goals[f.id]=Number(d.goals);
  if(d.assists==='')delete state.assists[f.id];else state.assists[f.id]=Number(d.assists);
  save();
 };
 root.querySelectorAll('[data-v84remove]').forEach(el=>el.onclick=()=>{
  const id=el.dataset.v84remove,f=state.fixtures.find(x=>x.id===id);
  if(!f||!confirm('Remove saved fixture '+f.date+' vs '+f.opponent+' and its v8.4 statistics? Original Strava activity remains unchanged.'))return;
  state.fixtures=state.fixtures.filter(x=>x.id!==id);
  delete state.goals[id];delete state.assists[id];delete state.links[id];save();
 });
}
function init(){const nav=document.getElementById('nav');if(!nav||document.getElementById('v84Tab'))return;const btn=document.createElement('button');btn.id='v84Tab';btn.type='button';btn.textContent='◈ Insights';nav.appendChild(btn);const soccer=document.getElementById('soccer');if(soccer&&!document.getElementById('v84SoccerMatch')){const matchCard=document.createElement('article');matchCard.className='card';matchCard.id='v84SoccerMatch';soccer.insertBefore(matchCard,document.getElementById('sxiFootballGpsPanel')||null)}drawSoccerMatch();const section=document.createElement('section');section.id='v84Insights';section.innerHTML='<div class="card"><h2><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="#b7f36b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-4px;margin-right:9px"><path d="M4 19V11M10 19V5M16 19v-9M22 19V8"/></svg>Insights overview</h2><p class="muted">Performance, readiness and season progress.</p></div><div id="v84Root"><p class="muted">Loading Insights…</p></div>';document.querySelector('main').appendChild(section);btn.onclick=()=>{document.querySelectorAll('section').forEach(s=>s.classList.toggle('active',s===section));document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('active',b===btn));const title=document.getElementById('pageTitle');if(title)title.textContent='Insights';section.style.display='block';try{draw()}catch(error){const target=document.getElementById('v84Root');if(target)target.textContent='Insights could not load: '+error.message;console.error('PitchPulse v8.4 Insights',error)}};nav.addEventListener('click',e=>{const selected=e.target.closest('button');if(selected&&selected!==btn){section.classList.remove('active');section.style.removeProperty('display')}});window.addEventListener('pitchpulse:soccer-selected',e=>{const m=e.detail;if(m){state.selectedMatchId=idFor(m);save()}});// Restore the saved match selection into GPS and breakdown views after page startup.
queueMicrotask(()=>{const selected=(base().matches||[]).find(m=>idFor(m)===state.selectedMatchId);if(selected)window.dispatchEvent(new CustomEvent('pitchpulse:soccer-selected',{detail:selected}));});window.addEventListener('pitchpulse:soccer-filters-changed',drawSoccerMatch);window.addEventListener('storage',e=>{if(e.key===LEGACY||e.key===KEY){if(e.key===KEY)state=Object.assign(defaults(),read(KEY,{}));draw()}})}
document.addEventListener('pitchpulse:match-updated',drawSoccerMatch);if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
;(()=>{function mountDiagnostic(){
 if(new URLSearchParams(location.search).get('sxireviewtest')==='1'&&window.SXIReviewControl&&window.SXILocalReview&&document.getElementById('sxiHistoricReview')&&!document.getElementById('sxiReviewDiagnostic')){
  const host=document.createElement('div');host.className='card';host.id='sxiReviewDiagnostic';
  const title=document.createElement('p');title.textContent='2027 review layout test · simulated recording';host.append(title);
  const status=document.createElement('p');status.className='muted';status.setAttribute('role','status');
  const values=new Map(), storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
  window.SXIReviewControl.mount(host,{needsReview:true,classification:'match',competition:'preseason_friendly',onConfirm:async decision=>{
   window.SXILocalReview.save(storage,{stravaId:1,date:'2027-04-10'},decision);
   status.textContent='Test saved: '+decision.action+(decision.competition?' · '+decision.competition:'')+' (temporary only)';
  }});
  host.append(status);document.getElementById('sxiHistoricReview').before(host);
 }

}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mountDiagnostic);else mountDiagnostic();})();
