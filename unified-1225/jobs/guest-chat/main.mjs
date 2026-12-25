import {OPERATING_ORIGIN,PUBLISHABLE_KEY} from '../../config.mjs';
import {mountGuestCareerChat} from '../../events/career-guest-chat.mjs?v=guestchat1';
const host=document.querySelector('#chat'),note=document.querySelector('#info');
const params=new URLSearchParams(location.hash.slice(1)), invite=params.get('invite'), room=params.get('room');
const pattern=/^[0-9a-f]{64}$/;
const hex=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
async function init(){
 if(!pattern.test(invite||'')&&!pattern.test(room||'')){note.textContent='병원에서 받은 초대 링크로 접속해 주세요.';return;}
 const key=invite?hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(invite)))):room;
 const slot='doctorpet.career.guest.chat.'+key;
 let token=null;try{token=localStorage.getItem(slot);}catch{}
 if(!pattern.test(token||'')&&!invite){note.textContent='이 브라우저에 입장 정보가 없어요. 병원에 새 초대를 요청해 주세요.';return;}
 if(!pattern.test(token||''))token=hex(crypto.getRandomValues(new Uint8Array(32)));
 try{localStorage.setItem(slot,token);}catch{}
 let pendingInvite=invite;
 const signal=new AbortController();
 await mountGuestCareerChat(host,async data=>{
  const resp=await fetch(new URL('/rest/v1/rpc/doctorpet_career_guest_chat_visit',OPERATING_ORIGIN),{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',headers:{apikey:PUBLISHABLE_KEY,'Content-Type':'application/json'},body:JSON.stringify({...data,p_session:token,...(pendingInvite?{p_invite:pendingInvite}:{})}),signal:signal.signal});
  if(!resp.ok)throw Object.assign(Error(),{status:resp.status});
  const result=await resp.json();
  if(pendingInvite){
   pendingInvite=null;
   history.replaceState(null,'','#room='+key);
   note.textContent='같은 브라우저에서 이 주소를 다시 열면 대화를 이어갈 수 있어요.';
  }
  return result;
 },signal.signal);
}
void init().catch(()=>{note.textContent='채팅을 불러오지 못했어요.';});
