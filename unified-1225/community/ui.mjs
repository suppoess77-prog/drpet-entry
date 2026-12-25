export const element=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=String(text??'');if(cls)n.className=cls;return n;};
export const button=(text,action,cls='small-button')=>{const n=element('button',text,cls);n.type='button';if(action)n.addEventListener('click',action);return n;};
export function field(form,label,tag='input',props={}){const l=element('label',label),control=element(tag);Object.assign(control,props);l.append(control);form.append(l);return control;}
export function options(control,items){for(const [value,label]of items){const option=element('option',label);option.value=value;control.append(option);}}
export function dateLabel(value){const date=new Date(value);return Number.isFinite(date.getTime())?new Intl.DateTimeFormat('ko-KR',{year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Seoul'}).format(date):'';}
export function createModal(host,cls=''){
  const dialog=element('dialog',undefined,'dialog enhanced-dialog '+cls),body=element('div',undefined,'dialog-inner');dialog.append(body);host.append(dialog);let version=0;
  const close=()=>{version++;dialog.close();};
  dialog.addEventListener('cancel',()=>version++);dialog.addEventListener('click',event=>{if(event.target===dialog)close();});
  return {dialog,body,get version(){return version;},close,show(title,description=''){version++;body.replaceChildren();const head=element('div',undefined,'dialog-heading');head.append(element('h2',title),button('닫기',close));body.append(head);if(description)body.append(element('p',description));if(!dialog.open)dialog.showModal();return version;},current(run){return dialog.open&&version===run;},dispose(){version++;dialog.remove();}};
}
export const UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const isManager=room=>['OWNER','MODERATOR'].includes(room?.role);
