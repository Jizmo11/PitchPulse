const {test}=require('node:test');
const assert=require('node:assert/strict');
const {mount}=require('../dribl-review-control.js');
function setup(options){
 const doc={createElement(tag){return {tag,ownerDocument:doc,children:[],style:{},attrs:{},append(...nodes){this.children.push(...nodes)},replaceChildren(){this.children=[]},setAttribute(k,v){this.attrs[k]=v},querySelector(){return walk(this).find(n=>n.attrs.role==='status')}}}};
 function walk(n){return [n,...n.children.flatMap(walk)]}
 const root=doc.createElement('div'),panel=mount(root,options);
 return {panel,find:text=>walk(root).find(n=>n.textContent===text),status:()=>walk(root).find(n=>n.attrs.role==='status')};
}
test('unique fixture selected and panel collapses after save',async()=>{
 let saved;
 const ui=setup({needsReview:true,classification:'match',competition:'cup',candidates:[{competition:'cup',fixture_id:'f'}],onConfirm:async v=>{saved=v}});
 assert.equal(ui.find('Fixture'),undefined);
 await ui.find('Confirm classification').onclick();
 assert.deepEqual(saved,{action:'match',competition:'cup',fixture_id:'f'});
 assert.equal(ui.panel.open,false);
});
test('training hides competition and failed save keeps panel open',async()=>{
 const ui=setup({needsReview:true,classification:'match',competition:'cup',onConfirm:async()=>{throw Error('failure')}});
 ui.find('Training').onclick();
 assert.equal(ui.find('Competition'),undefined);
 await ui.find('Confirm classification').onclick();
 assert.equal(ui.panel.open,true);
 assert.match(ui.status().textContent,/Could not save/);
});
test('ambiguous fixtures show choices',async()=>{
 let saved;
 const ui=setup({classification:'match',competition:'league',candidates:[{competition:'league',fixture_id:'a'},{competition:'league',fixture_id:'b'}],onConfirm:async v=>{saved=v}});
 ui.find('b').onclick();
 await ui.find('Confirm classification').onclick();
 assert.equal(saved.fixture_id,'b');
});

require('node:test').test('fixture indicators distinguish coverage from no match',()=>{const {fixtureStatus}=require('../dribl-review-control.js'),a=require('node:assert/strict');a.equal(fixtureStatus({classification:'match'}),'awaiting');a.equal(fixtureStatus({classification:'match',coverageComplete:true}),'unmatched');a.equal(fixtureStatus({candidates:['f']}),'review');a.equal(fixtureStatus({linked:true}),'matched');a.equal(fixtureStatus({classification:'training'}),null);a.equal(fixtureStatus({competition:'preseason_friendly'}),null);a.equal(fixtureStatus({requiresReview:true}),'review');});
