import {readClinicNotices,writeClinicNotices,MAX_CLINIC_NOTICES} from '../clinic-share/pilot-runtime/25si-notices.mjs?v=20261202';
export function mountNoticeEditor(doc,form,label,input){
 const el=(tag,txt)=>{const node=doc.createElement(tag);if(txt!==undefined)node.textContent=txt;return node;};
 const root=el('div');root.className='dp25-notice-editor';
 label.replaceWith(root);input.hidden=true;
 const items=el('div'),compose=el('div'),status=el('p');status.setAttribute('role','status');
 const button=(title,fn)=>{const b=el('button',title);b.type='button';b.className='text-button';b.onclick=fn;return b;};
 const add=button('공지 추가',()=>open());let opened=false;
 root.append(input,items,add,compose,status);
 const close=()=>{compose.replaceChildren();opened=false;add.disabled=false;status.textContent='';};
 const refresh=()=>{
  const rows=readClinicNotices(input.value);items.replaceChildren();
  for(const item of rows){
   const row=el('article');row.className='dp25-notice-row';
   const body=el('p',item.body);body.className='dp25-notice-body';
   const actions=el('div');actions.className='dp25-notice-actions';
   const edit=button('수정',()=>open(item));
   const remove=button('삭제',()=>{
    close();update(readClinicNotices(input.value).filter(x=>x.id!==item.id));add.focus();
   });
   edit.setAttribute('aria-label',item.title+' 수정');remove.setAttribute('aria-label',item.title+' 삭제');
   actions.append(edit,remove);row.append(el('strong',item.title),body,actions);items.append(row);
  }
 };
 const update=rows=>{
  const serialized=writeClinicNotices(rows);
  if(serialized===null){status.textContent='공지 내용이 너무 길어요. 내용을 조금 줄여주세요.';return false;}
  input.value=serialized;input.dispatchEvent(new doc.defaultView.Event('input',{bubbles:true}));refresh();return true;
 };
 function open(item){
  if(opened)return;
  if(!item&&readClinicNotices(input.value).length>=MAX_CLINIC_NOTICES){status.textContent='기존 공지를 정리한 뒤 새 공지를 추가해 주세요.';return;}
  opened=true;add.disabled=true;status.textContent='';
  const title=el('input'),body=el('textarea');title.maxLength=80;body.maxLength=1500;body.rows=3;
  title.value=item?.title??'';body.value=item?.body??'';
  for(const control of [title,body])control.addEventListener('input',event=>event.stopPropagation());
  title.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();body.focus();}});
  const t=el('label','공지 제목'),b=el('label','공지 내용');t.append(title);b.append(body);
  const actions=el('div');actions.className='dp25-notice-actions';
  actions.append(button('완료',()=>{
   const name=title.value.trim(),content=body.value.trim();
   if(!name||!content){status.textContent='공지 제목과 내용을 모두 적어주세요.';(!name?title:body).focus();return;}
   const rows=readClinicNotices(input.value);
   const next={id:item?.id??doc.defaultView.crypto.randomUUID(),title:name,body:content,created:item?.created??Date.now()};
   if(update(item?rows.map(x=>x.id===item.id?next:x):[next,...rows])){close();add.focus();}
  }),button('취소',()=>{close();add.focus();}));
  compose.append(t,b,actions);title.focus();
 }
 const reload=()=>{close();refresh();};
 const check=e=>{if(opened){e.preventDefault();e.stopImmediatePropagation();status.textContent='작성 중인 공지를 먼저 완료하거나 취소해 주세요.';compose.querySelector('input')?.focus();}};
 form.addEventListener('dp25-draft-loaded',reload);form.addEventListener('submit',check,true);
 refresh();return()=>{form.removeEventListener('dp25-draft-loaded',reload);form.removeEventListener('submit',check,true);};
}
