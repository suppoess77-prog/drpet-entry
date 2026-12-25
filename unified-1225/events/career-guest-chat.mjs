import {el,button,panel,field,status} from '../network-workspace/ui.mjs?v=20261124-workspace2';

export function mountGuestCareerChat(host,call,signal,owner=false){
 const log=el('div',undefined,'career-guest-chat-log'), form=el('form'), input=field(form,'chat','메시지',{type:'textarea',max:1500}), note=status(form,'');
 form.hidden=true;input.required=true;input.maxLength=1500;
 const send=el('button','보내기','nw-button');send.type='submit';form.append(send);
 const reload=button('새 메시지 확인',()=>void refresh());host.append(log,form,reload);
 let busy=false,previous='',attempt=null;
 async function refresh(body){
  if(busy||signal.aborted)return;
  busy=true;send.disabled=true;reload.disabled=true;
  try{
   if(body&&(!attempt||attempt.body!==body))attempt={body,id:crypto.randomUUID()};
   const data=await call(body?{p_body:body,p_request:attempt.id}:{});
   if(signal.aborted)return;
   if(!Array.isArray(data?.messages))throw Error();
   const next=JSON.stringify(data.messages);
   if(next!==previous){
    previous=next;log.replaceChildren();
    if(!data.messages.length)log.append(el('p','아직 메시지가 없어요.','nw-muted'));
    for(const m of data.messages){
     const line=el('article');line.className=m.fromOwner===owner?'career-guest-chat-mine':'career-guest-chat-theirs';
     line.append(el('strong',m.fromOwner?'병원':'지원자'),el('p',m.body));log.append(line);
    }
    log.scrollTop=log.scrollHeight;
   }
   form.hidden=!data.ready;
   if(body){input.value='';attempt=null;note.textContent='보냈어요.';}
  }catch(e){
   if(!signal.aborted)note.textContent=e.status===403?'이 방에 들어갈 수 없어요. 병원에 새 초대를 요청해 주세요.':'대화 연결을 확인해 주세요. 다시 시도할 수 있어요.';
   if(!signal.aborted&&e.status===403){form.hidden=true;log.replaceChildren();}
  }finally{busy=false;send.disabled=false;reload.disabled=false;}
 }
 form.addEventListener('submit',e=>{e.preventDefault();if(input.value.trim())void refresh(input.value.trim());});
 const timer=setInterval(()=>{if(!document.hidden&&host.isConnected)void refresh();},7000);
 signal.addEventListener('abort',()=>clearInterval(timer),{once:true});
 void refresh();
 return refresh;
}

export function openOwnerGuestCareerChat({entry,client,row,signal}){
 const existing=entry.querySelector('[data-guest-career-chat]');
 if(existing){existing.scrollIntoView({block:'nearest'});return;}
 const container=panel('비회원 지원자와 채팅');container.dataset.guestCareerChat='';
 const controller=new AbortController();
 signal.addEventListener('abort',()=>controller.abort(),{once:true});
 const call=payload=>client.careers('guestChatOwner',{p_application:row.id,...payload});
 const text=el('p','새로 접수된 지원자는 링크 없이도 같은 방에 들어올 수 있어요. 이력서는 채팅에 공유되지 않아요.','nw-muted');container.append(text);
 const invite=button('초대 링크 만들기',async()=>{
  invite.disabled=true;choose.disabled=true;
  try{
   const {invite:token}=await call({p_invite:true});
   if(!/^[0-9a-f]{64}$/.test(token||''))throw Error();
   const url=new URL('/unified-1225/jobs/guest-chat/',location.origin);url.hash='invite='+token;
   const link=el('input');link.type='url';link.readOnly=true;link.value=url.href;link.setAttribute('aria-label','지원자 초대 링크');link.addEventListener('focus',()=>link.select());
   share.replaceChildren(link,button('초대 링크 복사',async()=>{try{await navigator.clipboard.writeText(url.href);feedback.textContent='복사했어요. 지원자에게만 보내 주세요.';}catch{link.select();feedback.textContent='선택된 주소를 직접 복사해 주세요.';}}));
   hasRoom=true;choose.textContent='새 초대 링크 만들기';confirmation.hidden=true;feedback.textContent='초대 링크는 하루 동안 한 번만 사용할 수 있어요.';
   void refresh();
  }catch{feedback.textContent='초대 링크를 만들지 못했어요.';}
  finally{invite.disabled=false;choose.disabled=false;}
 });
 const controls=el('div'),share=el('div'),confirmation=el('div'), feedback=status(container,'');
 confirmation.hidden=true;
 let hasRoom=false;
 // Keep link rotation explicit even when the owner opened a previously created room.
 const make=invite;const choose=button('초대 링크 만들기',()=>{if(hasRoom)confirmation.hidden=false;else make.click();});
 confirmation.replaceChildren(el('p','새 링크를 만들면 이전 링크와 지원자의 접속 권한이 만료돼요.'),button('새 링크 만들기',()=>{confirmation.hidden=true;make.click();}),button('취소',()=>{confirmation.hidden=true;}));
 choose.disabled=true;
 controls.append(choose,button('닫기',()=>{controller.abort();container.remove();}));container.append(controls,confirmation,share);
 entry.append(container);
 const refresh=mountGuestCareerChat(container,async p=>{const data=await call(p);hasRoom=data.ready===true;choose.disabled=invite.disabled;choose.textContent=hasRoom?'접속이 안 될 때: 새 초대 링크':'기존 지원자 초대 링크 만들기';return data;},controller.signal,true);
 container.scrollIntoView({block:'nearest'});
}
