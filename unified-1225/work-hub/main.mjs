import {createOnboardingClient} from '../login/client.mjs?v=20261130-owner-account';
import {OPERATING_ORIGIN,PUBLISHABLE_KEY} from '../config.mjs';
import {el,button,link,field,check,empty,status,panel,actions,UUID,date,requestKey} from '../network-workspace/ui.mjs?v=20261124-workspace2';
import {isOwnerRoomFrame,signalOwnerRoom} from '../shared/owner-room-frame.mjs?v=20261203-owner-operations';
import {mount as mountAssistant} from '../assistant.mjs?v=20261215-voice-schedule';
import {VIEWS,KINDS,internalHref,entry,loginHref,chatHref,assistantDue,errorText} from './model.mjs?v=20261203-alerts';
const host=document.getElementById('work-hub'),state={...entry(location.href),query:'',kind:'',unreadOnly:false};
const embedded = isOwnerRoomFrame();
const ASSISTANT='/functions/v1/personal-assistant-core/assistant';
let generation=0,controller=new AbortController(),context=null,refreshTimer=null;let storage;try{storage=sessionStorage;}catch{storage=null;}
const client=createOnboardingClient({origin:OPERATING_ORIGIN,publishableKey:PUBLISHABLE_KEY,storage,onExpire:()=>signIn('로그인 시간이 만료되었습니다. 다시 로그인해 주세요.')});
const current=run=>run===generation&&context!==null;
function reset(){generation++;controller.abort();controller=new AbortController();clearTimeout(refreshTimer);return generation;}
async function authorized(work){const run=generation;try{return await work();}catch(e){if(run===generation&&(e.status===401 && e.authRequired !== false))signIn('로그인 시간이 만료되었습니다. 다시 로그인해 주세요.');throw e;}}
const req=(op,p={})=>authorized(()=>client.communityMembership(op,p,{signal:controller.signal}));
const chat=(op,p={})=>authorized(()=>client.communityRequest(op,p,{signal:controller.signal}));
const feature=(name,path,options={})=>authorized(()=>client.featureRequest(name,path,{...options,signal:controller.signal}));
function notice(node,text,error=false){node.textContent=text;node.classList.toggle('hub-error',error);}
function signIn(message='기존 회원 계정으로 로그인하면 내 업무와 대화를 이어서 확인할 수 있습니다.') {
 reset();
 context=null;delete host.dataset.hubReady;
 if(embedded) {
  const box=empty(host,'내 업무 접근을 확인해 주세요',message);
  box.append(button('다시 확인',()=>void start()));
  signalOwnerRoom('ready');
  return;
 }
 const box=empty(host,'닥터펫 회원으로 로그인해 주세요',message);
 box.append(link('로그인하고 이어서 보기',loginHref(state.view),'primary'),link('닥터펫 홈','/unified-1225/home/'));
}
function change(view) {
 if(state.view===view)return;
 const path='/unified-1225/work-hub/?'+new URLSearchParams({view});
 if(embedded&&signalOwnerRoom('navigate',path))return;
 state.view=view;
 history.replaceState(null,'',path);
 void render();
}
function shortcuts(parent,run){
 const available=context.availableShortcuts.filter(x=>internalHref(x.href)),chosen=context.shortcuts.map(id=>available.find(x=>x.id===id)).filter(Boolean),box=el('section',undefined,'hub-quick'),nav=actions(...chosen.map(x=>link(x.label,internalHref(x.href))));nav.setAttribute('aria-label','자주 쓰는 기능');box.append(nav);
 const details=el('details'),summary=el('summary','전체 기능 · 바로가기 설정'),form=el('form',undefined,'hub-config'),list=el('div',undefined,'hub-config-list'),selection=[...context.shortcuts],feedback=status(form);details.append(summary);form.prepend(list);let key;
 function draw(){list.replaceChildren();for(const item of available){const c=check(list,item.label,selection.includes(item.id));c.addEventListener('change',()=>{if(c.checked&&!selection.includes(item.id))selection.push(item.id);if(!c.checked){const i=selection.indexOf(item.id);if(i>=0)selection.splice(i,1);}drawOrder();});}drawOrder();}
 const order=el('div',undefined,'hub-stack');function drawOrder(){order.replaceChildren();selection.forEach((id,i)=>{const found=available.find(x=>x.id===id);if(!found)return;const r=el('div',undefined,'hub-shortcut-order'),up=button('앞으로',()=>{if(i>0){[selection[i-1],selection[i]]=[selection[i],selection[i-1]];drawOrder();}});up.disabled=i===0;up.setAttribute('aria-label',found.label+' 바로가기를 앞으로');r.append(el('span',`${i+1}. ${found.label}`),up);order.append(r);});}
 const save=button('바로가기 저장',()=>{},'primary');save.type='submit';form.append(el('p','최대 12개를 골라 순서를 정할 수 있습니다.','nw-muted'),order,save);draw();
 form.addEventListener('submit',async e=>{e.preventDefault();if(selection.length>12){notice(feedback,'바로가기는 최대 12개까지 선택해 주세요.',true);return;}save.disabled=true;try{const p={shortcuts:selection,expectedVersion:context.version};key=requestKey(key,'hub_preferences_save',p);const r=await req('hub_preferences_save',{...p,requestId:key.id});if(!current(run))return;context={...context,shortcuts:r.shortcuts,version:r.version};notice(feedback,'바로가기를 저장했습니다.');nav.replaceChildren(...r.shortcuts.map(id=>available.find(x=>x.id===id)).filter(Boolean).map(x=>link(x.label,internalHref(x.href))));}catch(e){if(current(run))notice(feedback,errorText(e),true);}finally{if(current(run))save.disabled=false;}});details.append(form);box.append(details);parent.append(box);
}
function frame(run,surface) {
 const heading=el('header',undefined,'nw-heading'),text=el('div'),nav=el('nav',undefined,'nw-tabs');
 const workTabs=embedded&&['today','assistant'].includes(state.view);
 const alerts=state.view==='notifications';
 if(alerts) {
  text.append(el('h1','통합 알림'),el('p','공동 행사, 구인구직, 소모임과 개인 일정을 한곳에서 확인하세요.','nw-subtitle'));
 } else if(!embedded) {
  text.append(el('p','닥터펫 · 함께 이어가는 업무','nw-eyebrow'),el('h1','내 업무·소통'),el('p',`${context.displayName||'회원'}님의 업무와 소식을 한곳에서 확인하세요.`,'nw-subtitle'));
 } else {
  text.append(el('h1',workTabs?'내 업무':VIEWS[state.view]));
 }
 const closeSearch=embedded&&state.view==='search';
 heading.append(text);
 if(!alerts)heading.append(closeSearch?button('검색 닫기',()=>signalOwnerRoom('close-search')):button('새로고침',()=>void render()));
 surface.replaceChildren(heading);
 if(!embedded||workTabs) {
  nav.setAttribute('aria-label',workTabs?'오늘의 업무와 내 개인비서':'내 업무 메뉴');
  const tabs=workTabs?['today','assistant']:Object.keys(VIEWS);
  for(const v of tabs) {
   const b=button(VIEWS[v],()=>change(v));
   b.setAttribute('aria-current',state.view===v?'page':'false');
   nav.append(b);
  }
  surface.append(nav);
 }
 if(embedded&&state.view==='today'){
  const roomId=window.frameElement?.dataset.ownerRoomId;
  const query=new URLSearchParams({view:'services'});
  if(UUID.test(roomId||''))query.set('fromRoomId',roomId);
  const shortcuts=actions(link('닥터펫 문의·신청 내역','/unified-1225/community/?'+query,'primary'),link('통합 검색','/unified-1225/work-hub/?view=search'));
  shortcuts.setAttribute('aria-label','닥터펫 문의와 검색');
  surface.append(shortcuts);
 }
 if(!embedded||state.view==='today')shortcuts(surface,run);
 const content=el('section',undefined,alerts?'hub-alerts':undefined);
 surface.append(content);
 return content;
}
function workCard(item,run){const card=el('article',undefined,'hub-row'+(state.view==='notifications'&&!item.read?' unread':'')),href=internalHref(item.href),controls=actions(),feedback=status(card);card.append(el('span',KINDS[item.kind]||'내 업무','hub-label'),el('h3',item.title||'업무 항목'));if(item.summary)card.append(el('p',item.summary));card.append(el('p',`${item.dueAt?'일정 '+date(item.dueAt)+' · ':''}변경 ${date(item.updatedAt)}`,'hub-meta'));
 if(href)controls.append(link(state.view==='notifications'?({EVENT:'공동 행사 보기',JOB:'구인구직 보기'}[item.kind]||'내용 보기'):'열기',href,'primary'));
 let pending;const save=button(item.saved?'저장 해제':'저장',async()=>{save.disabled=true;try{const p={key:item.key,saved:!item.saved};pending=requestKey(pending,'hub_save_set',p);const r=await req('hub_save_set',{...p,requestId:pending.id});if(!current(run))return;item.saved=r.saved;save.textContent=r.saved?'저장 해제':'저장';notice(feedback,r.saved?'저장했습니다.':'저장을 해제했습니다.');}catch(e){if(current(run))notice(feedback,errorText(e),true);}finally{if(current(run))save.disabled=false;}});controls.append(save);
 if(state.view==='notifications'&&!item.read){let key;const read=button('확인했어요',async()=>{read.disabled=true;try{key??=crypto.randomUUID();const r=await req('hub_read',{requestId:key,items:[{key:item.key,stamp:item.stamp}]});if(!current(run))return;if(r.marked){item.read=true;card.classList.remove('unread');read.remove();notice(feedback,'확인한 알림으로 표시했습니다.');}else{notice(feedback,'내용이 바뀌어 알림을 다시 불러옵니다.');void render();}}catch(e){if(current(run)){notice(feedback,errorText(e),true);read.disabled=false;}}});controls.append(read);}
 card.append(controls,feedback);return card;}
async function loadWork(parent,run){const section=panel(state.view==='today'?'담당 업무·공동 행사':state.view==='notifications'?'업무·연결 알림':state.view==='saved'?'저장한 업무·행사·명함':'회원·업무·자료 검색 결과'),list=el('div',undefined,'hub-stack'),feedback=status(section,embedded?'':'불러오는 중…');section.append(list);parent.append(section);let cursor=null,rows=[],busy=false;
 if(state.view==='notifications'){const unread=check(section,'미확인 알림만 보기',state.unreadOnly);unread.addEventListener('change',()=>{state.unreadOnly=unread.checked;void render();});}
 async function load(more=false){if(busy)return;busy=true;const moreButton=section.querySelector('[data-more]');if(moreButton)moreButton.disabled=true;try{const r=await req('hub_list',{view:state.view,...(state.view==='search'&&state.query?{query:state.query}:{}),...(state.view==='search'&&state.kind?{kind:state.kind}:{}),...(state.view==='notifications'?{unreadOnly:state.unreadOnly}:{}),...(more&&cursor?{cursor}:{})});if(!current(run))return;if(!Array.isArray(r.items))throw Error('업무 목록을 확인하지 못했습니다.');rows=more?[...rows,...r.items]:r.items;cursor=r.nextCursor;list.replaceChildren(...rows.map(x=>workCard(x,run)));if(!rows.length)list.append(el('p',state.view==='today'?'현재 배정된 오늘 업무가 없습니다. 새 업무는 각 회원방에서 등록할 수 있습니다.':state.view==='saved'?'검색 결과나 업무 항목에서 저장을 누르면 여기에 모입니다.':'표시할 항목이 없습니다.','hub-empty'));notice(feedback,state.view==='notifications'?`업무 알림 미확인 ${r.unreadCount||0}건`:'');moreButton?.remove();if(cursor){const b=button('업무 항목 더 보기',()=>void load(true));b.dataset.more='1';section.append(b);}}catch(e){if(current(run)&&e.name!=='AbortError')notice(feedback,errorText(e),true);}finally{busy=false;if(current(run)&&moreButton)moreButton.disabled=false;}}
 await load();
}
async function loadChat(parent,run){const notification=state.view==='notifications',sectionName=notification?'notifications':state.view==='saved'?'bookmarks':state.view==='search'?'search':'agenda',section=panel(notification?'대화·소모임 알림':sectionName==='bookmarks'?'저장한 대화·사진·자료':sectionName==='search'?'참여한 대화·소모임 검색':'다가오는 소모임 일정'),list=el('div',undefined,'hub-stack'),feedback=status(section,embedded?'':'불러오는 중…');section.append(list);parent.append(section);let before=null,rows=[],busy=false;
 async function load(more=false){if(busy)return;busy=true;const old=section.querySelector('[data-more]');if(old)old.disabled=true;try{const r=await chat('engagement',{section:sectionName,...(sectionName==='search'?{q:state.query}:{}),...(more&&before?{before}:{})});if(!current(run))return;if(r.personId!==context.personId||r.section!==sectionName||!Array.isArray(r.items))throw Error('현재 회원의 대화 목록을 확인하지 못했습니다.');rows=more?[...rows,...r.items]:r.items;before=r.nextBefore;list.replaceChildren();for(const item of rows){const card=el('article',undefined,'hub-row'),href=chatHref(item),controls=actions();card.append(el('span',item.roomName||'참여한 모임','hub-label'),el('h3',notification?item.latest?.title||'새 소식':item.title||'모임 자료'));if(item.excerpt&&!notification)card.append(el('p',item.excerpt));card.append(el('p',notification?'미확인 '+item.unreadCount+'건':item.event?.startsAt?date(item.event.startsAt):date(item.createdAt),'hub-meta'));if(href)controls.append(link(notification?'대화 확인':'모임에서 보기',href,'primary'));
    if(!notification&&UUID.test(item.itemId||'')&&UUID.test(item.admissionId||'')){let pending;const save=button(item.bookmarked?'저장 해제':'저장',async()=>{save.disabled=true;const message=status(card);try{const payload={roomId:item.roomId,admissionId:item.admissionId,kind:item.kind,itemId:item.itemId,saved:!item.bookmarked};pending=requestKey(pending,'bookmark_set',payload);await chat('engagement_command',{requestId:pending.id,operation:'bookmark_set',payload});if(!current(run))return;item.bookmarked=!item.bookmarked;save.textContent=item.bookmarked?'저장 해제':'저장';notice(message,'저장 상태를 변경했습니다.');}catch(e){if(current(run))notice(message,errorText(e),true);}finally{if(current(run))save.disabled=false;}});controls.append(save);}card.append(controls);list.append(card);}if(!rows.length)list.append(el('p',notification?'현재 확인할 새 대화가 없습니다.':'표시할 대화·모임 항목이 없습니다.','hub-empty'));notice(feedback,notification?`대화·공지·일정·투표 미확인 ${r.totalUnread||0}건`:'');old?.remove();if(before){const b=button('대화 항목 더 보기',()=>void load(true));b.dataset.more='1';section.append(b);}}catch(e){if(current(run)&&e.name!=='AbortError')notice(feedback,errorText(e),true);}finally{busy=false;if(current(run)&&old)old.disabled=false;}}
 await load();
}
async function loadPersonal(parent,run){const alerts=state.view==='notifications',section=panel(alerts?'개인비서 일정 알림':'내 일정·할 일'),list=el('div',undefined,'hub-stack'),feedback=status(section,embedded?'':'불러오는 중…');section.append(list,link('개인비서에서 관리','/unified-1225/work-hub/?view=assistant'));parent.append(section);async function readPersonal(){try{const r=await feature(alerts?'notifications':'assistant',ASSISTANT+(alerts?'/notifications':'/entries'),{signal:controller.signal});if(!current(run))return;if(!Array.isArray(r?.data))throw Error('개인비서 목록을 확인하지 못했습니다.');const records=alerts?r.data:assistantDue(r.data);for(const record of records){const card=el('article',undefined,'hub-row');card.append(el('h3',record.title),el('p',alerts?date(record.due_at):[record.body?.date||'날짜 미정',record.body?.time||''].join(' '),'hub-meta'));if(!alerts&&record.body?.notes)card.append(el('p',record.body.notes));if(!alerts){let key;const done=button('완료',async()=>{done.disabled=true;const msg=status(card);try{key??=crypto.randomUUID();const result=await feature('assistant',ASSISTANT+'/commands',{method:'POST',body:{action:'COMPLETE',entryId:record.id,expectedVersion:record.version},requestKey:key,signal:controller.signal});if(!current(run))return;if(result?.data?.state!=='COMPLETED')throw Error('완료 결과를 확인하지 못했습니다.');notice(msg,'완료했습니다.');done.remove();}catch(e){if(current(run)){notice(msg,errorText(e),true);done.disabled=false;}}});card.append(done);}list.append(card);}if(!records.length)list.append(el('p',alerts?'현재 표시할 개인 일정 알림이 없습니다.':'오늘까지의 개인 일정·할 일이 없습니다.','hub-empty'));notice(feedback,r.data.length>=500&&!alerts?'개인비서의 최근 기록 500건 기준입니다.':'');}catch(e){if(current(run)&&e.name!=='AbortError'){if(alerts){notice(feedback,'개인비서 일정 알림을 불러오지 못했습니다.',true);const retry=button('일정 알림 다시 불러오기',()=>{retry.remove();notice(feedback,'일정 알림을 불러오는 중…');void readPersonal();});section.append(retry);}else notice(feedback,errorText(e),true);}}}await readPersonal();}
async function render(){
 const run=reset();
 if(!context)return;
 const surface=embedded?el('div'):host;
 const immediateLayout=embedded&&['today','notifications','saved'].includes(state.view)&&!host.dataset.hubReady;
 const content=frame(run,surface);
 function commit() {
  if(!embedded||!current(run))return;
  const existing=host.querySelector('input[type=search]');
  const next=surface.querySelector('input[type=search]');
  const editPending=existing&&next&&existing===document.activeElement;
  if(editPending)next.value=existing.value;
  host.replaceChildren(surface);host.dataset.hubReady='true';
  signalOwnerRoom('ready');
  if(editPending)next.focus({preventScroll:true});
 }

 if(state.view==='assistant'){const box=panel(embedded?undefined:'내 개인비서');box.classList.add('hub-personal');content.append(box);await mountAssistant(box,{request:async(path,options={})=>{if(!current(run))throw Error('다른 화면으로 이동했습니다.');const r=await feature('assistant',path,{...options,signal:controller.signal});if(!current(run))throw Error('다른 화면으로 이동했습니다.');return r;}});commit();return;}
 if(state.view==='search'){const form=el('form',undefined,'hub-search'),query=field(form,'query','검색어',{type:'search',required:true,max:100,value:state.query,help:'두 글자 이상 입력해 주세요.'}),kind=field(form,'kind','업무 종류',{options:{'':'전체',...KINDS},value:state.kind}),submit=button('검색',()=>{},'primary');query.minLength=2;submit.type='submit';form.append(submit);content.append(form);form.addEventListener('submit',e=>{e.preventDefault();state.query=query.value.trim();state.kind=kind.value;void render();});if([...state.query].length<2){content.append(el('p','업무·회원·행사·자료와 참여한 대화를 함께 찾아보세요.','hub-empty'));commit();return;}}
 const grid=el('div',undefined,'hub-grid'),left=el('div',undefined,'hub-stack'),right=el('div',undefined,'hub-stack');grid.append(left,right);content.append(grid);if(immediateLayout)commit();await Promise.allSettled([loadWork(left,run),loadChat(right,run),...(['today','notifications'].includes(state.view)?[loadPersonal(left,run)]:[])]);
 if(!immediateLayout)commit();
 if(current(run)&&state.view==='notifications')refreshTimer=setTimeout(()=>{if(document.visibilityState==='visible'&&!host.querySelector('details[open]'))void render();},60000);
}
async function start(){const run=reset();try{if(!await client.restore()){if(run===generation)signIn();return;}const r=await req('hub_context');if(run!==generation)return;if(!UUID.test(r?.personId||'')||!Array.isArray(r.availableShortcuts)||!Array.isArray(r.shortcuts))throw Error('회원 업무 정보를 확인하지 못했습니다.');context=r;await render();}catch(e){if(run===generation&&e.name!=='AbortError'){context=null;const box=empty(host,'업무 정보를 확인해 주세요',errorText(e));box.append(button('다시 확인',()=>void start()));if(embedded)signalOwnerRoom('ready');else box.append(link('로그인',loginHref(state.view)));}}}
window.addEventListener('pagehide',()=>{reset();context=null;delete host.dataset.hubReady;host.replaceChildren();});window.addEventListener('pageshow',e=>{if(e.persisted)void start();});void start();

if(embedded&&state.view==='search'){
 window.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!e.defaultPrevented&&!e.isComposing&&!document.querySelector('dialog[open]')){
   e.preventDefault();
   signalOwnerRoom('close-search');
  }
 });
}
