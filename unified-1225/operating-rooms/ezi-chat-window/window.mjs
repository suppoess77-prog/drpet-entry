import {bindPopupFrame,EZI_POPUP_WORKER} from './relay.mjs?v=20261129-voice-review';
const status=document.getElementById('window-status');
const close=document.getElementById('window-return');
const host=document.getElementById('ezi-chat-window');
const key=location.hash.slice(1);
try{history.replaceState(null,'',location.pathname);}catch{}
if(!/^[0-9a-f]{32}$/.test(key)||typeof BroadcastChannel!=='function'){
 status.textContent='원장 문의함에서 대화를 선택한 뒤 채팅창 띄우기를 눌러 주세요.';
 close.onclick=()=>window.close();
}else{
 const channel=new BroadcastChannel('dp-ezi-chat-v2:'+key);
 const frame=document.createElement('iframe');
 frame.title='선택한 보호자와의 대화';frame.referrerPolicy='no-referrer';
 frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-downloads');
 frame.allow='microphone; fullscreen; clipboard-write';frame.allowFullscreen=true;
 frame.style.cssText='width:100%;height:calc(100dvh - 64px);min-height:280px;border:0;visibility:hidden';
 let live=true,connected=false;
 const dispose=bindPopupFrame({win:window,frame,channel,isLive:()=>live,onClose:()=>window.close(),onConnected(){
  if(connected)return;connected=true;status.hidden=true;frame.style.visibility='visible';
 }});
 close.onclick=()=>window.close();
 const timer=setTimeout(()=>{
  if(!connected){status.textContent='선택한 대화가 연결되지 않았습니다. 이 창을 닫고 원래 문의함에서 답장해 주세요.';frame.remove();}
 },11000);
 addEventListener('pagehide',()=>{live=false;clearTimeout(timer);channel.postMessage({type:'close'});dispose();channel.close();},{once:true});
 frame.src=EZI_POPUP_WORKER+'/unified-1225/care/owner/frame/';host.hidden=false;host.append(frame);
}
