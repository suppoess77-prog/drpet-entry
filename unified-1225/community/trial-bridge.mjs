import {trialElement as el,trialButton as button,trialLink as link,renderTrialMessages} from './trial-common.mjs?v=20261124-growth1';
import {startVoiceRecording} from './voice-recorder.mjs?v=20261124-community2';
import {readMessages,fileIssue,UUID} from './model.mjs?v=20261124-expansion1';

export async function mountTrialHost({container,client,isCurrent=()=>true,onError=()=>{},room=null}){
 if(!document.querySelector('link[data-trial-style]')){const style=document.createElement('link');style.rel='stylesheet';style.href='/unified-1225/community/trial.css?v=20261124-growth1';style.dataset.trialStyle='1';document.head.append(style);}
 let alive=true,generation=0,timer=null,controller=new AbortController(),recording=null,rows=[],active=null,loading=false,signature='',cursor=null;
 const urls=new Set(),current=run=>alive&&isCurrent()&&run===generation;
 const date=value=>new Date(value).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
 const stop=()=>{generation++;clearInterval(timer);controller.abort();controller=new AbortController();recording?.cancel();recording=null;loading=false;for(const url of urls)URL.revokeObjectURL(url);urls.clear();};
 async function list(){
  stop();active=null;const run=generation;container.replaceChildren(el('p','체험 참가자를 불러오고 있습니다.','trial-note'));
  try{const data=await client.communityMembership('trial_sessions',room?{roomId:room.roomId,admissionId:room.admissionId}:{},{signal:controller.signal});if(!current(run))return;
   container.replaceChildren(el('p','초대받은 공간에서 체험 중인 분들입니다. 체험 대화는 정식 회원 목록과 구분해 관리합니다.','trial-note'));
   const invitations=new Map((data.invitations||[]).map(invite=>[invite.id,invite]));const holder=el('div',undefined,'trial-host-list');container.append(button('새로고침',()=>void list()),holder);
   for(const item of data.sessions||[]){if(!UUID.test(item.sessionId||''))continue;const invite=invitations.get(item.invitationId),revoked=item.revokedAt||invite?.revokedAt,expired=Date.parse(item.expiresAt)<=Date.now()||Date.parse(invite?.expiresAt)<=Date.now();const card=el('article',undefined,'trial-host-row'),info=el('div'),tools=el('div',undefined,'trial-actions');info.append(el('strong',item.displayName||'체험 참가자'),el('p',item.organizationName||'소속 미입력'),el('p',item.claimedAt?'회원 전환 완료':revoked?'체험 종료':expired?'체험 기간 만료':'체험 중 · '+date(item.expiresAt)+'까지'));
    if(item.claimedAt)tools.append(link('회원 대화 열기','/unified-1225/community/?roomId='+item.roomId));
    else if(!revoked&&!expired){tools.append(button('대화 열기',()=>void open(item)),button('체험 종료',()=>revoke(item)));}
    card.append(info,tools);holder.append(card);
   }if(!holder.children.length)holder.append(el('p','아직 체험으로 참여한 분이 없습니다. 체험 초대를 만든 뒤 링크를 전달해 주세요.','trial-empty'));
  }catch(error){if(current(run)&&error.name!=='AbortError'){container.replaceChildren(el('p',error.message,'trial-status'),button('다시 확인',()=>void list()));if(error.status===401)onError(error);}}
 }
 function revoke(item){
  stop();const run=generation;container.replaceChildren(el('h3','체험 이용 종료'),el('p',(item.displayName||'참가자')+' 님의 체험 접근을 종료합니다. 저장된 대화를 삭제하거나 다른 참가자의 체험을 종료하지 않습니다.','trial-note'));
  const form=el('form'),label=el('label','종료 사유'),reason=el('textarea');reason.required=true;reason.maxLength=1000;reason.setAttribute('aria-label','종료 사유');label.append(reason);const status=el('p','','trial-status'),submit=button('체험 종료',null,'trial-button primary');submit.type='submit';form.append(label,status,submit,button('돌아가기',()=>void list()));container.append(form);const requestId=crypto.randomUUID();
  form.addEventListener('submit',async event=>{event.preventDefault();if(submit.disabled)return;submit.disabled=true;try{await client.communityMembership('revoke_trial_session',{requestId,sessionId:item.sessionId,reason:reason.value.trim()});if(current(run))await list();}catch(error){if(current(run)){status.textContent=error.message;submit.disabled=false;}}});
 }
 async function open(item){
  stop();active=item;rows=[];cursor=null;signature='';const run=generation,abort=controller;container.replaceChildren();container.classList.add('trial-host-chat');
  const head=el('div',undefined,'trial-chat-head'),info=el('div');info.append(el('h3',item.displayName||'체험 참가자'),el('p',(item.organizationName||'소속 미입력')+' · '+date(item.expiresAt)+'까지','trial-note'));head.append(info,button('참가자 목록',()=>void list()));
  const messages=el('div',undefined,'trial-messages'),older=button('이전 대화',()=>void load(true));older.hidden=true;
  const form=el('form',undefined,'trial-compose'),text=el('textarea');text.placeholder='체험 참가자에게 답장을 남겨 주세요.';text.maxLength=1200;text.setAttribute('aria-label','체험 대화 답장');text.style.width='100%';
  const selected=el('div',undefined,'trial-selected'),status=el('p','','trial-status');status.setAttribute('role','status');const actions=el('div',undefined,'trial-actions'),file=el('input');file.type='file';file.multiple=true;file.hidden=true;const attach=button('사진·자료',()=>file.click()),send=button('보내기',null,'trial-button primary');send.type='submit';
  let pending=null,files=[],personId=null,admissionId=null,historyFromMs=null;
  const voice=button('음성',async()=>{if(recording){await recording.stop().catch(()=>{});return;}voice.disabled=true;try{const recorder=await startVoiceRecording();if(!current(run)){recorder.cancel();return;}recording=recorder;voice.textContent='녹음 끝내기';voice.disabled=false;status.textContent='최대 60초 동안 녹음합니다.';recorder.finished.then(result=>{if(current(run)){addFiles([result]);status.textContent='녹음이 첨부되었습니다. 보내기를 눌러 주세요.';}}).catch(error=>{if(current(run)&&error.name!=='AbortError')status.textContent=error.message;}).finally(()=>{if(current(run)){recording=null;voice.textContent='음성';voice.disabled=false;}});}catch(error){if(current(run)){voice.disabled=false;status.textContent=error.message;}}});
  actions.append(attach,voice,file,send);form.append(text,selected,actions,status);container.append(head,older,messages,form);
  function paintFiles(){selected.replaceChildren();for(const item of files)selected.append(button(item.file.name+' ×',()=>{if(pending)return;files=files.filter(x=>x!==item);paintFiles();}));}
  function addFiles(incoming){for(const item of incoming){const issue=fileIssue(item);if(issue||item.size>20*1024*1024||files.length>=10){status.textContent=issue||'첨부는 파일당 20 MB, 한 번에 10개까지입니다.';continue;}files.push({id:crypto.randomUUID(),file:item,uploaded:false});}paintFiles();}
  file.addEventListener('change',()=>{addFiles([...file.files]);file.value='';});
  const download=attachment=>client.communityRequest('trial_host_download',{sessionId:item.sessionId,id:attachment.id},{signal:abort.signal});
  async function load(previous=false){
   if(!current(run)||loading)return;loading=true;older.disabled=true;
   try{const data=await client.communityRequest('trial_host_messages',{sessionId:item.sessionId,...(previous&&cursor?{before:cursor}:{})},{signal:abort.signal});if(!current(run))return;
    if(data.roomId!==item.roomId||!UUID.test(data.personId||'')||!UUID.test(data.admissionId||'')||!Number.isSafeInteger(data.historyFromMs))throw Error('현재 체험 대화를 다시 확인해 주세요.');
    if(personId&&(personId!==data.personId||admissionId!==data.admissionId||historyFromMs!==data.historyFromMs)){rows=[];cursor=null;signature='';messages.replaceChildren();}
    personId=data.personId;admissionId=data.admissionId;historyFromMs=data.historyFromMs;
    const incoming=readMessages(data,{personId,roomId:item.roomId,admissionId:data.admissionId}),map=new Map(rows.map(row=>[row.id,row]));for(const row of incoming)map.set(row.id,row);rows=[...map.values()].sort((a,b)=>a.seq-b.seq).slice(-500);
    if(previous||!signature)cursor=data.nextBefore;older.hidden=!cursor;const next=rows.map(row=>row.id+':'+row.seq).join(',');
    if(next!==signature){const bottom=messages.scrollHeight-messages.scrollTop-messages.clientHeight<100,oldHeight=messages.scrollHeight;renderTrialMessages(messages,rows,personId,download,urls);if(previous)messages.scrollTop+=messages.scrollHeight-oldHeight;else if(bottom||!signature)messages.scrollTop=messages.scrollHeight;signature=next;}
   }catch(error){if(current(run)&&error.name!=='AbortError'){if([401,403,410].includes(error.status)){stop();container.replaceChildren(el('p',error.message,'trial-status'),button('참가자 목록',()=>void list()));if(error.status===401)onError(error);}else status.textContent=error.message;}}
   finally{if(current(run)){loading=false;older.disabled=false;}}
  }
  form.addEventListener('submit',async event=>{event.preventDefault();if(send.disabled||recording)return;if(!pending&&!text.value.trim()&&!files.length)return;if(!pending)pending={id:crypto.randomUUID(),text:text.value.trim(),files:[...files]};const outgoing=pending;send.disabled=true;text.disabled=true;attach.disabled=true;voice.disabled=true;status.textContent='전송하고 있습니다.';
   try{for(const entry of outgoing.files){if(!current(run))return;if(!entry.uploaded){await client.communityRequest('trial_host_upload',{sessionId:item.sessionId,id:entry.id,file:entry.file},{signal:abort.signal});if(!current(run))return;entry.uploaded=true;}}
    if(!current(run))return;await client.communityRequest('trial_host_send',{sessionId:item.sessionId,id:outgoing.id,text:outgoing.text,attachments:outgoing.files.map(entry=>entry.id)},{signal:abort.signal});if(!current(run))return;pending=null;files=[];text.value='';paintFiles();send.textContent='보내기';status.textContent='전송했습니다.';await load();
   }catch(error){if(current(run)){status.textContent=error.message;send.textContent='다시 보내기';}}
   finally{if(current(run)){send.disabled=false;text.disabled=!!pending;attach.disabled=!!pending;voice.disabled=!!pending;}}
  });
  timer=setInterval(()=>{if(!document.hidden&&current(run))void load();},6000);await load();
 }
 await list();return {dispose(){if(!alive)return;alive=false;stop();container.classList.remove('trial-host-chat');}};
}
