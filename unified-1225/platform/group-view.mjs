import {customerLink,legacyOrigin,publicOrigin} from '../shared/customer-links.mjs';
const tokenPattern=/^[a-f0-9]{64}$/i;
const uuidPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

// Server-backed continuation of the existing group functions. This module never
// reads, clears or migrates the browser's previous temporary group records.
export async function mountOperatingGroups({host,client,room,isCurrent=()=>true,onBack,onLocalRecords}){
 const d=host.ownerDocument,win=d.defaultView;
 let alive=true,generation=0,listGeneration=0,selected=null,writeEnabled=false,sendKey=null,sendBody='';
 const current=()=>alive&&isCurrent()&&client.signedIn===true;
 const el=(tag,text,className)=>{const node=d.createElement(tag);if(text!==undefined)node.textContent=text;if(className)node.className=className;return node;};
 const button=(text,run,secondary=true)=>{const node=el('button',text,secondary?'dp-group-secondary':'dp-group-primary');node.type='button';if(run)node.addEventListener('click',run);return node;};
 const style=el('link');style.rel='stylesheet';style.href=new URL('./group-view.css?v=20261122-platform-runtime',import.meta.url).href;d.head.append(style);
 const root=el('section',undefined,'dp-server-groups'),head=el('header',undefined,'dp-group-heading'),eyebrow=el('p','동료와 함께하는 닥터펫','dp-group-eyebrow');
 head.append(eyebrow,el('h1','동료 초대 · 그룹방 · 소모임방'),el('p','함께할 동료를 초대하고, 같은 그룹에서 소식을 나누세요.'));
 const actions=el('div',undefined,'dp-group-actions');actions.append(button('홈으로',()=>onBack?.()));
 if(onLocalRecords)actions.append(button('이 브라우저의 임시 기록',()=>onLocalRecords()));
 const status=el('p','그룹방을 확인하고 있습니다.','dp-group-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const tools=el('div',undefined,'dp-group-tools'),layout=el('div',undefined,'dp-group-layout'),list=el('nav',undefined,'dp-group-list'),main=el('section',undefined,'dp-group-main');
 list.setAttribute('aria-label','내 그룹방');main.setAttribute('aria-label','선택한 그룹방');layout.append(list,main);root.append(head,actions,status,tools,layout);host.replaceChildren(root);
 const showError=error=>{if(!current())return;status.textContent=error?.message||'그룹방을 확인할 수 없습니다. 다시 시도해 주세요.';if([401,403].includes(error?.status)){main.replaceChildren();selected=null;}};
 const request=(operation,payload={},options)=>client.platformRequest(operation,payload,options);
 const field=(form,labelText,tag='input',attributes={})=>{const label=el('label',labelText),input=el(tag);for(const[k,v]of Object.entries(attributes)){if(k in input)input[k]=v;else input.setAttribute(k,v);}label.append(input);form.append(label);return input;};

 async function command(type,payload,key){
  const result=await request('group.command',{commandType:type,payload},{requestKey:key});
  if(result?.status!=='COMPLETED')throw Error('처리 결과를 다시 확인해 주세요.');
  return result;
 }
 function commandForm(summary,label,type,payloadOf,fields){
  const details=el('details'),heading=el('summary',summary),form=el('form');details.append(heading,form);let key=null,lastBody='';
  const controls=fields(form),submit=button(label,null,false);submit.type='submit';form.append(submit);
  form.addEventListener('submit',async event=>{
   event.preventDefault();if(!current()||!writeEnabled||submit.disabled)return;
   let payload;try{payload=payloadOf(controls);}catch(error){showError(error);return;}
   const serialized=JSON.stringify(payload);if(serialized!==lastBody||!key){lastBody=serialized;key=crypto.randomUUID();}
   submit.disabled=true;status.textContent='저장하고 있습니다.';
   try{const result=await command(type,payload,key);if(!current())return;key=null;form.reset();details.open=false;await refresh();if(type==='CREATE_GROUP')await openGroup(result.resourceId);status.textContent=type==='CREATE_GROUP'?'그룹방을 만들었습니다.':'초대를 수락했습니다.';}
   catch(error){showError(error);}finally{if(current())submit.disabled=false;}
  });return details;
 }
 function setupTools(){
  tools.replaceChildren();
  if(writeEnabled){
   tools.append(commandForm('새 소모임 만들기','소모임 만들기','CREATE_GROUP',v=>({name:v.name.value.trim(),description:v.description.value.trim()}),form=>({name:field(form,'소모임 이름','input',{required:true,minLength:2,maxLength:80,placeholder:'예: 지역 동물병원 원장 모임'}),description:field(form,'모임 소개','textarea',{rows:3,maxLength:500,placeholder:'어떤 이야기를 나눌 모임인가요?'})})));
   tools.append(commandForm('받은 초대로 참여하기','초대 수락','ACCEPT_GROUP_INVITATION',v=>{const token=v.token.value.trim();if(!tokenPattern.test(token))throw Error('받은 초대 코드를 그대로 붙여 넣어 주세요.');return{invitationToken:token};},form=>({token:field(form,'초대 코드','input',{required:true,maxLength:64,autoComplete:'off',spellcheck:false,placeholder:'받은 초대 코드를 붙여 넣으세요.'})})));
  }
  tools.append(button('내 추천 현황',showReferrals),button('목록 새로고침',()=>void refresh()));
 }
 async function refresh(){
  const run=++listGeneration;
  try{
   const result=await request('group.list-own');if(!current()||run!==listGeneration)return;
   const groups=Array.isArray(result)?result:result?.groups;if(!Array.isArray(groups))throw Error('그룹 목록을 확인할 수 없습니다.');
   list.replaceChildren();
   if(!groups.length){list.append(el('p','아직 참여한 그룹방이 없습니다. 초대를 받거나 새 소모임을 만들어 보세요.','dp-group-empty'));main.replaceChildren();selected=null;generation++;}
   else if(selected&&!groups.some(group=>group.id===selected.id)){main.replaceChildren();selected=null;generation++;}
   for(const group of groups){
    if(!uuidPattern.test(group?.id)||!uuidPattern.test(group?.room_id))throw Error('그룹 정보를 확인할 수 없습니다.');
    const item=button('',()=>void openGroup(group.id));item.className='dp-group-list-item';item.dataset.groupId=group.id;
    item.append(el('strong',group.name||'그룹방'),el('span',`${group.group_type==='REFERRAL_DEFAULT'?'추천 그룹':'소모임'} · ${group.member_count}명`));
    if(group.id===selected?.id)item.setAttribute('aria-current','true');list.append(item);
   }
   status.textContent=groups.length?`참여 중인 그룹 ${groups.length}개`:'새로운 동료와 연결해 보세요.';
  }catch(error){showError(error);}
 }
 async function showReferrals(){
  const run=++generation;selected=null;main.replaceChildren(el('p','추천 현황을 확인하고 있습니다.'));
  try{
   const result=await request('referral.read-own');if(!current()||run!==generation)return;
   main.replaceChildren(el('h2','내 추천 현황'),el('p',`직접 연결 ${result.directCount??0}명 · 확인된 연결 ${result.totalCount??0}명`));
   if(result.referredBy)main.append(el('p',`나를 초대한 동료: ${result.referredBy}`));
   const rows=el('ul',undefined,'dp-group-referrals');for(const row of result.tree||[])rows.append(el('li',`${row.referred_name||'동료 회원'} · ${row.level}단계`));main.append(rows);
   if(result.truncated)main.append(el('p','연결이 많아 일부만 표시합니다.'));
   if(result.shareLinkAvailable&&typeof result.link==='string'){
    const url=new URL(result.link);
    if([legacyOrigin,publicOrigin].includes(url.origin)&&url.pathname==='/unified-1225/onboarding/')url.pathname='/unified-1225/signup-review/';
    const link=customerLink(url,'referral');
    if(link)main.append(button('내 추천 링크 복사',()=>copy(link,'추천 링크를 복사했습니다.')));
   }
  }catch(error){showError(error);}
 }
 async function copy(value,message){try{await win.navigator.clipboard.writeText(value);if(current())status.textContent=message;}catch{if(current())status.textContent='복사가 어려우면 표시된 내용을 직접 선택해 복사해 주세요.';}}
 async function openGroup(groupId){
  const run=++generation;main.replaceChildren(el('p','그룹방을 열고 있습니다.'));
  try{
   const group=await request('group.read-detail',{groupId});if(!current()||run!==generation)return;
   if(!uuidPattern.test(group?.id)||!uuidPattern.test(group?.room_id)||!Array.isArray(group.members))throw Error('그룹 정보를 확인할 수 없습니다.');
   selected=group;sendKey=null;sendBody='';main.replaceChildren();for(const item of list.querySelectorAll('[data-group-id]')){if(item.dataset.groupId===group.id)item.setAttribute('aria-current','true');else item.removeAttribute('aria-current');}
   const heading=el('div',undefined,'dp-group-chat-heading');heading.append(el('h2',group.name||'그룹방'),el('p',group.description||`${group.members.length}명의 동료와 함께하는 공간`));main.append(heading);
   const members=el('details'),summary=el('summary',`함께하는 동료 ${group.members.length}명`),names=el('ul');members.append(summary,names);
   for(const member of group.members)names.append(el('li',`${member.display_name||'동료 회원'}${member.group_role==='OWNER'?' · 방장':''}`));main.append(members);
   const controls=el('div',undefined,'dp-group-actions');main.append(controls);
   if(writeEnabled&&group.group_role==='OWNER'){
    const invite=button('동료 초대 코드 만들기',async()=>{
     if(!current()||selected?.id!==group.id||invite.disabled)return;invite.disabled=true;
     const key=invite.dataset.requestKey||(invite.dataset.requestKey=crypto.randomUUID());
     try{const result=await command('CREATE_GROUP_INVITATION',{groupId:group.id},key);if(!current()||selected?.id!==group.id)return;
      if(!tokenPattern.test(result.invitationToken||'')){status.textContent='초대는 생성됐지만 코드 응답을 다시 받을 수 없습니다. 새 코드를 만들려면 다시 눌러 주세요.';delete invite.dataset.requestKey;return;}
      const box=el('div',undefined,'dp-group-invite');box.append(el('p','함께할 동료에게 이 초대 코드를 전달해 주세요.'));
      const code=field(box,'초대 코드','input',{value:result.invitationToken,readOnly:true,autoComplete:'off'});box.append(button('초대 코드 복사',()=>copy(code.value,'초대 코드를 복사했습니다.')));main.querySelector('.dp-group-invite')?.remove();controls.after(box);delete invite.dataset.requestKey;status.textContent='초대 코드를 만들었습니다.';
     }catch(error){showError(error);}finally{if(current())invite.disabled=false;}
    });controls.append(invite);
   }
   if(writeEnabled)main.append(management(group));
   if(group.group_type!=='COMMUNITY'){main.append(el('p','추천을 통해 연결된 동료 목록입니다. 대화는 소모임방에서 나눠 보세요.'));return;}
   const messages=el('ol',undefined,'dp-group-messages');messages.setAttribute('aria-label','그룹 대화');messages.setAttribute('aria-live','polite');main.append(messages);
   const reload=button('대화 새로고침',()=>void readMessages(group,messages,run));controls.append(reload);
   if(writeEnabled){
    const form=el('form',undefined,'dp-group-composer'),input=field(form,'동료에게 전할 이야기','textarea',{rows:2,maxLength:1000,required:true,placeholder:'소식을 남겨 주세요.'}),submit=button('보내기',null,false);submit.type='submit';form.append(submit);main.append(form);
    form.addEventListener('submit',async event=>{
     event.preventDefault();if(!current()||selected?.id!==group.id||submit.disabled)return;const body=input.value.trim();if(!body)return;
     if(body!==sendBody||!sendKey){sendBody=body;sendKey=crypto.randomUUID();}submit.disabled=true;
     try{await request('group.chat',{roomId:group.room_id,operation:'send',payload:{body,requestId:sendKey}},{requestKey:sendKey});if(!current()||selected?.id!==group.id)return;sendKey=null;input.value='';await readMessages(group,messages,run);status.textContent='이야기를 보냈습니다.';}
     catch(error){showError(error);}finally{if(current())submit.disabled=false;}
    });
   }
   await readMessages(group,messages,run);
  }catch(error){showError(error);}
 }
 function management(group){
  const details=el('details',undefined,'dp-group-management');details.append(el('summary',group.group_role==='OWNER'?'모임 관리':'참여 관리'));
  function formFor(type,label,payloadOf,build){
   const form=el('form'),controls=build?.(form),submit=button(label,null);submit.type='submit';form.append(submit);let key=null,last='';
   form.addEventListener('submit',async event=>{
    event.preventDefault();if(!current()||!writeEnabled||selected?.id!==group.id||submit.disabled)return;
    const payload=payloadOf(controls),serialized=JSON.stringify(payload);if(!key||serialized!==last){key=crypto.randomUUID();last=serialized;}submit.disabled=true;
    try{await command(type,payload,key);if(!current()||selected?.id!==group.id)return;selected=null;main.replaceChildren();await refresh();if(type==='TRANSFER_GROUP_OWNER')await openGroup(group.id);status.textContent=type==='TRANSFER_GROUP_OWNER'?'방장 권한을 넘겼습니다.':type==='LEAVE_GROUP'?'모임에서 나왔습니다.':'모임을 종료했습니다.';}
    catch(error){showError(error);}finally{if(current())submit.disabled=false;}
   });details.append(form);
  }
  if(group.group_role==='OWNER'){
   const candidates=group.members.filter(member=>member.group_role==='MEMBER');
   if(group.group_type==='COMMUNITY'&&candidates.length)formFor('TRANSFER_GROUP_OWNER','선택한 동료에게 방장 넘기기',select=>({groupId:group.id,personId:select.value}),form=>{
    const label=el('label','새 방장'),select=el('select');select.required=true;
    const initial=el('option','동료를 선택해 주세요.');initial.value='';select.append(initial);
    for(const member of candidates){const option=el('option',member.display_name||'동료 회원');option.value=member.person_id;select.append(option);}label.append(select);form.append(el('p','방장 권한을 넘기면 모임 관리 권한이 선택한 동료에게 이동합니다.'),label);return select;
   });
   formFor('ARCHIVE_GROUP','모임 종료',()=>({groupId:group.id}),form=>{
    form.append(el('p','모임을 종료하면 참여자의 방 이용과 남은 초대가 종료됩니다. 기존 기록은 보관됩니다.'));
    const label=el('label',undefined,'dp-group-check'),check=el('input');check.type='checkbox';check.required=true;label.append(check,el('span','이 모임의 활동을 종료하겠습니다.'));form.append(label);
   });
  }else formFor('LEAVE_GROUP','모임 나가기',()=>({groupId:group.id}),form=>{
   form.append(el('p','다시 참여하려면 새로운 초대가 필요합니다.'));
   const label=el('label',undefined,'dp-group-check'),check=el('input');check.type='checkbox';check.required=true;label.append(check,el('span','이 모임에서 나가겠습니다.'));form.append(label);
  });
  return details;
 }
 async function readMessages(group,container,run){
  try{
   const result=await request('group.chat',{roomId:group.room_id,operation:'list',payload:{}});
   if(!current()||selected?.id!==group.id||run!==generation||!container.isConnected)return;
   if(!Array.isArray(result.messages))throw Error('대화 내용을 확인할 수 없습니다.');container.replaceChildren();
   if(!result.messages.length)container.append(el('li','첫 이야기를 남겨 보세요.','dp-group-empty'));
   for(const message of result.messages){const item=el('li',undefined,'dp-group-message');item.append(el('span',message.senderRole==='OWNER'?'방장':'동료','dp-group-sender'),el('p',message.body||''));if(message.createdAt){const time=el('time',new Date(message.createdAt).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}));time.dateTime=message.createdAt;item.append(time);}container.append(item);}
   container.scrollTop=container.scrollHeight;
   const last=result.messages.at(-1);
   if(writeEnabled&&d.visibilityState==='visible'&&uuidPattern.test(last?.id||''))await request('group.chat',{roomId:group.room_id,operation:'mark_read',payload:{throughMessageId:last.id}},{requestKey:crypto.randomUUID()});
  }catch(error){showError(error);}
 }
 try{
  const state=await request('platform.availability');if(!current())return{dispose};
  if(state?.groups?.read!==true){status.textContent='그룹 서버 연결을 준비하고 있습니다. 기존 임시 기록은 위 버튼에서 확인할 수 있어요.';return{dispose};}
  writeEnabled=state.groups.write===true;setupTools();await refresh();
 }catch(error){showError(error);}
 function dispose(){alive=false;generation++;listGeneration++;selected=null;sendKey=null;root.remove();style.remove();}
 return{dispose};
}
