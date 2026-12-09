(function(root){
'use strict';
function element(tag,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;}
function open(options){return new Promise(resolve=>{
 const d=element('dialog');d.className='sxi-shared-dialog';d.style.cssText='width:min(90vw,460px);max-height:85dvh;overflow:auto;border:1px solid var(--sxi-border,#46524b);border-radius:16px;padding:20px;background:var(--sxi-card,#222a27);color:var(--sxi-text,#fff)';
 const h=element('h3',options.title);h.id='sxi-dialog-title';d.setAttribute('aria-labelledby',h.id);d.append(h);
 if(options.message)d.append(element('p',options.message));
 let input;if(options.input!==undefined){const label=element('label',options.label||'Name');input=element('input');input.type='text';input.value=options.input;label.append(input);d.append(label);}
 const actions=element('div');actions.style.cssText='display:grid;gap:8px;margin-top:16px';
 const yes=element('button',options.confirmLabel||'OK');yes.type='button';yes.style.cssText='background:'+(options.danger?'#b91c1c':options.accent||'#60a5fa')+';color:'+(options.danger?'#fff':'#17221a');yes.onclick=()=>d.close('yes');actions.append(yes);
 if(options.cancel!==false){const no=element('button','Cancel');no.type='button';no.className='secondary';no.onclick=()=>d.close('no');actions.append(no);}
 d.append(actions);d.addEventListener('close',()=>{const result=d.returnValue==='yes'?(input?input.value:true):null;d.remove();resolve(result);},{once:true});
 document.body.append(d);d.showModal();if(input)input.focus();else if(options.danger)actions.lastChild.focus();
 });}
function notify(message){const n=element('div',message);n.setAttribute('role','status');n.style.cssText='position:fixed;bottom:90px;left:50%;transform:translateX(-50%);max-width:90vw;z-index:9999;background:var(--sxi-card,#222a27);color:var(--sxi-text,#fff);border:1px solid var(--sxi-border,#46524b);border-radius:12px;padding:12px 18px;box-shadow:0 4px 18px #0004';document.body.append(n);setTimeout(()=>n.remove(),4000);}
root.SXIDialog=Object.freeze({open,notify});
})(window);
