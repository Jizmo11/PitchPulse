/* StrideEleven weekly training calendar. Keeps Strava source records untouched. */
(function(){
'use strict';
const days=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const $=id=>document.getElementById(id);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const localDate=d=>{const x=new Date(d);return Number.isNaN(x.getTime())?'':x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
const add=(date,n)=>{const d=new Date(date+'T12:00:00');d.setDate(d.getDate()+n);return localDate(d)};
const monday=()=>{const d=new Date();return add(localDate(d),-((d.getDay()+6)%7))};
const diff=(a,b)=>Math.round((new Date(a+'T12:00:00')-new Date(b+'T12:00:00'))/86400000);
const settings=()=>{if(!db.sxiCalendar||typeof db.sxiCalendar!=='object')db.sxiCalendar={};return db.sxiCalendar};
const config=p=>{const s=settings();if(!s[p.id])s[p.id]={weeks:12,week:1,start:monday(),swaps:{},assignments:{}};return s[p.id]};
const persist=()=>{localStorage.setItem('pitchpulse_v1',JSON.stringify(db));};
const effectiveDay=(t,c)=>{const swaps=c.swaps[c.week]||{};return swaps[t.id]||t.day};
const weekStart=c=>add(c.start,7*(c.week-1));
const runId=(r,i)=>String(r.stravaId||r.strava_id||r.id||'local-'+i+'-'+r.date+'-'+r.km);
const isStrava=r=>r.source!=='Manual'&&(!!(r.stravaId||r.strava_id)||/strava/i.test(String(r.source||'')));
const runs=()=>Array.isArray(db.runs)?db.runs.map((r,i)=>({r,id:runId(r,i),date:localDate(r.date),km:Number(r.km)||0})).filter(x=>isStrava(x.r)&&x.date):[];
const disposition=(c,t)=>c.exceptions?.[c.week]?.[t.id]||'';
const templates=p=>db.trainingTemplates.filter(t=>t.planId===p.id);
const legacyName=n=>String(n||'').trim().toLowerCase().replace(/^(strength|hamstrings) ([ab])$/,'strength $2');
const sameLegacy=(h,t)=>legacyName(h.name)===legacyName(t.name)&&(!h.type||!t.type||h.type===t.type);
const historicalRecords=(p,c)=> (db.trainingCompleted||[]).filter(h=>String(h.week)===String(c.week)&&(h.planId===p.id||(!h.planId&&(db.trainingPlans||[]).filter(plan=>templates(plan).some(t=>sameLegacy(h,t))).length===1&&templates(p).some(t=>sameLegacy(h,t))&&diff(h.date,weekStart(c))>=0&&diff(h.date,weekStart(c))<=6)));
function entries(p,c){
 const base=c.snapshots?.[c.week]||templates(p);
 const items=base.filter(t=>t.type!=='Match'||!t.matchDate||(t.matchDate>=weekStart(c)&&t.matchDate<=add(weekStart(c),6))).filter(t=>{const date=add(weekStart(c),days.indexOf(effectiveDay(t,c)));return (!t.startDate||date>=t.startDate)&&(!t.endDate||date<=t.endDate);}).filter(t=>!t.seasonRange||(add(weekStart(c),days.indexOf(effectiveDay(t,c)))>=t.seasonRange.start&&add(weekStart(c),days.indexOf(effectiveDay(t,c)))<=t.seasonRange.end)).map(t=>({...t,scheduledDay:t.type==='Match'&&t.matchDate?days[diff(t.matchDate,weekStart(c))]:effectiveDay(t,c)}));
 for(const h of historicalRecords(p,c)){
  if(!days.includes(h.day)||!h.name)continue;
  const i=items.findIndex(t=>h.templateId?t.id===h.templateId:sameLegacy(h,t)&&t.scheduledDay===h.day);
  const t={...h,id:h.templateId||'history-'+h.day+'-'+h.name,planId:p.id,scheduledDay:h.day};
  if(i>=0){if(!c.snapshots?.[c.week])items[i]={...items[i],...t,scheduledDay:items[i].scheduledDay};}
  else items.push(t);
 }
 return items.map(t=>({...t,...(c.overrides?.[c.week]?.[t.id]||{})}));
}
function freezePast(p,c){
 c.snapshots ||= {};
 const current=Math.min(c.weeks,Math.max(c.week,1+Math.floor(diff(localDate(new Date()),c.start)/7)));
 for(let w=1;w<current;w++)if(!c.snapshots[w]){
  const view={...c,week:w};
  c.snapshots[w]=entries(p,view).map(t=>({...t,day:t.scheduledDay}));persist();
 }
}
window.sxiFreezeTrainingHistory=()=>{for(const p of db.trainingPlans||[])freezePast(p,config(p));persist();};
const completed=(p,c,t)=>{const key=add(weekStart(c),days.indexOf(t.scheduledDay));return (db.trainingCompleted||[]).some(h=>String(h.templateId)===String(t.id)&&h.planId===p.id&&String(h.week)===String(c.week))|| (db.trainingCompleted||[]).some(h=>!h.templateId&&sameLegacy(h,t)&&h.day===t.scheduledDay&&String(h.week)===String(c.week)&&historicalRecords(p,c).includes(h))};
// Planner completion requires explicit classification, not the legacy display fallback.
const footballSessions=()=>window.SXIFootballCombination?SXIFootballCombination.projectSessions(db,soccerStatsIncluded):(db.matches||[]);
const footballId=m=>String(m.combined?m.id:m.stravaId);
function plannerFootballKind(m){
 if(m?.combined)return m.kind==='match'?'Match':'Soccer';
 if(!m?.stravaId||typeof soccerStatsIncluded!=='function'||!soccerStatsIncluded(m))return null;
 try{const kind=JSON.parse(localStorage.getItem('sxi_football_classifications_v1')||'{}')['strava:'+m.stravaId];return kind==='match'?'Match':kind==='training'?'Soccer':null;}catch{return null;}
}
function matching(p,c){
 const items=entries(p,c),start=weekStart(c),assigned=c.assignments[c.week]||{},out={};
 // Never assign one Strava recording to two scheduled workouts, including other weeks.
 const reserved=new Set();
 for(const z of Object.values(settings()))for(const w of Object.values(z.assignments||{}))for(const v of Object.values(w))if(v.runId)reserved.add(v.runId);
 const available=runs(),used=new Set(reserved);
 for(const t of items.filter(t=>t.type==='Run'&&!disposition(c,t))){
  const saved=assigned[t.id];
  if(saved?.runId){const r=available.find(x=>x.id===saved.runId);if(r){out[t.id]={...saved,date:r.date,km:r.km};used.add(r.id);}continue;}
  const day=add(start,days.indexOf(t.scheduledDay)),minimum=Number(t.km)||0;
  const options=available.filter(x=>!used.has(x.id)&&x.km+1e-8>=minimum&&diff(x.date,day)===0).sort((a,b)=>Math.abs(diff(a.date,day))-Math.abs(diff(b.date,day))||a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
  if(options.length){const x=options[0];out[t.id]={runId:x.id,date:x.date,km:x.km,auto:true};used.add(x.id);}
 }
 const football=footballSessions().filter(m=>plannerFootballKind(m));
 const reservedFootball=new Set();for(const z of Object.values(settings()))for(const w of Object.values(z.assignments||{}))for(const v of Object.values(w))if(v.footballId)reservedFootball.add(String(v.footballId));
 for(const t of items.filter(t=>['Soccer','Match'].includes(t.type)&&!disposition(c,t)&&!completed(p,c,t))){
  const day=add(start,days.indexOf(t.scheduledDay));
  if(day>localDate(new Date()))continue;
  const saved=assigned[t.id];if(saved?.footballId){const m=football.find(m=>footballId(m)===String(saved.footballId)&&localDate(m.date)===day&&plannerFootballKind(m)===t.type);if(m)out[t.id]={...saved,date:day,km:Number(m.km)||0};continue;}
  const recordings=footballSessions().filter(m=>(m.stravaId||m.combined)&&soccerStatsIncluded(m)&&localDate(m.date)===day);
  if(recordings.length!==1)continue;
  const candidates=football.filter(m=>localDate(m.date)===day&&plannerFootballKind(m)===t.type&&!reservedFootball.has(footballId(m))&&!(m.memberIds||[]).some(id=>reservedFootball.has(id)));
  if(candidates.length!==1)continue;
  let competing=0;
  for(const plan of db.trainingPlans){
   const cfg=config(plan),week=1+Math.floor(diff(day,cfg.start)/7);
   if(week<1||week>cfg.weeks)continue;
   const view={...cfg,week};
   competing+=entries(plan,view).filter(x=>['Soccer','Match'].includes(x.type)&&!disposition(view,x)&&add(weekStart(view),days.indexOf(x.scheduledDay))===day).length;
  }
  if(competing!==1)continue;
  const m=candidates[0];
  out[t.id]={footballId:footballId(m),date:day,km:Number(m.km)||0,auto:true};
 }
 return out;
}
const isRest=t=>/^(rest|recovery)$/i.test(String(t.type||''))||(!t.type&&/^(rest|recovery)( day)?$/i.test(String(t.name||'')));
function progress(p,c){const items=entries(p,c),matched=matching(p,c);const required=items.filter(t=>!disposition(c,t)&&!isRest(t));return {items,matched,required,done:required.filter(t=>completed(p,c,t)||matched[t.id]).length};}
function advance(p,c){let changed=false;while(c.week<c.weeks){const q=progress(p,c);if(!q.items.length||q.done<q.required.length||localDate(new Date())<=add(weekStart(c),6))break;c.week++;changed=true;}if(changed)persist();}
const style=document.createElement('style');style.textContent=".sxi-week .sxi-plan-option-cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.sxi-week .sxi-plan-option-cards button{min-height:64px;text-align:left;white-space:normal;display:flex;flex-direction:column;gap:4px;padding:10px}.sxi-plan-option-cards small{font-weight:400;opacity:.8}.sxi-plan-option-cards [data-action=\"delete\"]{grid-column:1/-1;color:#ff9b9b!important;border-color:#a65c5c!important}"+'.sxi-week{display:block;border:1px solid #435247;border-radius:14px;padding:14px;margin:12px 0;background:#202825}.sxi-week h3{margin:0;color:var(--sxi-training,#60A5FA)}.sxi-week-head{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}.sxi-week button{cursor:pointer}.sxi-days{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin-top:12px}.sxi-day{background:#29322e;border:1px solid #49574d;border-radius:12px;padding:12px;min-width:0}.sxi-day.done{border-color:#b7f36b;background:#263c2d}.sxi-day small{display:block;color:#a8b8ae;margin-bottom:6px}.sxi-day button{margin-top:8px;width:100%;text-align:left}.sxi-week .sxi-muted{color:#acb9ae;font-size:.85em}.sxi-week select{max-width:110px}.sxi-week .sxi-extra{margin-top:6px;color:var(--sxi-training,#60A5FA);font-size:.85em}.sxi-week .sxi-actions{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.sxi-week .sxi-actions button{width:auto}.sxi-week progress{width:100%;accent-color:var(--sxi-training,#60A5FA)}.sxi-dragging{opacity:.6;outline:2px solid var(--sxi-training,#60A5FA);touch-action:none}.sxi-drop-target{outline:2px dashed var(--sxi-training,#60A5FA);background:#344b38}.sxi-day [data-drag-template]{touch-action:pan-y}@media(min-width:760px){.sxi-days{grid-template-columns:repeat(4,minmax(0,1fr))}}.sxi-legacy-week-hidden{display:none!important}.sxi-week-head{align-items:flex-start}.sxi-week-head .sxi-actions{margin-top:0}.sxi-week-head .sxi-actions button{padding:8px 10px;font-size:12px}.sxi-week{padding:12px}.sxi-days{gap:8px}.sxi-day{padding:10px}.sxi-day button{padding:9px 8px;font-size:13px;overflow-wrap:anywhere}.sxi-day small{font-size:11px}.sxi-plan-menu{margin-top:14px;border-top:1px solid #435247;padding-top:10px}.sxi-plan-menu summary{cursor:pointer;color:var(--sxi-training,#60A5FA);font-size:13px;list-style:none;display:inline-block;padding:8px 0}.sxi-plan-menu .sxi-actions{margin-top:8px}.sxi-plan-menu .sxi-actions button{font-size:12px}.sxi-drag-help{font-size:11px!important;margin-top:7px}.sxi-week progress{height:8px;margin-top:9px}@media(max-width:380px){.sxi-week-head .sxi-actions{width:100%}.sxi-day{padding:8px}.sxi-day button{font-size:12px}}.sxi-week-navigation{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:12px 0 4px}.sxi-week-navigation button{width:100%;min-width:0;padding:11px 8px;font-size:13px}.sxi-week-head{margin-bottom:6px}.sxi-week .sxi-days{margin-top:12px}.sxi-week .sxi-plan-menu{margin-top:12px}.sxi-week .sxi-day.done{border-color:#b7f36b}.sxi-week .sxi-day button{min-height:40px}';style.textContent += '.sxi-workout-row{display:flex;align-items:center;gap:5px}.sxi-workout-row button:first-child{flex:1;min-width:0}.sxi-workout-row .sxi-more{width:36px;flex:none;text-align:center}.sxi-options-dialog{background:#202825;color:#f4f6f4;border:1px solid #49574d;border-radius:14px;padding:18px;width:min(90vw,360px)}.sxi-options-dialog::backdrop{background:#0009}.sxi-options-dialog button{display:block;width:100%;margin:8px 0;padding:12px;text-align:left}.sxi-week .sxi-day.sxi-today{outline:2px solid var(--sxi-training,#60A5FA);outline-offset:-2px}.sxi-week .sxi-week-navigation{flex-wrap:wrap}';style.textContent += '.sxi-week{background:var(--sxi-card);border-color:var(--sxi-border)}.sxi-day{background:var(--sxi-inner);border-color:var(--sxi-border)}.sxi-week [data-sxi-activity]{border-left:4px solid var(--sxi-training)}.sxi-week [data-sxi-activity=running]{border-left-color:var(--sxi-running)}.sxi-week [data-sxi-activity=recovery]{border-left-color:var(--sxi-recovery)}.sxi-week .sxi-extra{color:var(--sxi-running)}.sxi-week .sxi-muted,.sxi-day small{color:var(--sxi-muted)}';style.textContent += '.sxi-week [data-sxi-activity=football]{border-left-color:var(--sxi-football)}.sxi-plan-icon{width:24px;height:24px;vertical-align:middle;color:var(--sxi-training)}[data-sxi-activity=running] .sxi-plan-icon{color:var(--sxi-running)}[data-sxi-activity=football] .sxi-plan-icon{color:var(--sxi-football)}';style.textContent += '.sxi-plan-selector{display:grid;gap:6px;margin:12px 0}.sxi-plan-selector select{width:100%;max-width:none;background:var(--sxi-inner);color:var(--sxi-text);border-color:var(--sxi-border)}';style.textContent += '.sxi-option-icon{display:inline-flex;vertical-align:middle;margin-right:8px}.sxi-option-icon[data-type=Match] svg{color:var(--sxi-football)}.sxi-option-icon[data-type=Run] svg{color:var(--sxi-running)}.sxi-option-icon[data-type=Rest] svg{color:var(--sxi-neutral)}';style.textContent += '.sxi-week .sxi-planner-session-card{display:flex;align-items:center;gap:10px;min-height:64px;text-align:left;white-space:normal;border:1px solid var(--sxi-border,#49574d);border-radius:12px;padding:12px}.sxi-planner-session-label{flex:1;min-width:0}.sxi-planner-session-label b{display:block;overflow-wrap:anywhere}.sxi-planner-session-label small{margin:4px 0 0}.sxi-planner-session-icon{color:var(--sxi-training,#60a5fa);flex:none}.sxi-planner-session-icon svg{width:28px;height:28px}.sxi-week .sxi-workout-row .sxi-more{min-height:44px}';style.textContent += '.sxi-training-day-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.sxi-training-day-grid button{margin:0;min-height:44px;text-align:center;background:var(--sxi-inner);color:var(--sxi-text);border:1px solid var(--sxi-border)}.sxi-training-day-grid button[aria-pressed=true]{border-color:var(--sxi-training,#60A5FA);box-shadow:inset 0 0 0 1px var(--sxi-training,#60A5FA);color:var(--sxi-text)}.sxi-training-day-grid button[aria-pressed=true]::after{content:" ✓";color:var(--sxi-training,#60A5FA)}';style.textContent += '.sxi-plan-settings{background:var(--sxi-card);color:var(--sxi-text);border-color:var(--sxi-border);max-height:85dvh;overflow:auto}.sxi-plan-settings label{display:grid;gap:6px;margin:12px 0}.sxi-plan-settings input{width:100%;box-sizing:border-box;background:var(--sxi-inner);color:var(--sxi-text);border-color:var(--sxi-border)}.sxi-plan-settings p{color:var(--sxi-muted)}.sxi-plan-settings .sxi-settings-error{color:var(--sxi-text);font-weight:600}.sxi-plan-settings button[data-save=yes]{background:var(--sxi-training,#60A5FA);color:#17221a}.sxi-plan-settings button{text-align:center}';style.textContent += ':root[data-sxi-theme="light"] .sxi-options-dialog{background:var(--sxi-card);color:var(--sxi-text);border-color:var(--sxi-border)}:root[data-sxi-theme="light"] .sxi-week .sxi-day.done{background:var(--sxi-inner);border-color:var(--sxi-football)}:root[data-sxi-theme="light"] .sxi-drop-target{background:var(--sxi-inner)}:root[data-sxi-theme="light"] .sxi-plan-menu{border-color:var(--sxi-border)}:root[data-sxi-theme="light"] .sxi-plan-option-cards [data-action=delete]{color:var(--sxi-text)!important;border-color:var(--sxi-danger)!important}:root[data-sxi-theme="light"] .sxi-week h3,:root[data-sxi-theme="light"] .sxi-plan-menu summary,:root[data-sxi-theme="light"] .sxi-week .sxi-extra{color:var(--sxi-text)}';style.textContent+='\n.sxi-week .sxi-plan-option-cards.sxi-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.sxi-plan-option-cards [data-action=delete]{grid-column:1/-1;color:#ef4444}.sxi-day-strip .sxi-plan-icon{color:inherit}.sxi-selected-day-add{width:100%;margin-top:10px;border-style:dashed}';
document.head.appendChild(style);
let drag=null,holdTimer=null,suppressTapUntil=0;
const km2=n=>(Number(n)||0).toFixed(2);
const auDate=value=>{const m=String(value||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);return m?m[3]+'/'+m[2]+'/'+m[1]:String(value||'')};
const shortDate=value=>{const m=String(value||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);return m?m[3]+'/'+m[2]:String(value||'')};
const viewedWeeks=new Map();
let selectedPlanId=null;
const sxiSelectedDays=new Map();
function render(){
 const root=$('v8TrainingSchedule');if(!root)return;
 if(!Array.isArray(db.trainingPlans)||!db.trainingPlans.length){root.innerHTML='<p class="muted">No training plans found. Your saved data has not been changed.</p>';return;}
 const weekSelect=$('week');if(weekSelect){weekSelect.closest('.card')?.querySelector('label[for="week"]')?.classList.add('hidden');weekSelect.classList.add('hidden');weekSelect.closest('.card')?.classList.add('sxi-legacy-week-hidden');}
 const plans=db.trainingPlans;
 const today=localDate(new Date());
 const activePlans=plans.filter(p=>{const c=config(p);return today>=c.start&&today<=add(c.start,c.weeks*7-1);});
 for(const plan of plans){const cfg=config(plan);if(today>=cfg.start){freezePast(plan,cfg);advance(plan,cfg);}}
 const automaticPlan=activePlans.slice().sort((a,b)=>config(b).start.localeCompare(config(a).start))[0]||plans.filter(p=>config(p).start>today).sort((a,b)=>config(a).start.localeCompare(config(b).start))[0]||plans.slice().sort((a,b)=>config(b).start.localeCompare(config(a).start))[0];
 const selectedPlan=plans.find(p=>p.id===selectedPlanId)||automaticPlan;
 const selector='<div class="sxi-plan-selector"><strong>Training plans</strong><div class="sxi-plan-cards" style="display:flex;gap:8px;overflow-x:auto;padding:4px 0">'+plans.map(p=>{const c=config(p),end=add(c.start,c.weeks*7-1),status=today<c.start?'Upcoming':today>end?'Past':'Current',chosen=p.id===selectedPlan.id;return '<button class="secondary" style="flex:0 0 160px;text-align:left;white-space:normal;border:1px solid '+(chosen?'#60a5fa':'var(--border,#46524b)')+';'+(chosen?'background:rgba(96,165,250,.12);':'')+'" aria-pressed="'+chosen+'" data-action="select-plan" data-plan="'+esc(p.id)+'"><b>'+esc(p.name)+'</b><br><small>'+status+' · Week '+c.week+'/'+c.weeks+'</small></button>';}).join('')+'</div></div>';
 root.innerHTML=selector+[selectedPlan].map(p=>{
 const active=config(p);const selected=viewedWeeks.get(p.id);const c=selected===undefined?active:{...active,week:Math.max(1,Math.min(active.weeks,selected))};const q=progress(p,c),start=weekStart(c),extras=c.assignments[c.week]||{};
 const dayKey=String(p.id)+':'+c.week;
 const selectedDay=sxiSelectedDays.get(dayKey)??Math.max(0,days.findIndex((_,i)=>add(start,i)===today));
 const dayStrip='<div class="sxi-day-strip" style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;margin:12px 0">'+days.map((day,i)=>{const items=q.items.filter(t=>t.scheduledDay===day&&!disposition(c,t)&&!isRest(t)),done=items.length>0&&items.every(t=>completed(p,c,t)||q.matched[t.id]);const type=items[0]?.type||'Rest',color=({Soccer:'#60A5FA',Run:'#F472B6',Match:'#B7F36B',Recovery:'#2DD4BF',Rest:'#9CA3AF'})[type]||'#60A5FA';return '<button class="secondary smallbtn sxi-day" data-action="select-day" data-day="'+i+'" data-drop-day="'+day+'" data-plan="'+esc(p.id)+'" aria-pressed="'+(i===selectedDay)+'" style="min-width:0;padding:6px 2px;display:flex;flex-direction:column;align-items:center;gap:4px;border:1px solid '+(i===selectedDay?'#60A5FA':'var(--border,#46524b)')+';color:'+color+'"><small>'+day.slice(0,3)+'</small><span>'+esc(shortDate(add(start,i)))+'</span>'+sxiPlanIcon(type)+'<small>'+(done?'✓':items.length>1?items.length:'&nbsp;')+'</small></button>';}).join('')+'</div>';
 const weeklyList='<details class="sxi-weekly-list"><summary>Weekly sessions</summary><div style="display:grid;gap:6px;margin-top:8px">'+days.map((day,i)=>{const items=q.items.filter(t=>t.scheduledDay===day);return '<button class="secondary" data-action="select-day" data-day="'+i+'" data-plan="'+esc(p.id)+'" style="text-align:left;white-space:normal"><b>'+day.slice(0,3)+'</b> · '+(items.length?items.map(t=>esc(disposition(c,t)?'Rest':t.name)+(completed(p,c,t)||q.matched[t.id]?' ✓':'')).join(' / '):'Rest day')+'</button>';}).join('')+'</div></details>';
 const percent=q.required.length?Math.round(100*q.done/q.required.length):0;
 return '<section class="sxi-week"><div class="sxi-week-metrics" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:12px 0">'+[['Week',c.week+'/'+c.weeks],['Completed',q.done+'/'+q.required.length],['Progress',percent+'%']].map(([label,value])=>'<div style="background:var(--inner,#303a35);border-radius:12px;padding:12px 6px;text-align:center"><small>'+label+'</small><div style="font-size:1.3rem;font-weight:700;color:var(--text,#f1f5f2)">'+value+'</div></div>').join('')+'</div><div class="sxi-week-head"><div><h3>'+esc(p.name)+'</h3><span class="sxi-muted">'+esc(auDate(start))+' – '+esc(auDate(add(start,6)))+'</span></div></div><div class="sxi-week-navigation"><button class="secondary smallbtn" data-action="previous" data-plan="'+esc(p.id)+'">‹ Previous week</button><button class="secondary smallbtn" data-action="next" data-plan="'+esc(p.id)+'">Next week ›</button>'+(c.week!==active.week?'<button class="secondary smallbtn" data-action="current" data-plan="'+esc(p.id)+'">Return to current week</button>':'')+'</div>'+dayStrip+'<div class="sxi-days sxi-selected-day" style="display:block">'+days.map((day,di)=>{if(di!==selectedDay)return '';
 const ts=q.items.filter(t=>t.scheduledDay===day),extra=Object.values(extras).filter(a=>a.extraDay===day),dayDone=ts.some(t=>!isRest(t)&&!disposition(c,t))&&ts.filter(t=>!isRest(t)&&!disposition(c,t)).every(t=>completed(p,c,t)||q.matched[t.id]);
 return '<div class="sxi-day '+(dayDone?'done':'')+(add(start,di)===localDate(new Date())?' sxi-today':'')+'" data-drop-day="'+day+'" data-plan="'+esc(p.id)+'"><small>'+day.toUpperCase()+' · '+esc(shortDate(add(start,di)))+'</small>'+(ts.length?ts.map(t=>{const done=completed(p,c,t)||q.matched[t.id];const exception=disposition(c,t);const idx=db.trainingTemplates.findIndex(x=>x.id===t.id);if(exception||isRest(t))return '<div class="sxi-workout-row"><button class="secondary smallbtn" disabled>'+ (exception==='skip'?'Skipped':'Rest day')+'</button><button class="secondary smallbtn sxi-more" aria-label="Workout options" data-action="options" data-template="'+esc(t.id)+'" data-plan="'+esc(p.id)+'">⋯</button></div><div class="sxi-muted">'+(exception&&!isRest(t)?'Replaces '+esc(t.name):'Scheduled rest')+'</div>';return '<div class="sxi-workout-row"><button class="secondary sxi-planner-session-card" data-sxi-activity="'+(t.type==='Run'?'running':t.type==='Recovery'?'recovery':t.type==='Match'?'football':'training')+'" data-action="open" data-index="'+idx+'" data-drag-template="'+esc(t.id)+'" data-plan="'+esc(p.id)+'">'+'<span class="sxi-planner-session-icon">'+sxiPlanIcon(t.type)+'</span><span class="sxi-planner-session-label"><b>'+esc(t.name)+'</b><small>'+esc(t.type==='Soccer'?'Club Training':t.type==='Match'?'Game day':t.type)+(done?' · Completed':'')+'</small></span><span aria-hidden="true">›</span></button>'+(!completed(p,c,t)?'<button class="secondary smallbtn sxi-more" aria-label="Workout options" data-action="options" data-template="'+esc(t.id)+'" data-index="'+idx+'" data-plan="'+esc(p.id)+'">⋯</button>':'')+'</div>'+(t.type==='Run'?'<div class="sxi-muted">≥ '+esc(t.km||'0')+' km</div>':'')+(q.matched[t.id]?'<div class="sxi-extra">Strava '+km2(q.matched[t.id].km)+' km'+(q.matched[t.id].auto?' · Auto':' · Assigned')+'</div>':'')}).join(''):'<div class="sxi-workout-row"><button class="secondary smallbtn" disabled>'+sxiPlanIcon('Rest')+'Rest day</button></div>')+extra.map(a=>'<div class="sxi-extra">+ Recovery run · '+km2(a.km)+' km</div>').join('')+'<button class="secondary sxi-selected-day-add" data-action="add" data-plan="'+esc(p.id)+'">+ Add session</button></div>'
 }).join('')+'</div>'+weeklyList+'<details class="sxi-plan-menu"><summary>Plan options ···</summary><div class="sxi-actions sxi-plan-option-cards"><button class="secondary smallbtn" data-action="duration" data-plan="'+esc(p.id)+'"><b>Plan length</b><small>Change number of weeks</small></button><button class="secondary smallbtn" data-action="dates" data-plan="'+esc(p.id)+'"><b>Plan dates</b><small>Adjust plan start</small></button><button class="secondary smallbtn" data-action="season-training" data-plan="'+esc(p.id)+'"><b>Schedule Club Training</b><small>Set recurring club sessions</small></button><button class="secondary smallbtn" data-action="edit-week" data-plan="'+esc(p.id)+'"><b>Edit weekly plan</b><small>Manage sessions across all days</small></button><button class="secondary smallbtn" data-action="import-fixtures" data-plan="'+esc(p.id)+'"><b>Import fixtures</b><small>Import or update Dribl schedule</small></button><button class="secondary smallbtn" data-action="unmatched" data-plan="'+esc(p.id)+'"><b>Unscheduled Strava runs</b><small>Review imported runs</small></button><button class="secondary smallbtn" data-action="rename" data-plan="'+esc(p.id)+'"><b>Rename</b><small>Change plan name</small></button><button class="secondary smallbtn" data-action="delete" data-plan="'+esc(p.id)+'"><b>Delete plan</b><small>Remove this plan</small></button></div></details></section>';
 }).join('')||'<p class="muted">Create a workout to begin a training plan.</p>';
}
function sxiPlanIcon(type){const icons={"Strength":["0 0 48 48","M9 10H16V38H9ZM32 10H39V38H32ZM9 16H5V32H9M39 16H43V32H39M16 21H32M16 27H32M2 24H5M43 24H46"],"Run":["-8 0 76 48","M17 9Q21 8 24 14Q29 20 35 13Q38 11 41 18Q45 26 55 28Q62 30 59 35Q54 40 40 38L19 34Q12 33 13 27ZM13 27Q23 32 40 33Q53 36 60 31M30 19L37 16M35 23L42 20M-2 10H7M-6 17H5M-3 24H4"],"Soccer":["0 0 32 32","M22 3V28M17 29H28M22 4L30 7L22 11M4 26L9 12H12L17 26ZM2 28H19M7 18H14M5 23H16"],"Match":["0 0 48 48","M24 4A20 20 0 1 0 24 44A20 20 0 1 0 24 4ZM24 15L33 21L30 31H18L15 21ZM18 5L24 9L30 5M24 9V15M5 17L11 16L15 21M11 16L9 30L4 26M43 17L37 16L33 21M37 16L39 30L44 26M18 31L13 38L16 42M30 31L35 38L32 42M13 38L8 36M35 38L40 36"]};icons.Rest=["0 0 32 32","M25 22A12 12 0 0 1 10 5A12 12 0 1 0 25 22Z"];const icon=Object.hasOwn(icons,type)?icons[type]:null;return icon?'<svg class="sxi-plan-icon" viewBox="'+icon[0]+'" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icon[1]+'"/></svg> ':'';}
function openPlannerFootball(id){if(String(id).startsWith('football-group:')){if(typeof v82Navigate==='function')v82Navigate('soccer');if(typeof sxiSelectCombined==='function')sxiSelectCombined(id);return;}const i=db.matches.findIndex(m=>String(m.stravaId)===String(id));if(i<0)return;if(typeof v82Navigate==='function')v82Navigate('soccer');if(typeof v7SelectHistory==='function')v7SelectHistory('soccer',i);}
function sxiStravaHistory(){
 const history=$('v8CompletedHistory');if(!history)return;
 const records=[],seenRuns=new Set(),seenFootball=new Set();
 for(const p of db.trainingPlans||[]){
  const c=config(p),original=c.week;
  try{
   for(let week=1;week<=c.weeks;week++){
    c.week=week;const matched=matching(p,c);
    for(const t of entries(p,c)){
     const f=matched[t.id];if(f?.footballId){if(!seenFootball.has(f.footballId)){seenFootball.add(f.footballId);records.push({footballId:f.footballId,templateId:t.id,planId:p.id,name:t.name,date:f.date,km:f.km,week,type:t.type,scheduledDate:add(weekStart(c),days.indexOf(t.scheduledDay)),source:'football'});}continue;}
     if(t.type!=='Run')continue;
     const m=matched[t.id];if(!m||seenRuns.has(m.runId))continue;
     const r=runs().find(x=>x.id===m.runId);if(!r)continue;
     seenRuns.add(m.runId);
     records.push({id:r.id,templateId:t.id,planId:p.id,name:t.name,date:r.date,km:r.km,min:Number(r.r.min)||0,week,scheduledDate:add(weekStart(c),days.indexOf(t.scheduledDay)),source:'strava'});
    }
   }
  }finally{c.week=original;}
 }
 const snapshots=(db.trainingCompleted||[]).map((c,i)=>({date:String(c.date||'').slice(0,10),name:c.name,week:c.week,planId:c.planId,templateId:c.templateId,type:c.type,exercises:c.exercises?.length||0,sort:i,source:'snapshot'}));
 const consumed=new Set();
 // Merge by workout identity, plan and week. Legacy completions may lack template IDs.
 const merged=records.map(r=>{
  const i=snapshots.findIndex((x,j)=>!consumed.has(j)&&String(x.week)===String(r.week)&&(
   (x.templateId&&String(x.templateId)===String(r.templateId)&&(!x.planId||String(x.planId)===String(r.planId)))||
   (!x.templateId&&x.name===r.name&&(!x.planId||String(x.planId)===String(r.planId))&&x.date&&Math.abs(diff(x.date,r.scheduledDate))<=1)
  ));
  if(i>=0)consumed.add(i);
  return r;
 });
 snapshots.forEach((x,i)=>{if(!consumed.has(i))merged.push(x);});
 merged.sort((a,b)=>b.date.localeCompare(a.date)||(a.source==='strava'?1:-1));
 history.innerHTML=merged.map(x=>'<div class="item"><b>'+esc(x.name||'Session')+'</b><br><span class="muted">'+esc(auDate(x.date))+' · Week '+esc(x.week)+' · '+(x.source==='football'?(x.type==='Match'?'Match':'Club Training')+' · '+km2(x.km)+' km · Strava':x.source==='strava'?'Run · '+km2(x.km)+' km · '+(Number(x.min)||0).toFixed(1)+' min · Strava':esc(x.type||'Workout')+(x.exercises?' · '+x.exercises+' exercises':''))+'</span>'+(x.footballId?'<button class="secondary smallbtn" data-sxi-football-link="'+esc(x.footballId)+'">View activity</button>':'')+'</div>').join('')||'<p class="muted">No completed sessions yet.</p>';
}
function unassigned(p,c){
 const matched=matching(p,c),used=new Set(Object.values(matched).map(x=>x.runId));
 const s=settings();for(const z of Object.values(s))for(const w of Object.values(z.assignments||{}))for(const a of Object.values(w))if(a.runId)used.add(a.runId);
 return runs().filter(x=>!used.has(x.id)&&Math.abs(diff(x.date,weekStart(c)))<=8&&diff(x.date,weekStart(c))>=-1);
}
async function assign(p,c){
 const originalWeek=c.week;
 const rr=unassigned(p,c);if(!rr.length){SXIDialog.notify('No unmatched Strava runs near this training week.');return;}
 const text=rr.map((x,i)=>(i+1)+'. '+x.date+' · '+x.km+' km').join('\n');
 const n=Number(await SXIDialog.open({title:'Choose unmatched run',message:text,label:'Run number',input:'',confirmLabel:'Continue'}));if(!Number.isInteger(n)||n<1||n>rr.length)return;
 const x=rr[n-1],items=entries(p,c),targets=items.filter(t=>t.type==='Run'&&!disposition(c,t)&&!completed(p,c,t)&&!matching(p,c)[t.id]&&x.km+1e-8>=Number(t.km||0));
 const options=['Leave unassigned',...targets.map(t=>'Complete '+t.scheduledDay+' · '+t.name),...days.filter(d=>!items.some(t=>t.scheduledDay===d)).map(d=>'Extra recovery run on '+d)];
 const pick=Number(await SXIDialog.open({title:'Assign '+x.km+' km run',message:options.map((s,i)=>i+'. '+s).join('\n'),label:'Option number',input:'',confirmLabel:'Assign run'}));
 if(!Number.isInteger(pick)||pick<1||pick>=options.length||c.week!==originalWeek||!unassigned(p,c).some(run=>run.id===x.id))return;
 c.assignments[c.week] ||= {};
 if(pick<=targets.length){const t=targets[pick-1];c.assignments[c.week][t.id]={runId:x.id,date:x.date,km:x.km};}
 else{const day=days.filter(d=>!items.some(t=>t.scheduledDay===d))[pick-targets.length-1];c.assignments[c.week]['extra-'+x.id]={runId:x.id,date:x.date,km:x.km,extraDay:day};}
 persist();render();
}

// Touch and pointer drag: long hold to pick up; ordinary taps still open workouts.
function clearDrag(){clearTimeout(holdTimer);holdTimer=null;document.querySelectorAll('.sxi-drop-target,.sxi-dragging').forEach(el=>el.classList.remove('sxi-drop-target','sxi-dragging'));drag=null;}
document.addEventListener('pointerdown',e=>{
 const btn=e.target.closest('#v8TrainingSchedule [data-drag-template]');if(!btn||e.button!==0)return;
 const p=db.trainingPlans.find(x=>x.id===btn.dataset.plan);if(!p)return;
 const c=config(p);if((viewedWeeks.get(p.id)??c.week)!==c.week)return;const t=entries(p,c).find(x=>String(x.id)===btn.dataset.dragTemplate);
 if(!t||disposition(c,t)||completed(p,c,t)||matching(p,c)[t.id])return;
 const x=e.clientX,y=e.clientY;
 holdTimer=setTimeout(()=>{drag={pointer:e.pointerId,plan:p.id,template:t.id,from:t.scheduledDay};btn.classList.add('sxi-dragging');suppressTapUntil=Date.now()+1200;navigator.vibrate?.(25);},450);
 const cancel=ev=>{if(!drag&&Math.hypot(ev.clientX-x,ev.clientY-y)>12){clearTimeout(holdTimer);holdTimer=null;}};
 const move=ev=>{if(ev.pointerId!==e.pointerId)return;cancel(ev);if(!drag)return;document.querySelectorAll('.sxi-drop-target').forEach(el=>el.classList.remove('sxi-drop-target'));const target=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('.sxi-day[data-drop-day]');if(target?.dataset.plan===drag.plan)target.classList.add('sxi-drop-target');};
 const finish=ev=>{if(ev.pointerId!==e.pointerId)return;document.removeEventListener('pointermove',move);document.removeEventListener('pointerup',finish);document.removeEventListener('pointercancel',finish);const active=drag;if(active&&ev.type==='pointerup'){const target=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('.sxi-day[data-drop-day]');if(target?.dataset.plan===active.plan&&target.dataset.dropDay!==active.from){const plan=db.trainingPlans.find(p=>p.id===active.plan),cfg=config(plan),items=entries(plan,cfg),dest=target.dataset.dropDay;const moving=items.find(t=>String(t.id)===active.template);const other=items.filter(t=>t.scheduledDay===dest&&t.id!==moving.id&&!disposition(cfg,t)&&!completed(plan,cfg,t)&&!matching(plan,cfg)[t.id]);if(moving){const swaps=cfg.swaps[cfg.week]||{};swaps[moving.id]=dest;for(const t of other)swaps[t.id]=active.from;cfg.swaps[cfg.week]=swaps;persist();}}}clearDrag();if(active)render();};
 document.addEventListener('pointermove',move);document.addEventListener('pointerup',finish);document.addEventListener('pointercancel',finish);
},{passive:true});
document.addEventListener('change',e=>{if(e.target.id==='sxi-plan-select'){selectedPlanId=db.trainingPlans.find(p=>String(p.id)===e.target.value)?.id??null;safeRender();}});
document.addEventListener('click',e=>{
 const link=e.target.closest('[data-sxi-football-link]');if(link){openPlannerFootball(link.dataset.sxiFootballLink);return;}
 const btn=e.target.closest('#v8TrainingSchedule button[data-action]');if(!btn)return;
 const action=btn.dataset.action,p=db.trainingPlans.find(x=>x.id===btn.dataset.plan);if(action==='open'){if(Date.now()<suppressTapUntil)return;if(p){const cfg=config(p),view={...cfg,week:viewedWeeks.get(p.id)??cfg.week};const linked=matching(p,view)[btn.dataset.dragTemplate];if(linked?.footballId){openPlannerFootball(linked.footballId);return;}}if(p&&(viewedWeeks.get(p.id)??config(p).week)!==config(p).week){SXIDialog.notify('Return to current week to start a workout.');return;}if(p){const cfg=config(p);const t=entries(p,cfg).find(x=>String(x.id)===btn.dataset.dragTemplate);if(t&&['Soccer','Match'].includes(t.type)&&!(t.exercises||[]).length){const week=cfg.week,date=add(weekStart(cfg),days.indexOf(t.scheduledDay));if(completed(p,cfg,t)||matching(p,cfg)[t.id]||disposition(cfg,t))return;if(date>localDate(new Date())){SXIDialog.notify('This session is scheduled for '+auDate(date)+'.');return;}window.sxiPreviewWorkout?.(Number(btn.dataset.index),{...t,day:t.scheduledDay},{week,date,override:!!cfg.overrides?.[week]?.[t.id],canComplete:()=>{const view={...config(p),week};const current=entries(p,view).find(x=>x.id===t.id);return !!current&&current.type===t.type&&current.scheduledDay===t.scheduledDay&&!completed(p,view,current)&&!matching(p,view)[t.id]&&!disposition(view,current);}});return;}if(t&&cfg.overrides?.[cfg.week]?.[t.id]){SXIDialog.notify('Use session options to link an existing run.');return;}}if(Number(btn.dataset.index)<0)return;window.sxiPreviewWorkout?.(Number(btn.dataset.index));return;}if(!p)return;
 if(action==='select-day'){const cfg=config(p),week=viewedWeeks.get(p.id)??cfg.week;sxiSelectedDays.set(String(p.id)+':'+week,Number(btn.dataset.day));render();return;}
 if(action==='select-plan'){selectedPlanId=p.id;safeRender();return;}
 const c=config(p);
 if(action==='options'||action==='undo'){
 const week=viewedWeeks.get(p.id)??c.week,view={...c,week};
 const t=entries(p,view).find(x=>String(x.id)===btn.dataset.template);
 if(!t)return;
 const apply=(pick,day)=>{c.exceptions ||= {};c.exceptions[week] ||= {};
 if(pick==='undo')delete c.exceptions[week][t.id];
 else if(pick==='move'){c.swaps[week] ||= {};c.swaps[week][t.id]=day;}
 else c.exceptions[week][t.id]=pick;
 persist();safeRender();};
 if(action==='undo'){apply('undo');return;}
 if(completed(p,view,t)&&!disposition(view,t)&&!isRest(t))return;
 const dialog=document.createElement('dialog');dialog.className='sxi-options-dialog';
 dialog.innerHTML=disposition(view,t)?'<h3>'+ (disposition(view,t)==='skip'?'Skipped':'Rest day')+'</h3><p>Replaces '+esc(t.name)+' · Week '+week+' only</p><button data-pick="undo">Undo</button><button data-pick="cancel">Cancel</button>':'<h3>'+esc(t.name)+'</h3><button data-pick="swap">Swap session</button>'+(view.overrides?.[week]?.[t.id]?'<button data-pick="restore-type">Restore original session</button>':'')+''+(t.type==='Run'?'<button data-pick="link">Link existing Strava activity</button>':['Soccer','Match'].includes(t.type)?'<button data-pick="link-football">Link Strava activity</button>':'')+(week<c.week&&!isRest(t)&&!matching(p,view)[t.id]?'<button data-pick="complete-history">Mark as completed</button>':'')+'<button data-pick="move">Reschedule workout</button><button data-pick="skip">Skip this week</button><button data-pick="cancel">Cancel</button>';
 document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 dialog.addEventListener('click',async ev=>{const pick=ev.target.closest('button')?.dataset.pick;if(!pick)return;if(pick==='swap'){
 if(completed(p,view,t)||matching(p,view)[t.id]||disposition(view,t))return;
 dialog.innerHTML='<h3>Swap session</h3><p>Week '+week+' only</p>'+[['change','Run','Run'],['football-training','Soccer','Club Training'],['football-match','Match','Match'],['recovery','Rest','Rest']].map(([pick,type,label])=>'<button data-pick="'+pick+'"><span class="sxi-option-icon" data-type="'+type+'">'+sxiPlanIcon(type)+'</span>'+label+'</button>').join('')+'<button data-pick="cancel">Cancel</button>';return;
 }if(pick==='complete-history'){
 if(week>=c.week||completed(p,view,t)||matching(p,view)[t.id]||disposition(view,t))return;
 if(!await SXIDialog.open({title:'Mark session completed?',message:'Confirm this workout was actually completed. No exercise results will be invented.',confirmLabel:'Mark complete'}))return;if(completed(p,view,t)||matching(p,view)[t.id]||disposition(view,t))return;
 db.trainingCompleted ||= [];db.trainingCompleted.push({planId:p.id,templateId:t.id,week,date:add(weekStart(view),days.indexOf(t.scheduledDay)),day:t.scheduledDay,name:t.name,type:t.type,manual:true});persist();safeRender();dialog.close();return;
 }if(['football-training','football-match','recovery'].includes(pick)){
 const label=pick==='football-training'?'Club Training':pick==='football-match'?'Match':'Rest';
 dialog.innerHTML='<h3>Confirm swap</h3><p>'+esc(t.name)+' → '+label+'</p><p>'+esc(t.scheduledDay)+' · Week '+week+'</p><button data-pick="confirm-'+pick+'">Confirm swap</button><button data-pick="cancel">Cancel</button>';return;
 }if(pick==='confirm-recovery'){if(!completed(p,view,t)&&!matching(p,view)[t.id]&&!disposition(view,t))apply('recovery');dialog.close();return;}
 if(['confirm-football-training','confirm-football-match','restore-type'].includes(pick)){
 if(completed(p,view,t)||matching(p,view)[t.id]||disposition(view,t))return;
 c.overrides ||= {};c.overrides[week] ||= {};
 if(pick==='restore-type')delete c.overrides[week][t.id];
 else c.overrides[week][t.id]={type:pick==='confirm-football-match'?'Match':'Soccer',name:pick==='confirm-football-match'?'Match':'Club Training',km:'',target:'',exercises:[]};
 persist();safeRender();dialog.close();return;
 }if(pick==='change'){
 dialog.innerHTML='<h3>Swap to Run · Week '+week+'</h3><label>Workout name <input id="sxi-run-name" value="Run"></label><label>Planned distance (km) <input id="sxi-run-km" type="number" min="0.1" step="0.1" value="'+esc(Number(t.km)||5)+'"></label><button data-pick="save-run">Confirm swap</button><button data-pick="cancel">Cancel</button>';return;
 }if(pick==='save-run'){
 const km=Number(dialog.querySelector('#sxi-run-km').value),name=dialog.querySelector('#sxi-run-name').value.trim();
 if(!name||!Number.isFinite(km)||km<=0)return;
 c.overrides ||= {};c.overrides[week] ||= {};c.overrides[week][t.id]={type:'Run',name,km};
 persist();safeRender();dialog.close();return;
 }if(pick==='link-football'||pick==='save-football-link'){
 const date=add(weekStart(view),days.indexOf(t.scheduledDay)),used=new Set();
 for(const plan of db.trainingPlans){const cfg=config(plan);for(let w=1;w<=cfg.weeks;w++){for(const [id,m] of Object.entries(matching(plan,{...cfg,week:w})))if(m.footballId&&!(plan.id===p.id&&w===week&&id===String(t.id)))used.add(String(m.footballId));for(const [id,m] of Object.entries(cfg.assignments[w]||{}))if(m.footballId&&!(plan.id===p.id&&w===week&&id===String(t.id)))used.add(String(m.footballId));}}
 const candidates=db.matches.filter(m=>plannerFootballKind(m)===t.type&&localDate(m.date)===date&&!used.has(String(m.stravaId)));
 if(pick==='link-football'){dialog.innerHTML='<h3>Link Strava activity</h3>'+(candidates.length?candidates.map(m=>'<button data-pick="save-football-link" data-id="'+esc(m.stravaId)+'">'+esc(m.name)+' · '+km2(m.km)+' km</button>').join(''):'<p>No eligible recordings. Check classification in Football.</p>')+'<button data-pick="cancel">Cancel</button>';return;}
 const m=candidates.find(m=>String(m.stravaId)===ev.target.closest('button').dataset.id);if(!m||completed(p,view,t)||disposition(view,t))return;
 c.assignments[week] ||= {};c.assignments[week][t.id]={footballId:String(m.stravaId),date,km:Number(m.km)||0};persist();safeRender();dialog.close();return;
 }if(pick==='link'){
 const date=add(weekStart(view),days.indexOf(t.scheduledDay));
 const used=new Set();for(const plan of db.trainingPlans||[]){const cfg=config(plan);for(let w=1;w<=cfg.weeks;w++)for(const m of Object.values(matching(plan,{...cfg,week:w})))used.add(m.runId);for(const a of Object.values(cfg.assignments||{}))for(const m of Object.values(a))if(m.runId)used.add(m.runId);}
 const own=matching(p,view)[t.id]?.runId;const candidates=runs().filter(x=>x.date===date&&(!used.has(x.id)||x.id===own)&&x.km>=Number(t.km||0));
 dialog.innerHTML='<h3>Link existing run</h3>'+ (candidates.length?candidates.map(x=>'<button data-pick="link-run" data-run="'+esc(x.id)+'">'+esc(x.date)+' · '+km2(x.km)+' km</button>').join(''):'<p>No eligible unassigned runs on this date.</p>')+'<button data-pick="cancel">Cancel</button>';return;
 }if(pick==='link-run'){
 const x=runs().find(x=>x.id===ev.target.dataset.run);if(!x)return;
 c.assignments[week] ||= {};c.assignments[week][t.id]={runId:x.id,date:x.date,km:x.km};persist();safeRender();dialog.close();return;
 }if(pick==='move'){dialog.innerHTML='<h3>Choose a day</h3>'+days.map(d=>'<button data-pick="day" data-day="'+d+'">'+d+'</button>').join('')+'<button data-pick="cancel">Cancel</button>';return;}if(pick==='day')apply('move',ev.target.dataset.day);else if(pick!=='cancel')apply(pick);dialog.close();});dialog.showModal();return;
 }
 if(action==='season-training'){
 const dialog=document.createElement('dialog');dialog.className='sxi-options-dialog sxi-plan-settings';
 const today=localDate(new Date()),start=today>c.start?today:c.start;
 dialog.innerHTML='<h3>Schedule Club Training</h3><p>Choose training days</p><div class="sxi-training-day-grid">'+days.map(d=>'<button type="button" class="secondary" data-training-day="'+d+'" aria-pressed="false">'+d+'</button>').join('')+'</div><label>From <input type="date" id="sxi-season-start" value="'+esc(start)+'"></label><label>Until <input type="date" id="sxi-season-end" value="'+esc(add(c.start,c.weeks*7-1))+'"></label><p>Extends this plan if needed. Dribl dates will be supported separately.</p><p role="alert" class="sxi-settings-error"></p><button data-save="yes">Add training</button><button class="secondary" data-save="no">Cancel</button>';
 document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 dialog.addEventListener('click',ev=>{const button=ev.target.closest('button');if(button?.dataset.trainingDay){button.setAttribute('aria-pressed',String(button.getAttribute('aria-pressed')!=='true'));return;}const choice=button?.dataset.save;if(!choice)return;if(choice==='no'){dialog.close();return;}
 const from=dialog.querySelector('#sxi-season-start').value,to=dialog.querySelector('#sxi-season-end').value,chosen=[...dialog.querySelectorAll('[data-training-day][aria-pressed=true]')].map(x=>x.dataset.trainingDay),weeks=Math.ceil((diff(to,c.start)+1)/7);
 if(!chosen.length||!from||!to||from<start||to<from||!Number.isInteger(weeks)||weeks>52){dialog.querySelector('.sxi-settings-error').textContent='Select at least one training day and valid future dates within 52 weeks of the plan start.';return;}
 const conflict=templates(p).some(t=>t.type==='Soccer'&&chosen.includes(t.day)&&(!t.seasonRange||(t.seasonRange.start<=to&&t.seasonRange.end>=from)));
 if(conflict){dialog.querySelector('.sxi-settings-error').textContent='Club Training already exists on a selected day in this date range. Edit the existing session instead.';return;}
 freezePast(p,c);
 for(const day of chosen)db.trainingTemplates.push({id:'season-'+Date.now()+'-'+day+'-'+Math.random().toString(36).slice(2,7),planId:p.id,type:'Soccer',name:'Club Training',day,seasonRange:{start:from,end:to},exercises:[]});
 c.weeks=Math.max(c.weeks,weeks);persist();dialog.close();safeRender();
 });dialog.showModal();return;
 }
 if(action==='dates'){
 const dialog=document.createElement('dialog');dialog.className='sxi-options-dialog sxi-plan-settings';
 const hasHistory=()=>Object.values(c.snapshots||{}).length>0||(db.trainingCompleted||[]).some(h=>h.planId===p.id||(!h.planId&&templates(p).some(t=>sameLegacy(h,t))))||Object.values(c.assignments||{}).some(w=>Object.keys(w).length>0)||Array.from({length:c.weeks},(_,i)=>i+1).some(week=>Object.keys(matching(p,{...c,week})).length>0);
 const locked=hasHistory()||c.start<=localDate(new Date());
 dialog.innerHTML='<h3>Plan dates</h3><label>Start date <input type="date" id="sxi-plan-start" value="'+esc(c.start)+'" '+(locked?'disabled':'')+'></label><label>End date <input type="date" id="sxi-plan-end" value="'+esc(add(c.start,c.weeks*7-1))+'"></label><p>Plans use Monday–Sunday weeks. Existing weeks will not be shortened.'+(locked?' Start date is locked to protect existing history.':'')+'</p><p role="alert" class="sxi-settings-error"></p><button data-save="yes">Save dates</button><button class="secondary" data-save="no">Cancel</button>';
 document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 dialog.addEventListener('click',ev=>{const choice=ev.target.closest('button')?.dataset.save;if(!choice)return;if(choice==='no'){dialog.close();return;}
 const start=dialog.querySelector('#sxi-plan-start').value,end=dialog.querySelector('#sxi-plan-end').value;
 if(!start||!end||!Number.isFinite(diff(end,start))||new Date(start+'T12:00:00').getDay()!==1||end<start){dialog.querySelector('.sxi-settings-error').textContent='Choose a Monday start and an end date on or after it.';return;}
 const weeks=Math.ceil((diff(end,start)+1)/7);
 if(weeks<c.weeks||weeks>52){dialog.querySelector('.sxi-settings-error').textContent='Choose an end date that preserves existing weeks, up to 52 weeks.';return;}
 if(start!==c.start&&(locked||hasHistory()||start<=localDate(new Date()))){dialog.querySelector('.sxi-settings-error').textContent='Only unused future plans can be rescheduled.';return;}
 c.start=start;c.weeks=weeks;persist();dialog.close();safeRender();
 });dialog.showModal();return;
 }
 if(action==='duration'){
 const dialog=document.createElement('dialog');dialog.className='sxi-options-dialog sxi-plan-settings';
 dialog.innerHTML='<h3>Plan length</h3><p>Current plan: '+c.weeks+' weeks</p><label>Number of weeks<input id="sxi-plan-weeks" type="number" min="'+c.weeks+'" max="52" step="1" value="'+c.weeks+'"></label><p>Extend your plan without removing existing weeks or workout history.</p><p role="alert" class="sxi-settings-error"></p><button data-save="yes">Save length</button><button class="secondary" data-save="no">Cancel</button>';
 document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 dialog.addEventListener('click',ev=>{const choice=ev.target.closest('button')?.dataset.save;if(!choice)return;if(choice==='no'){dialog.close();return;}
 const n=Number(dialog.querySelector('#sxi-plan-weeks').value);
 if(!Number.isInteger(n)||n<c.weeks||n>52){dialog.querySelector('.sxi-settings-error').textContent='Choose between '+c.weeks+' and 52 weeks.';return;}
 c.weeks=n;persist();dialog.close();safeRender();
 });dialog.showModal();return;
 }
 if(action==='previous')viewedWeeks.set(p.id,Math.max(1,(viewedWeeks.get(p.id)??c.week)-1));
 if(action==='next')viewedWeeks.set(p.id,Math.min(c.weeks,(viewedWeeks.get(p.id)??c.week)+1));
 if(action==='current')viewedWeeks.delete(p.id);
 if(action==='unmatched'){if((viewedWeeks.get(p.id)??c.week)!==c.week){SXIDialog.notify('Return to current week to assign runs.');return;}assign(p,c);}
 if(action==='edit-week'){window.sxiEditWeeklyPlan?.(p.id);}
 if(action==='import-fixtures'){if(typeof window.sxiImportPlannerFixtures!=='function'){SXIDialog.notify('Fixture importer unavailable.');return;}window.sxiImportPlannerFixtures(p.id);return;}
 if(action==='add'){window.v8StartNew?.(p.id);const day=document.getElementById('v8Day');if(day){day.value=days[sxiSelectedDays.get(String(p.id)+':'+(viewedWeeks.get(p.id)??c.week))??Math.max(0,days.findIndex((_,i)=>add(weekStart({...c,week:viewedWeeks.get(p.id)??c.week}),i)===localDate(new Date())))];day.dispatchEvent(new Event('change',{bubbles:true}));window.v8TypeChanged?.();}}
 if(action==='rename')window.v81RenamePlan?.(p.id);
 if(action==='delete')window.v81DeletePlan?.(p.id);
 render();
});
const originalRender=window.render;
if(typeof originalRender==='function')window.render=function(){originalRender();safeRender();};
function safeRender(){try{render();sxiStravaHistory();if(typeof window.v82Home==='function')window.v82Home();window.sxiCalendarStatus={ok:true,plans:db.trainingPlans?.length||0,templates:db.trainingTemplates?.length||0,cards:document.querySelectorAll('#v8TrainingSchedule .sxi-week').length};}catch(error){window.sxiCalendarStatus={ok:false,error:String(error.message||error)};console.error('SXI training calendar render failed',error);const root=$('v8TrainingSchedule');if(root)root.innerHTML='<div class="sxi-week"><h3>Training calendar could not load</h3><p class="sxi-muted">Your saved workouts have not been deleted. Error: '+esc(error.message||String(error))+'</p><button class="secondary smallbtn" onclick="window.sxiCalendarRender()">Retry calendar</button></div>';}}
window.sxiCalendarRender=safeRender;
window.sxiCalendarHomeSummary=(id)=>{const p=db.trainingPlans.find(x=>x.id===id);if(!p)return null;const c=config(p),q=progress(p,c);const remaining=q.required.filter(t=>!completed(p,c,t)&&!q.matched[t.id]);const next=remaining.sort((a,b)=>days.indexOf(a.scheduledDay)-days.indexOf(b.scheduledDay))[0];return {week:c.week,weeks:c.weeks,planned:q.required.length,done:q.done,next:next?{day:next.scheduledDay,name:next.name}:null};};
window.sxiCalendarWeek=(id)=>{const p=db.trainingPlans.find(x=>x.id===id);return p?config(p).week:1};
window.sxiCalendarCompletion=(t)=>{const p=db.trainingPlans.find(x=>x.id===t.planId);return p?{planId:p.id,templateId:t.id,week:config(p).week}:{}};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',safeRender);else safeRender();
})();