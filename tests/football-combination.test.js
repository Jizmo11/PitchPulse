const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createGroup,removeGroup,groupForRecording,summarizeGroup}=require('../football-combination.js');
const date='2026-12-02';
const matches=[{stravaId:1,date,km:3.82,elapsedMin:42,top:28.4},{stravaId:2,date,km:4.16,elapsedMin:46,top:30.2}];
const make=(extra={})=>createGroup({matches,ids:['1','2'],date,kind:'training',...extra});
test('group and undo preserve source data',()=>{const before=JSON.stringify(matches),g=make();assert.equal(groupForRecording([g],2),g);assert.deepEqual(removeGroup([g],g.id),[]);assert.equal(JSON.stringify(matches),before);});
test('reject duplicate, missing, overlapping and different-day members',()=>{for(const extra of [{ids:['1','1']},{ids:['1','3']},{groups:[make()]},{date:'2026-12-03'},{kind:'unknown'}])assert.throws(()=>make(extra));});
test('aggregate elapsed metrics without averaging averages',()=>{const s=summarizeGroup(make(),matches);assert.ok(Math.abs(s.km-7.98)<1e-9);assert.equal(s.elapsedMin,88);assert.ok(Math.abs(s.elapsedAverage-7.98*60/88)<1e-9);assert.equal(s.top,30.2);});
test('missing metrics and suspicious speeds are not fabricated',()=>{const s=summarizeGroup(make(),[matches[0],{...matches[1],km:null,top:55}]);assert.equal(s.km,null);assert.equal(s.elapsedAverage,null);assert.equal(s.top,null);assert.throws(()=>summarizeGroup(make(),[matches[0]]));});

const {saveGroup,undoGroup,projectSessions}=require('../football-combination.js');
test('saved combination counts once and preserves distance through undo',()=>{
 const db={matches:structuredClone(matches)};
 const original=JSON.stringify(db.matches);
 const group=saveGroup(db,{ids:['1','2'],date,kind:'training'});
 const projected=projectSessions(db);
 assert.equal(projected.length,1);
 assert.ok(Math.abs(projected[0].km-7.98)<1e-9);
 assert.equal(projected[0].kind,'training');
 assert.throws(()=>saveGroup(db,{ids:['1','2'],date,kind:'match'}));
 assert.equal(undoGroup(db,group.id),true);
 assert.equal(projectSessions(db).length,2);
 assert.equal(JSON.stringify(db.matches),original);
});
test('excluded or missing source falls back without losing visible activity',()=>{
 const db={matches:structuredClone(matches)};
 saveGroup(db,{ids:['1','2'],date,kind:'match'});
 assert.deepEqual(projectSessions(db,m=>m.stravaId===1),[db.matches[0]]);
 db.matches.pop();
 assert.deepEqual(projectSessions(db),db.matches);
});
test('group metadata survives JSON round trip',()=>{
 const db={matches:structuredClone(matches)};
 saveGroup(db,{ids:['1','2'],date,kind:'match'});
 assert.deepEqual(projectSessions(JSON.parse(JSON.stringify(db))),projectSessions(db));
});

const {recordingTimeline}=require('../football-combination.js');
test('timeline sorts recordings and preserves gaps',()=>{
 const timed=[{...matches[0],startDate:'2026-12-02T08:00:00Z'},{...matches[1],startDate:'2026-12-02T08:44:00Z'}];
 const result=recordingTimeline(make({ids:['2','1']}),timed);
 assert.equal(result.gapSeconds,120);
 assert.equal(result.elapsedSeconds,5400);
 assert.equal(result.segments[1].offset,2640);
 assert.throws(()=>recordingTimeline(make(),matches));
 assert.throws(()=>recordingTimeline(make(),[timed[0],{...timed[1],startDate:'2026-12-02T08:30:00Z'}]));
});
