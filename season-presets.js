/* Optional season preset; no automatic writes to user plans. */
(function(root){
'use strict';
const fixtures=[
 ['2027-01-30','Mount Barker United SL2','Full Club Season Opener'],
 ['2027-02-27','Cumberland United',''],
 ['2027-03-06','Cardijn Old Collegians',''],
 ['2027-03-13','Sacred Heart Old Collegians',''],
 ['2027-03-20','Pembroke Old Scholars','Nathan Done Memorial Game']
];
function mountBarker2027(){
 return {name:'2027 Season',start:'2027-01-11',seasonEnd:null,leagueStart:'2027-04-03',team:'Mount Barker United CSL Division 1A',
 sessions:[{type:'Soccer',name:'Club Training',day:'Wednesday',startDate:'2027-01-13',kickoff:'18:30',recurring:true,exercises:[]},...fixtures.map(([matchDate,name,notes])=>({type:'Match',name,day:'Saturday',matchType:'Friendly',matchDate,kickoff:'',venue:'Home',notes,exercises:[],recurring:false,presetId:'mbu-2027-'+matchDate}))]};
}
const api=Object.freeze({mountBarker2027});
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.SXISeasonPresets=api;
})(typeof window!=='undefined'?window:globalThis);
