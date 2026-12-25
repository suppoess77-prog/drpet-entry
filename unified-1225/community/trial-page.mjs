import {createOnboardingClient} from '../login/client.mjs?v=20261125-session-recovery1';
import {OPERATING_ORIGIN,PUBLISHABLE_KEY} from '../config.mjs';
import {startVoiceRecording} from './voice-recorder.mjs?v=20261124-community2';
import {readMessages,UUID} from './model.mjs?v=20261124-expansion1';
import {TRIAL_CURRENT,trialElement as el,trialButton as button,trialLink as link,newTrialToken,readTrialSessions,saveTrialSession,trialFetch,renderTrialMessages,trialAttachment,trialBenefits,signupHref} from './trial-common.mjs?v=20261124-growth1';

const app=document.getElementById('trial-app'),urls=new Set();
let local,tab;try{local=localStorage;tab=sessionStorage;}catch{}
let generation=0,cleanup=()=>{},current=null;
const client=createOnboardingClient({origin:OPERATING_ORIGIN,publishableKey:PUBLISHABLE_KEY,storage:tab,onExpire:()=>{}});
const date=value=>new Date(value).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',hour:'2-digit',minute:'2-digit'});
const state=(title,text)=>{const box=el('section',undefined,'trial-entry');box.append(el('span','닥터펫 초대 대화','trial-eyebrow'),el('h1',title),el('p',text,'trial-note'));app.replaceChildren(box);return box;};
const stop=()=>{generation++;cleanup();cleanup=()=>{};for(const url of urls)URL.revokeObjectURL(url);urls.clear();};
const save=row=>{current=row;return saveTrialSession(local,row);};
function savedSessions(){const rows=readTrialSessions(local);if(current&&!rows.some(row=>row.sessionId===current.sessionId))rows.push(current);return rows;}
function currentSaved(){const rows=savedSessions();let id;try{id=local?.getItem(TRIAL_CURRENT);}catch{}return rows.find(row=>row.sessionId===id)||rows.at(-1);}
function field(form,label,tag='input'){const wrap=el('label',label),input=el(tag);wrap.append(input);form.append(wrap);return input;}
function safeExternal(text,href){try{const u=new URL(href);if(u.protocol!=='https:'||u.username||u.password)return null;const a=link(text,u.href);a.target='_blank';a.rel='noopener noreferrer';return a;}catch{return null;}}
function loginLink(){return link('가입한 계정으로 로그인','/unified-1225/login/?community=1&view=trial');}
function errorState(error,row){stop();const box=state('대화를 다시 확인해 주세요',error.message||'초대 링크를 확인할 수 없습니다.');box.append(button('다시 확인',()=>row?void openSession(row):void start()),loginLink());if(row)box.append(trialBenefits(row.declaredKind));}

async function entry(token){
 stop();const run=generation,box=state('초대받은 공간을 확인하고 있어요','잠시만 기다려 주세요.');
 try{
  const invite=await trialFetch('preview',{body:{trialToken:token}});if(run!==generation)return;
  const existing=savedSessions().find(row=>row.invitationId===invite.invitationId&&!row.revokedAt);if(existing){try{tab?.removeItem('doctorpet.trial.invite.v1');}catch{}return openSession(existing);}
  box.replaceChildren(el('span','7일 체험 초대','trial-eyebrow'),el('h1',invite.title),el('p',invite.hostLabel+' 님이 초대했습니다.','trial-note'),el('p','이름을 남기고 바로 대화를 시작하세요. 정식 회원가입은 대화를 나눈 뒤 이어서 할 수 있어요.'));
  const form=el('form'),name=field(form,'대화에서 사용할 이름');name.required=true;name.maxLength=80;name.autocomplete='name';
  const org=field(form,'소속 병원·기업 (선택)');org.maxLength=120;org.autocomplete='organization';
  const kind=field(form,'참여 유형','select');kind.required=true;if(invite.targetKind==='GROUP'){const option=el('option','참여 유형을 선택해 주세요');option.value='';option.disabled=true;option.selected=true;kind.append(option);}for(const [value,label]of invite.targetKind==='CONTACT'?[['ENTERPRISE','기업 담당자']]:[['CLINICAL','동물병원·수의사'],['ENTERPRISE','기업 담당자']]){const option=el('option',label);option.value=value;kind.append(option);}
  const checkLabel=el('label',undefined,'trial-check'),consent=el('input');consent.type='checkbox';consent.required=true;checkLabel.append(consent,el('span','이름·소속과 대화·첨부 자료가 초대한 분 및 이 공간의 참여자에게 표시되고 서버에 저장되는 것에 동의합니다.'));form.append(checkLabel);
  const status=el('p','체험 종료 · '+date(invite.expiresAt),'trial-status');status.setAttribute('role','status');const submit=button('이름 남기고 참여하기',null,'trial-button primary');submit.type='submit';form.append(status,submit);box.append(form,trialBenefits(kind.value));
  kind.addEventListener('change',()=>box.querySelector('.trial-benefits')?.replaceWith(trialBenefits(kind.value)));
  let pending;try{pending=JSON.parse(tab?.getItem('doctorpet.trial.join.v1')||'null');}catch{}
  if(pending?.invitationId===invite.invitationId&&pending.payload){name.value=typeof pending.payload.displayName==='string'?pending.payload.displayName:'';org.value=typeof pending.payload.organizationName==='string'?pending.payload.organizationName:'';if(['CLINICAL','ENTERPRISE'].includes(pending.payload.declaredKind))kind.value=pending.payload.declaredKind;name.disabled=true;org.disabled=true;kind.disabled=true;status.textContent='이전 참여 요청의 결과를 같은 정보로 다시 확인합니다.';}
  const guestToken=pending?.invitationId===invite.invitationId&&/^[a-f0-9]{64}$/.test(pending.guestToken||'')?pending.guestToken:newTrialToken();
  try{tab?.setItem('doctorpet.trial.join.v1',JSON.stringify({invitationId:invite.invitationId,guestToken,...(pending?.invitationId===invite.invitationId&&pending.payload?{payload:pending.payload}:{})}));}catch{}
  form.addEventListener('submit',async event=>{event.preventDefault();if(submit.disabled)return;submit.disabled=true;status.textContent='참여를 확인하고 있습니다.';
   const payload={trialToken:token,guestToken,displayName:name.value.trim(),organizationName:org.value.trim(),declaredKind:kind.value};
   try{tab?.setItem('doctorpet.trial.join.v1',JSON.stringify({invitationId:invite.invitationId,guestToken,payload}));}catch{}
   name.disabled=true;org.disabled=true;kind.disabled=true;
   try{const scope=await trialFetch('join',{body:payload});if(run!==generation)return;const row={...scope,guestToken,declaredKind:payload.declaredKind,organizationName:payload.organizationName};save(row);try{tab?.removeItem('doctorpet.trial.invite.v1');tab?.removeItem('doctorpet.trial.join.v1');}catch{}await openSession(row);}
   catch(error){if(run===generation){submit.disabled=false;status.textContent=error.message;if([400,403,404,410,429].includes(error.status)){name.disabled=false;org.disabled=false;kind.disabled=false;try{tab?.setItem('doctorpet.trial.join.v1',JSON.stringify({invitationId:invite.invitationId,guestToken}));}catch{}}else status.textContent+=' 처음 입력한 정보로 참여 결과를 다시 확인합니다.';}}
  });
 }catch(error){if(run===generation)errorState(error);}
}

async function connectAccount(row,status,run,signal){
 if(run!==generation)return;status.textContent='회원 상태를 확인하고 있습니다.';
 try{
  const restored=await client.restore();if(run!==generation)return;if(!restored){status.replaceChildren(el('span','회원가입·승인을 마친 계정으로 로그인해 주세요. '),loginLink());return;}
  const member=await client.status();if(run!==generation)return;if(member?.personStatus!=='ACTIVE'||member?.membershipState!=='ACTIVE'){status.textContent='현재 계정의 회원 승인을 기다리고 있습니다. 승인 후 이 화면에서 다시 연결해 주세요.';return;}
  const preview=await client.communityRequest('bootstrap',{}, {signal}).catch(()=>null);if(run!==generation)return;
  const label=preview?.displayName||'현재 로그인한 회원';
  status.replaceChildren(el('span',label+' 계정으로 이 체험을 이어받습니다. '));
  const requestId=crypto.randomUUID(),confirm=button('이 계정으로 대화 이어받기',async()=>{
   if(confirm.disabled||run!==generation)return;confirm.disabled=true;
   try{const result=await client.communityRequest('trial_claim',{requestId,guestToken:row.guestToken},{signal});if(run!==generation)return;if(!UUID.test(result?.room?.roomId||''))throw Error('연결된 대화를 확인해 주세요.');save({...row,guestToken:undefined,claimed:true,claimedRoomId:result.room.roomId});location.href='/unified-1225/community/?roomId='+result.room.roomId;}
   catch(error){if(run!==generation)return;confirm.disabled=false;status.replaceChildren(el('span',error.code==='COMMUNITY_TRIAL_CONTACT_ALREADY_CONNECTED'?'이미 연결된 회원 대화가 있습니다. 기존 대화는 내 목록에서 열고, 현재 체험 기록은 이 화면에서 확인해 주세요.':error.message),link('내 대화 목록','/unified-1225/community/'));}
  },'trial-button primary');status.append(confirm);
 }catch(error){if(run===generation)status.textContent=error.message;}
}

async function openSession(row){
 stop();const run=generation;current=row;
 if(row.claimedRoomId){const box=state('회원 대화로 이어갈 수 있어요',row.name||'초대받은 대화');box.append(link('내 대화 열기','/unified-1225/community/?roomId='+row.claimedRoomId,'trial-button primary'),loginLink(),button('다른 체험 대화',showSessions));return;}
 state('대화를 불러오고 있어요',row.name||'초대받은 공간');
 let scope;try{scope=await trialFetch('session',{body:{guestToken:row.guestToken}});}catch(error){if(run===generation)errorState(error,row);return;}
 if(run!==generation)return;
 if(scope.claimed){save({...row,guestToken:undefined,claimedRoomId:scope.roomId,claimed:true});return openSession(current);}
 row={...row,...scope};const persisted=save(row);app.replaceChildren();
 const head=el('header',undefined,'trial-chat-head'),headText=el('div');headText.append(el('span','초대 체험 · '+date(row.expiresAt)+'까지','trial-pill'),el('h1',row.name),el('p',row.displayName+' · 초대받은 공간만 이용합니다.','trial-note'));head.append(headText,button('내 체험 목록',showSessions));app.append(head);
 if(!persisted)app.append(el('p','브라우저 저장을 사용할 수 없습니다. 이 창을 닫으면 체험 대화로 다시 들어가기 어려울 수 있어요.','trial-status'));
 const nav=el('nav',undefined,'trial-tabs');nav.setAttribute('aria-label','체험 대화 메뉴');const chat=el('section'),panel=el('section',undefined,'trial-cards'),messages=el('div',undefined,'trial-messages'),older=button('이전 대화',()=>void loadChat(true));older.hidden=true;
 messages.setAttribute('aria-label','대화 내용');chat.append(older,messages);panel.hidden=true;app.append(nav,chat,panel);
 let active='chat',rows=[],cursor=null,loading=false,timer,recording=null,pendingSend=null,queued=[],messageSignature='',lastActivity=0;
 const abort=new AbortController();
 const download=file=>trialFetch('media/'+file.id,{headers:{'x-trial-token':row.guestToken},blob:true,signal:abort.signal});
 function setStatus(text){status.textContent=text;}
 const form=el('form',undefined,'trial-compose'),text=el('textarea');text.placeholder='첫 인사부터 편하게 나눠 보세요.';text.maxLength=1200;text.setAttribute('aria-label','메시지');
 const draftKey='doctorpet.trial.draft.v1:'+row.sessionId;try{text.value=local?.getItem(draftKey)||'';}catch{}
 text.addEventListener('input',()=>{try{local?.setItem(draftKey,text.value);}catch{}});
 const selected=el('div',undefined,'trial-selected'),actions=el('div',undefined,'trial-actions'),attachments=el('div',undefined,'trial-actions'),fileInput=el('input');fileInput.type='file';fileInput.multiple=true;fileInput.accept='image/jpeg,image/png,image/webp,audio/*,application/pdf';fileInput.hidden=true;
 const add=button('사진·자료',()=>fileInput.click()),voice=button('음성',async()=>{
  if(recording){await recording.stop().catch(()=>{});return;}
  voice.disabled=true;try{const recorder=await startVoiceRecording();if(run!==generation){recorder.cancel();return;}recording=recorder;voice.textContent='녹음 끝내기';voice.disabled=false;setStatus('음성을 녹음하고 있어요. 최대 60초입니다.');
   recorder.finished.then(file=>{if(run===generation){addFiles([file]);setStatus('녹음이 첨부되었습니다. 보내기를 눌러 전송하세요.');}}).catch(error=>{if(run===generation&&error.name!=='AbortError')setStatus(error.message);}).finally(()=>{if(run===generation){recording=null;voice.textContent='음성';voice.disabled=false;}});
  }catch(error){if(run===generation){voice.disabled=false;setStatus(error.message);}}
 });
 const send=button('보내기',null,'trial-button primary');send.type='submit';const status=el('p','','trial-status');status.setAttribute('role','status');attachments.append(add,voice,fileInput);actions.append(attachments,send);form.append(text,selected,actions,status);chat.append(form,el('p','체험 첨부: 사진·음성·PDF, 파일당 5 MB·전체 10개까지','trial-note'));
 function paintSelected(){selected.replaceChildren();for(const item of queued)selected.append(button(item.file.name+' ×',()=>{if(pendingSend)return;queued=queued.filter(x=>x!==item);paintSelected();}));}
 function addFiles(files){for(const file of files){const type=file.type.split(';')[0];if(!['image/jpeg','image/png','image/webp','audio/webm','audio/mp4','audio/ogg','audio/mpeg','audio/wav','application/pdf'].includes(type)){setStatus('사진·음성·PDF 파일을 선택해 주세요.');continue;}if(file.size<1||file.size>5*1024*1024||queued.length>=10){setStatus('체험 첨부는 파일당 5 MB, 최대 10개입니다.');continue;}queued.push({id:crypto.randomUUID(),file,uploaded:false});}paintSelected();}
 fileInput.addEventListener('change',()=>{addFiles([...fileInput.files]);fileInput.value='';});
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(send.disabled||recording)return;if(!pendingSend&&!text.value.trim()&&!queued.length)return;
  if(!pendingSend)pendingSend={id:crypto.randomUUID(),text:text.value.trim(),files:[...queued]};const outgoing=pendingSend;
  send.disabled=true;text.disabled=true;add.disabled=true;voice.disabled=true;setStatus('전송하고 있습니다.');
  try{for(const item of outgoing.files){if(item.uploaded)continue;await trialFetch('upload',{body:item.file,headers:{'content-type':item.file.type.split(';')[0],'x-trial-token':row.guestToken,'x-media-id':item.id,'x-media-bytes':String(item.file.size),'x-media-name':encodeURIComponent(item.file.name)},signal:abort.signal});item.uploaded=true;}
   await trialFetch('send',{body:{guestToken:row.guestToken,id:outgoing.id,text:outgoing.text,attachments:outgoing.files.map(item=>item.id)},signal:abort.signal});if(run!==generation)return;pendingSend=null;queued=[];text.value='';try{local?.removeItem(draftKey);}catch{}paintSelected();send.textContent='보내기';setStatus('전송했습니다.');await loadChat();
  }catch(error){if(run===generation){send.textContent='다시 보내기';setStatus(error.message+' 같은 메시지를 다시 확인해 전송합니다.');}}
  finally{if(run===generation){send.disabled=false;text.disabled=!!pendingSend;add.disabled=!!pendingSend;voice.disabled=!!pendingSend;}}
 });
 const claimStatus=el('p','','trial-status');claimStatus.setAttribute('role','status');const benefitBar=el('aside',undefined,'trial-benefit-bar'),signup=el('div',undefined,'trial-signup-row');signup.append(el('span','가입하면 소모임·홍보 혜택까지'),link('무료 회원가입',signupHref(row.declaredKind),'trial-button primary'));benefitBar.append(signup,trialBenefits(row.declaredKind),button('가입한 계정으로 대화 이어받기',()=>void connectAccount(row,claimStatus,run,abort.signal)),claimStatus);app.append(benefitBar);
 async function loadChat(previous=false){
  if(loading||run!==generation)return;loading=true;older.disabled=true;
  try{const data=await trialFetch('messages',{body:{guestToken:row.guestToken,...(previous&&cursor?{before:cursor}:{})},signal:abort.signal});if(run!==generation)return;
   const incoming=readMessages(data,row),map=new Map(rows.map(item=>[item.id,item]));for(const item of incoming)map.set(item.id,item);rows=[...map.values()].sort((a,b)=>a.seq-b.seq).slice(-500);
   if(previous||!messageSignature)cursor=data.nextBefore;older.hidden=!cursor;
   const signature=rows.map(item=>item.id+':'+item.seq).join(',');if(signature!==messageSignature){const nearEnd=messages.scrollHeight-messages.scrollTop-messages.clientHeight<100;const oldHeight=messages.scrollHeight;renderTrialMessages(messages,rows,row.personId,download,urls);if(previous)messages.scrollTop+=messages.scrollHeight-oldHeight;else if(nearEnd||!messageSignature)messages.scrollTop=messages.scrollHeight;messageSignature=signature;}lastActivity=Date.now();
  }catch(error){if(run===generation&&error.name!=='AbortError'){if(error.code==='TRIAL_ALREADY_CLAIMED')void openSession(row);else if([401,403,410].includes(error.status))errorState(error,row);else setStatus(error.message);}}
  finally{loading=false;if(run===generation)older.disabled=false;}
 }
 async function command(operation,payload,buttonNode){buttonNode.disabled=true;try{await trialFetch('workspace',{body:{guestToken:row.guestToken,operation,requestId:crypto.randomUUID(),payload},signal:abort.signal});if(run===generation)await loadPanel();}catch(error){if(run===generation)panel.prepend(el('p',error.message,'trial-status'));}finally{buttonNode.disabled=false;}}
 async function loadPanel(){
  const section=active;if(section==='chat')return;panel.replaceChildren(el('p','불러오고 있습니다.','trial-note'));
  try{const data=await trialFetch('workspace',{body:{guestToken:row.guestToken,section},signal:abort.signal});if(run!==generation||active!==section)return;
   if(data.roomId!==row.roomId||data.admissionId!==row.admissionId||!Array.isArray(data.items))throw Error('현재 공간의 내용을 다시 확인해 주세요.');panel.replaceChildren();
   for(const item of data.items){const card=el('article',undefined,'trial-card');if(section==='materials'){card.append(el('h3',item.senderName||'참여자'),el('p',item.text||''));for(const file of item.attachments||[])card.append(trialAttachment(file,download,urls));}
    else{card.append(el('h3',item.title||''));if(section==='notices')card.append(el('p',item.body||''));
     if(section==='events'){card.append(el('p',date(item.startsAt)+(item.place?' · '+item.place:'')),el('p',item.description||''));const eventActions=el('div',undefined,'trial-actions');for(const [value,label]of [['GOING','참석'],['MAYBE','미정'],['DECLINED','불참']]){const b=button(label+(item.myResponse===value?' ✓':''),()=>void command('event_rsvp',{itemId:item.id,response:value},b));b.disabled=item.state!=='ACTIVE';eventActions.append(b);}for(const [label,href]of [['지도 보기',item.mapUrl],['예약 안내',item.reservationUrl]]){const a=safeExternal(label,href);if(a)eventActions.append(a);}card.append(eventActions);}
     if(section==='polls'){card.append(el('p',item.state==='CLOSED'?'종료된 투표':item.closesAt?'마감 · '+date(item.closesAt):'진행 중','trial-note'));for(const option of item.options||[]){const b=button(option.label+' · '+option.votes+'표'+(item.myOptionId===option.id?' ✓':''),()=>void command('poll_vote',{itemId:item.id,optionId:option.id},b));b.disabled=item.state==='CLOSED';card.append(b);}}
    }panel.append(card);
   }if(!panel.children.length)panel.append(el('p','참여한 이후 공유된 내용이 아직 없습니다.','trial-empty'));if(data.nextBefore)panel.append(el('p','최근 50개 항목을 표시합니다.','trial-note'));
  }catch(error){if(run===generation&&active===section&&error.name!=='AbortError')panel.replaceChildren(el('p',error.message,'trial-status'),button('다시 확인',()=>void loadPanel()));}
 }
 for(const [id,label]of [['chat','대화'],['notices','공지'],['events','일정'],['polls','투표'],['materials','자료']]){const b=button(label,()=>{active=id;for(const child of nav.children)child.setAttribute('aria-selected',String(child===b));chat.hidden=id!=='chat';panel.hidden=id==='chat';if(id==='chat')void loadChat();else void loadPanel();});b.setAttribute('aria-selected',String(id==='chat'));nav.append(b);}
 const visible=()=>{if(!document.hidden&&Date.now()-lastActivity>4500&&active==='chat')void loadChat();};document.addEventListener('visibilitychange',visible);timer=setInterval(visible,6000);
 cleanup=()=>{abort.abort();clearInterval(timer);document.removeEventListener('visibilitychange',visible);recording?.cancel();};await loadChat();
}

function showSessions(){stop();const box=state('내 체험 대화','이 브라우저에서 참여한 초대 대화입니다.');const rows=savedSessions();if(!rows.length){box.append(el('p','초대한 분에게 받은 링크 전체를 열어 주세요.'),link('닥터펫 홈','/unified-1225/home/'));return;}for(const row of rows.reverse()){const card=el('div',undefined,'trial-host-row'),text=el('div');text.append(el('strong',row.name||'초대 대화'),el('p',row.claimedRoomId?'회원 대화로 연결됨':'체험 종료 · '+date(row.expiresAt)));card.append(text,button('열기',()=>void openSession(row)));box.append(card);}}
async function start(){let token=location.hash.slice(1);if(location.hash)history.replaceState(history.state,'',location.pathname);if(/^[a-f0-9]{64}$/.test(token)){try{tab?.setItem('doctorpet.trial.invite.v1',JSON.stringify({token,expires:Date.now()+1800000}));}catch{}}else{try{const pending=JSON.parse(tab?.getItem('doctorpet.trial.invite.v1')||'null');token=pending?.expires>Date.now()?pending.token:'';}catch{token='';}}
 if(/^[a-f0-9]{64}$/.test(token))return entry(token);const row=currentSaved();if(row)return openSession(row);showSessions();}
window.addEventListener('pagehide',stop);window.addEventListener('pageshow',event=>{if(event.persisted)void start();});void start();
