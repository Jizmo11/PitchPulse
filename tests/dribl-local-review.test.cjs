const {test}=require('node:test'),assert=require('node:assert/strict');
const {save,CLASS,META}=require('../dribl-local-review.js');
function store(){const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}}
const a={stravaId:12,date:'2027-04-10'};
test('match, training and reset preserve unrelated data',()=>{const s=store();s.setItem(CLASS,'{"strava:9":"match"}');save(s,a,{action:'match',competition:'cup'});assert.equal(JSON.parse(s.getItem(META))['strava:12'],'cup');save(s,a,{action:'training'});assert.deepEqual(JSON.parse(s.getItem(META)),{});save(s,a,{action:'automatic'});assert.deepEqual(JSON.parse(s.getItem(CLASS)),{'strava:9':'match'});});
test('historical and fixture writes blocked',()=>{const s=store();assert.throws(()=>save(s,{...a,date:'2026-04-10'},{action:'training'}));assert.throws(()=>save(s,a,{action:'match',competition:'cup',fixture_id:'f'}));assert.equal(s.getItem(CLASS),null);});
test('failed metadata write rolls back classification',()=>{const s=store(),set=s.setItem;s.setItem=(k,v)=>{if(k===META)throw Error('quota');set(k,v)};assert.throws(()=>save(s,a,{action:'match',competition:'cup'}));assert.equal(s.getItem(CLASS),null);});

test('invalid dates, nonfootball and inconsistent decisions never write',()=>{const s=store();for(const activity of [{...a,date:'2027-02-30'},{...a,date:'2027-13-01'},{...a,sport_type:'Run'}])assert.throws(()=>save(s,activity,{action:'training'}));assert.throws(()=>save(s,a,{action:'training',competition:'cup'}));assert.equal(s.getItem(CLASS),null);assert.equal(s.getItem(META),null);});
test('excluded and linked records remain untouched',()=>{const s=store();s.setItem('sxi_football_exclusions_v1','{"strava:12":true}');assert.throws(()=>save(s,a,{action:'training'}));s.removeItem('sxi_football_exclusions_v1');s.setItem('pitchpulse_v84','{"links":{"f":"strava:12"}}');assert.throws(()=>save(s,a,{action:'automatic'}));assert.equal(s.getItem(CLASS),null);});
