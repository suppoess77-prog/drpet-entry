import {element as el,button,field,options,dateLabel,createModal,UUID} from './ui.mjs?v=20261124-community3';
import {roomTitle} from './model.mjs?v=20261124-expansion1';
import {calendarFile} from './workspace.mjs?v=20261124-expansion1';
const labels={MESSAGE:'대화',MATERIAL:'자료',NOTICE:'공지',EVENT:'일정',POLL:'투표'};
export function readEngagement(value,personId,section){if(value?.personId!==personId||value?.section!==section||!Array.isArray(value.items))throw Error('현재 회원의 정보를 확인하지 못했습니다.');return value;}
export function mountEngagement({host,client,personId,rooms:roomsFn,isCurrent,onError,onOpenRoom,onUnread}){
  const modal=createModal(host,'engagement-dialog');let alive=true,controller=null,section='notifications',items=[],nextBefore=null,query='',selectedRoom='',kind='',loading=false,notifying=false;const urls=new Set(),readThrough=new Map(),impressions=new Set();
  const active=()=>alive&&isCurrent(),current=run=>active()&&modal.current(run);
  async function refreshNotifications(){
    if(!active()||notifying||document.visibilityState==='hidden')return;notifying=true;
    try{const result=readEngagement(await client.communityRequest('engagement',{section:'notifications'}),personId,'notifications');if(active()){const counts=new Map();for(const item of result.roomUnread||[])if(UUID.test(item.roomId||'')&&Number.isSafeInteger(item.unreadCount)&&item.unreadCount>=0)counts.set(item.roomId,item.unreadCount);onUnread?.({total:Number.isSafeInteger(result.totalUnread)?result.totalUnread:0,counts});}}
    catch(error){if(active()&&error.status===401)onError(error);}finally{notifying=false;}
  }
  async function open(view='notifications',optionsValue={}){
    section=view==='desk'?'agenda':view;items=[];nextBefore=null;query=optionsValue.q||'';selectedRoom=optionsValue.roomId||'';kind=optionsValue.kind||'';controller?.abort();controller=new AbortController();loading=false;
    const descriptions={notifications:['내 알림','참여한 대화·공지·일정·투표에서 아직 확인하지 않은 내용을 모았습니다.'],agenda:[optionsValue.meeting?'모임 일정·자료':'내 개인비서','참여 중인 모임의 다가오는 일정과 저장한 자료를 한곳에서 확인하세요.'],bookmarks:['저장한 내용','현재 참여 중인 모임에서 내가 저장한 대화와 자료입니다.'],search:['대화·자료 검색','참여한 모임의 내용에서 찾습니다. 검색어는 두 글자 이상 입력해 주세요.']};
    const run=modal.show(...descriptions[section]),nav=el('div',undefined,'card-actions');for(const [value,label]of [['notifications','알림'],['agenda','다가오는 일정'],['bookmarks','저장한 내용'],['search','검색']])nav.append(button(label,()=>void open(value,{meeting:optionsValue.meeting})));modal.body.append(nav);
    if(section==='search'){
      const form=el('form',undefined,'engagement-search'),term=field(form,'검색어','input',{type:'search',required:true,minLength:2,maxLength:100,value:query,placeholder:'제품명, 파일 이름, 모임 내용'}),room=field(form,'찾을 모임','select'),types=field(form,'내용 종류','select');options(room,[['','모든 참여 공간'],...roomsFn().map(r=>[r.roomId,roomTitle(r)])]);room.value=selectedRoom;options(types,[['','전체'],...Object.entries(labels)]);types.value=kind;const submit=button('검색',null,'primary-button');submit.type='submit';form.append(submit);modal.body.append(form);
      form.addEventListener('submit',event=>{event.preventDefault();query=term.value.trim();selectedRoom=room.value;kind=types.value;items=[];nextBefore=null;void load(run);});
    }
    modal.body.append(el('div',undefined,'engagement-items'));if(section!=='search'||query.length>=2)await load(run);
  }
  async function load(run,more=false){
    if(!current(run)||loading)return;loading=true;const holder=modal.body.querySelector('.engagement-items'),status=el('p','불러오고 있습니다.','card-status');modal.body.append(status);
    try{const response=readEngagement(await client.communityRequest('engagement',{section,...(section==='search'?{q:query}:{}),...(selectedRoom?{roomId:selectedRoom}:{}),...(kind?{kind}:{}),...(more&&nextBefore?{before:nextBefore}:{})},{signal:controller.signal}),personId,section);if(!current(run))return;items=more?[...items,...response.items]:response.items;nextBefore=response.nextBefore;holder.replaceChildren();
      for(const item of items)if(UUID.test(item.roomId||'')&&UUID.test(item.admissionId||''))holder.append(section==='notifications'?notificationCard(item,run):itemCard(item,run));
      if(!holder.children.length)holder.append(el('p',section==='notifications'?'새 알림이 없습니다.':section==='bookmarks'?'아직 저장한 내용이 없습니다. 대화나 자료의 저장 버튼으로 모아 보세요.':section==='agenda'?'다가오는 모임 일정이 없습니다. 모임에서 일정을 등록하면 여기에 모입니다.':'검색 결과가 없습니다.','workspace-empty'));
      modal.body.querySelector('.engagement-more')?.remove();if(typeof nextBefore==='string'&&nextBefore)modal.body.append(button('더 보기',()=>void load(run,true),'small-button engagement-more'));status.remove();
    }catch(error){if(current(run)&&error.name!=='AbortError'){status.textContent=error.message||'불러오지 못했습니다.';status.dataset.error='true';if(error.status===401)onError(error);}}finally{if(current(run))loading=false;}
  }
  function openItem(item){const source=item.latest||item,itemId=source.itemId,messageId=item.kind==='MESSAGE'?itemId:item.messageId;modal.close();onOpenRoom(item.roomId,['MESSAGE','MATERIAL'].includes(item.kind)?'chat':{NOTICE:'notices',EVENT:'events',POLL:'polls'}[item.kind]||'chat',{itemId,kind:item.kind,messageId,seq:source.seq,admissionId:item.admissionId});}
  function notificationCard(item){const card=el('article',undefined,'engagement-card'),count=Number.isSafeInteger(item.unreadCount)?item.unreadCount:0;card.append(el('span',(labels[item.kind]||'새 소식')+' · 미확인 '+count,'content-label'),el('h3',item.roomName||'내 모임'),el('p',item.latest?.title||'새 내용을 확인해 보세요.','card-body'),el('p',dateLabel(item.latest?.createdAt),'card-meta'),button('확인하기',()=>openItem(item),'primary-button'));return card;}
  function itemCard(item,run){
    const card=el('article',undefined,'engagement-card');card.append(el('span',(labels[item.kind]||'모임')+' · '+(item.roomName||''),'content-label'),el('h3',item.title||item.file?.name||'저장한 내용'));if(item.excerpt)card.append(el('p',item.excerpt,'card-body'));
    if(item.event){card.append(el('p',dateLabel(item.event.startsAt)+(item.event.place?' · '+item.event.place:''),'event-time'));const rsvp={GOING:'참석',MAYBE:'미정',DECLINED:'불참'}[item.event.myResponse]||'응답 전';card.append(el('p','내 참석: '+rsvp,'card-meta'));}
    const actions=el('div',undefined,'card-actions');actions.append(button('모임에서 보기',()=>openItem(item)));
    if(item.file&&UUID.test(item.file.id||''))actions.append(button('파일 다운로드',async event=>{const target=event.currentTarget;target.disabled=true;try{const blob=await client.communityRequest('download',{roomId:item.roomId,admissionId:item.admissionId,id:item.file.id});if(!current(run))return;const url=URL.createObjectURL(blob);urls.add(url);const a=el('a');a.href=url;a.download=item.file.name||'자료';a.click();}catch(error){if(current(run)){card.append(el('p',error.message||'자료를 불러오지 못했습니다.','card-status'));if(error.status===401)onError(error);}}finally{if(target.isConnected)target.disabled=false;}}));
    if(item.event)actions.append(button('내 캘린더에 저장',()=>{const url=URL.createObjectURL(new Blob([calendarFile({id:item.itemId,title:item.title,...item.event})],{type:'text/calendar;charset=utf-8'}));urls.add(url);const a=el('a');a.href=url;a.download='doctorpet-event.ics';a.click();}));
    if(UUID.test(item.itemId||'')){const saved=section==='bookmarks'||item.bookmarked===true,save=button(saved?'저장 해제':'저장',async()=>{save.disabled=true;try{await bookmark({roomId:item.roomId,admissionId:item.admissionId},item.kind,item.itemId,!saved);if(!current(run))return;if(saved)await load(run);else save.textContent='저장됨';}catch(error){if(current(run)){save.disabled=false;card.append(el('p',error.message||'저장하지 못했습니다.','card-status'));}}});actions.append(save);}card.append(actions);return card;
  }
  async function bookmark(room,kind,itemId,saved=true){if(!active())return;return client.communityRequest('engagement_command',{requestId:crypto.randomUUID(),operation:'bookmark_set',payload:{roomId:room.roomId,admissionId:room.admissionId,kind,itemId,saved}});}
  async function markRead(room,kind,throughSeq){
    if(!active()||document.visibilityState==='hidden'||!room||!Number.isSafeInteger(throughSeq)||throughSeq<1)return;const key=[room.roomId,room.admissionId,kind].join(':');if((readThrough.get(key)||0)>=throughSeq)return;readThrough.set(key,throughSeq);
    try{await client.communityRequest('engagement_command',{requestId:crypto.randomUUID(),operation:'mark_read',payload:{roomId:room.roomId,admissionId:room.admissionId,kind,throughSeq}});if(active())void refreshNotifications();}catch(error){if(readThrough.get(key)===throughSeq)readThrough.delete(key);if(active()&&error.status===401)onError(error);}
  }
  async function adEvent(room,cardId,event){if(!active())return;const key=[room.roomId,room.admissionId,cardId,event].join(':');if(event==='IMPRESSION'&&impressions.has(key))return;if(event==='IMPRESSION')impressions.add(key);try{await client.communityRequest('engagement_command',{requestId:crypto.randomUUID(),operation:'ad_event',payload:{roomId:room.roomId,admissionId:room.admissionId,cardId,event}});}catch{impressions.delete(key);}}
  return {open,bookmark,markRead,adEvent,refreshNotifications,dispose(){alive=false;controller?.abort();modal.dispose();for(const url of urls)URL.revokeObjectURL(url);urls.clear();}};
}
