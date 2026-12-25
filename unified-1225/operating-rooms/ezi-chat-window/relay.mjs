export const EZI_POPUP_WORKER='https://drpet.kr';
const permitted=/^\/api\/(?:chat-text|voice-preview|pet-cards|messages(?:\?id=[a-f0-9-]{36})?|media(?:\/[a-f0-9-]{36})?)$/;
const uuid=/^[a-f0-9-]{36}$/;
export function bindOwnerPopup({channel,request,isCurrent,onConnected,onClose,signal}){
 let pending=0,connected=false;
 const receive=async({data:d})=>{
  if(!isCurrent()||signal.aborted)return;
  if(d?.type==='close'){onClose();return;}
  if(d?.type!=='request'||!uuid.test(d.id||'')||typeof d.path!=='string'||!permitted.test(d.path)||!['GET','POST','DELETE'].includes(d.method))return;
  if(pending>=8){channel.postMessage({type:'response',id:d.id,status:429});return;}
  pending++;
  try{
   const r=await request(d,signal),kind=r.headers.get('content-type');
   const body=r.ok&&d.path.startsWith('/api/media/')?await r.blob():await r.text();
   if(!isCurrent()||signal.aborted)return;
   let success=false;
   if(!connected&&r.ok&&d.path==='/api/messages'&&d.method==='GET'){
    try{const x=JSON.parse(body);success=x.role==='owner'&&Array.isArray(x.messages);}catch{}
   }
   channel.postMessage({type:'response',id:d.id,status:r.status,kind,body,connected:success});
   if(success){connected=true;onConnected();}
  }catch{if(isCurrent()&&!signal.aborted)channel.postMessage({type:'response',id:d.id,status:503});}
  finally{pending--;}
 };
 channel.addEventListener('message',receive);
 return ()=>{channel.removeEventListener('message',receive);channel.close();};
}
export function bindPopupFrame({win,frame,channel,isLive,onConnected,onClose}){
 let port=null;
 const fromFrame=event=>{
  if(!isLive()||event.source!==frame.contentWindow||event.origin!==EZI_POPUP_WORKER||event.data?.type!=='DP_EZI_CARE_FRAME_READY_V1'||port)return;
  const pipe=new win.MessageChannel();port=pipe.port1;
  port.onmessage=({data})=>{
   if(!isLive())return;
   if(data?.type==='DP_EZI_CARE_CLOSE_V1'){onClose();return;}
   if(data)channel.postMessage({...data,type:'request'});
  };
  frame.contentWindow.postMessage({type:'DP_EZI_CARE_CONNECT_V1',voiceReview:true},EZI_POPUP_WORKER,[pipe.port2]);
 };
 const fromOwner=({data:d})=>{
  if(!isLive()||!port||d?.type!=='response'||!uuid.test(d.id||''))return;
  port.postMessage({id:d.id,status:d.status,type:d.kind,body:d.body});
  if(d.connected===true)onConnected();
 };
 win.addEventListener('message',fromFrame);channel.addEventListener('message',fromOwner);
 return ()=>{win.removeEventListener('message',fromFrame);channel.removeEventListener('message',fromOwner);port?.close();};
}
