const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const token=/^[a-f0-9]{64}$/;
const invalid=()=>{throw new Error('체험 대화 요청을 확인해 주세요.');};
function exact(value,allowed){if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(key=>!allowed.includes(key)))invalid();}
export function trialRequestSpec(operation,payload={}){
 if(!['trial_host_messages','trial_host_send','trial_host_download','trial_host_upload','trial_claim'].includes(operation))return undefined;
 if(operation==='trial_claim'){
  exact(payload,['requestId','guestToken']);if(!uuid.test(payload.requestId||'')||!token.test(payload.guestToken||''))invalid();
  return {path:'/api/community/trial/claim',method:'POST',json:{requestId:payload.requestId,guestToken:payload.guestToken}};
 }
 if(!uuid.test(payload.sessionId||''))invalid();
 if(operation==='trial_host_upload'){
  exact(payload,['sessionId','id','file']);if(!uuid.test(payload.id||'')||!(payload.file instanceof Blob)||payload.file.size<1||payload.file.size>20*1024*1024)invalid();
  return {path:'/api/community/trial/host/upload',method:'POST',body:payload.file,headers:{'content-type':payload.file.type.split(';')[0]||'application/octet-stream','x-trial-session':payload.sessionId,'x-media-id':payload.id,'x-media-bytes':String(payload.file.size),'x-media-name':encodeURIComponent(payload.file.name||'첨부 파일')}};
 }
 if(operation==='trial_host_download'){
  exact(payload,['sessionId','id']);if(!uuid.test(payload.id||''))invalid();
  return {path:'/api/community/trial/host/media/'+payload.id+'?sessionId='+payload.sessionId,method:'GET',blob:true};
 }
 if(operation==='trial_host_messages'){
  exact(payload,['sessionId','before']);if(payload.before!=null&&(!Number.isSafeInteger(payload.before)||payload.before<1))invalid();
  return {path:'/api/community/trial/host/messages',method:'POST',json:{sessionId:payload.sessionId,...(payload.before?{before:payload.before}:{})}};
 }
 exact(payload,['sessionId','id','text','attachments']);if(!uuid.test(payload.id||'')||typeof payload.text!=='string'||[...payload.text].length>1200)invalid();
 const attachments=payload.attachments??[];if(!Array.isArray(attachments)||attachments.length>10||attachments.some(id=>!uuid.test(id||'')))invalid();
 return {path:'/api/community/trial/host/send',method:'POST',json:{sessionId:payload.sessionId,id:payload.id,text:payload.text,attachments}};
}
