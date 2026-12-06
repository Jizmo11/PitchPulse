const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(require('node:path').join(__dirname,'../backup.js'),'utf8');
const C='sxi_football_classifications_v1',M='sxi_football_competitions_v1';
function setup(initial={}){
 const map=new Map(Object.entries(initial).map(([k,v])=>[k,JSON.stringify(v)])),nodes={},errors=[];
 let exported,reloaded=false;
 const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 for(const id of ['overview','ppBackupDownload','ppBackupFile','ppBackupStatus'])nodes[id]={style:{},insertBefore(){}};
 const doc={readyState:'complete',getElementById:id=>nodes[id]||null,createElement:()=>({click(){},remove(){}}),body:{appendChild(){}}};
 vm.runInNewContext(source,{document:doc,localStorage:storage,confirm:()=>true,alert:()=>{},location:{reload(){reloaded=true}},Blob,URL:{createObjectURL(b){exported=b;return 'blob:test'},revokeObjectURL(){}},setTimeout(){}});
 return {storage,map,errors,download:async()=>{nodes.ppBackupDownload.onclick();return JSON.parse(await exported.text())},restore:async data=>{await nodes.ppBackupFile.onchange({target:{files:[{size:100,text:async()=>JSON.stringify(data)}]}});return nodes.ppBackupStatus.textContent},reloaded:()=>reloaded};
}
const payload=data=>({format:'pitchpulse-local-backup',version:1,data});
test('competition backup round trip',async()=>{const data={pitchpulse_v1:{matches:[]},[C]:{'strava:12':'match'},[M]:{'strava:12':'cup'}};const a=setup(data),b=setup();await b.restore(await a.download());assert.deepEqual(JSON.parse(b.storage.getItem(M)),data[M]);assert.equal(b.reloaded(),true);});
test('older backup clears absent competition metadata',async()=>{const a=setup({[M]:{'strava:12':'cup'}});await a.restore(payload({pitchpulse_v1:{}}));assert.equal(a.storage.getItem(M),null);assert.equal(a.reloaded(),true);});
test('inconsistent metadata rejected before writes',async()=>{const a=setup({pitchpulse_v1:{matches:[1]}});const before=a.storage.getItem('pitchpulse_v1');assert.match(await a.restore(payload({pitchpulse_v1:{},[C]:{'strava:12':'training'},[M]:{'strava:12':'cup'}})),/Invalid football competition/);assert.equal(a.storage.getItem('pitchpulse_v1'),before);assert.equal(a.reloaded(),false);});
test('failed restore rolls back existing classification',async()=>{const a=setup({pitchpulse_v1:{},[C]:{'strava:12':'training'}}),set=a.storage.setItem;a.storage.setItem=(k,v)=>{if(k===M)throw Error('quota');set(k,v)};assert.match(await a.restore(payload({pitchpulse_v1:{},[C]:{'strava:12':'match'},[M]:{'strava:12':'cup'}})),/Restore failed/);assert.equal(JSON.parse(a.storage.getItem(C))['strava:12'],'training');});
