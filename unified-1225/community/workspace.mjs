import {UUID,sizeLabel} from './model.mjs?v=20261124-expansion1';
import {safeExternalUrl} from '../login/workspace-contract.mjs?v=20261124-community3';

const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const button=(text,action,cls='small-button')=>{const n=el('button',text,cls);n.type='button';if(action)n.addEventListener('click',action);return n;};
const format=new Intl.DateTimeFormat('ko-KR',{year:'numeric',month:'long',day:'numeric',weekday:'short',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Seoul'});
const dateText=value=>{const date=new Date(value);return Number.isFinite(date.getTime())?format.format(date):'';};
export function kstDay(value){const date=new Date(value);return Number.isFinite(date.getTime())?new Date(date.getTime()+9*3600000).toISOString().slice(0,10):'';}
export function kstToIso(value){if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))throw Error('일정 날짜와 시간을 확인해 주세요.');const date=new Date(value+':00+09:00');if(!Number.isFinite(date.getTime()))throw Error('일정 날짜와 시간을 확인해 주세요.');return date.toISOString();}
export function calendarFile(event){
  const escape=v=>String(v||'').replace(/\\/g,'\\\\').replace(/\r\n?|\n/g,'\\n').replace(/[,;]/g,m=>'\\'+m);
  const stamp=v=>new Date(v).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
  if(!UUID.test(event.id||'')||!Number.isFinite(Date.parse(event.startsAt)))throw Error('일정을 확인해 주세요.');
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//DoctorPet//Community//KO','BEGIN:VEVENT','UID:'+event.id+'@doctorpet','DTSTAMP:'+stamp(new Date()),'DTSTART:'+stamp(event.startsAt),...(event.endsAt?['DTEND:'+stamp(event.endsAt)]:[]),'SUMMARY:'+escape(event.title),'DESCRIPTION:'+escape(event.description),'LOCATION:'+escape(event.place),'END:VEVENT','END:VCALENDAR',''].join('\r\n');
}
function external(text,value){const url=safeExternalUrl(value);if(!url)return null;const a=el('a',text,'small-button');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';return a;}
function field(form,label,tag='input',props={}){const l=el('label',label),control=el(tag);Object.assign(control,props);l.append(control);form.append(l);return control;}
export function readWorkspace(value,scope,section){
  if(value?.roomId!==scope.roomId||value?.admissionId!==scope.admissionId||value?.section!==section||!Array.isArray(value?.items))throw Error('현재 모임의 자료를 확인하지 못했습니다.');
  if(value.items.some(x=>!UUID.test(x?.id||'')||!Number.isSafeInteger(x.seq)||x.seq<1))throw Error('모임 자료를 확인하지 못했습니다.');
  return {items:value.items,nextBefore:Number.isSafeInteger(value.nextBefore)&&value.nextBefore>0?value.nextBefore:null};
}
export function mountWorkspace({nav,panel,client,getScope,isCurrent,embedded=false,isEnterprise=()=>false,onSelect,onError,renderAttachment,renderResource,onSource,onCommerce,onOrder,onOrders,onBookmark,onRead,onAdEvent,onSaved}){
  let alive=true,section='chat',generation=0,controller=null,rows=[],nextBefore=null,loading=false,calendarMonth=kstDay(new Date()).slice(0,7),selectedDay=null,focusItem=null;
  const observers=new Set();
  const tabs=[['chat','대화'],['notices','공지'],['events','일정'],['polls','투표'],['materials','자료'],['places','지도·맛집'],['benefits','혜택·광고']];
  const dialog=el('dialog',undefined,'dialog workspace-dialog'),dialogBody=el('div',undefined,'dialog-inner');dialog.append(dialogBody);panel.after(dialog);
  const current=(s,run=generation)=>alive&&isCurrent()&&getScope()===s&&run===generation;
  const tabButtons=new Map();
  for(const [id,label] of tabs){const b=button(label,()=>select(id),'workspace-tab');b.setAttribute('role','tab');b.setAttribute('aria-selected',String(id==='chat'));b.id='community-tab-'+id;tabButtons.set(id,b);nav.append(b);}
  nav.setAttribute('role','tablist');nav.setAttribute('aria-label','대화와 모임 기능');
  function reset(){for(const o of observers)o.disconnect();observers.clear();generation++;controller?.abort();controller=null;rows=[];nextBefore=null;loading=false;dialog.close();}
  function select(name,{itemId,refreshChat=true}={}){
    if(!tabs.some(([id])=>id===name))return;
    reset();
    const run=generation;
    focusItem=UUID.test(itemId||'')?itemId:null;
    selectedDay=null;section=name;
    const present=()=>{
      if(!alive||run!==generation)return;
      for(const [id,b] of tabButtons){b.setAttribute('aria-selected',String(id===name));b.tabIndex=id===name?0:-1;}
      panel.setAttribute('aria-labelledby','community-tab-'+name);
      panel.inert=false;
      panel.hidden=name==='chat';
      onSelect(name,refreshChat);
    };
    if(embedded&&name!=='chat'){
      panel.inert=true;
      void load().then(present);
    }else{
      present();
      if(name!=='chat')void load();
    }
  }
  nav.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;const at=tabs.findIndex(([id])=>id===section),index=event.key==='Home'?0:event.key==='End'?tabs.length-1:(at+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;event.preventDefault();select(tabs[index][0]);tabButtons.get(section).focus();});
  function sectionHead(title,description){const head=el('header',undefined,'workspace-heading'),text=el('div');text.append(el('h3',title),el('p',description));head.append(text);panel.append(head);return head;}
  function hint(text){panel.append(el('p',text,'workspace-empty'));}
  async function load(older=false){
    const s=getScope(),run=generation;if(!s||!current(s)||loading)return;
    if(section==='places'){renderPlaces();return;}
    loading=true;controller=new AbortController();
    if(!older){if(!embedded)panel.replaceChildren(el('p','모임 정보를 불러오고 있습니다.','workspace-empty'));rows=[];}
    try{
      if(section==='benefits'){
        const data=await client.communityMembership('commercial_board',{roomId:s.roomId},{signal:controller.signal});if(!current(s,run))return;
        if(!Array.isArray(data.cards))throw Error('혜택을 확인하지 못했습니다.');renderBenefits(data.cards,s);return;
      }
      const data=readWorkspace(await client.communityRequest('workspace',{roomId:s.roomId,admissionId:s.admissionId,section,...(focusItem?{itemId:focusItem}:older&&nextBefore?{before:nextBefore}:{})},{signal:controller.signal}),s,section);
      if(!current(s,run))return;rows=older?[...rows,...data.items.filter(row=>!rows.some(previous=>previous.id===row.id))]:data.items;nextBefore=data.nextBefore;render(s);
    }catch(error){if(current(s,run)&&error.name!=='AbortError'){panel.replaceChildren(el('p',error.message||'모임 정보를 불러오지 못했습니다.','workspace-empty'),button('다시 확인',()=>void load()));if(error.status===401||error.status===403)onError(error,s);}}
    finally{if(run===generation){loading=false;controller=null;}}
  }
  function render(s){
    for(const o of observers)o.disconnect();observers.clear();panel.replaceChildren();const descriptions={notices:['공지','모임에서 함께 확인할 소식이에요.'],events:['일정 캘린더','모임 시간을 정하고 참석 여부를 알려 주세요. 시간은 한국 시간으로 표시돼요.'],polls:['함께 정하는 투표','점심 메뉴부터 모임 날짜까지 의견을 모아 보세요.'],materials:['공유 자료','대화에서 나눈 사진, 음성, 파일을 한곳에서 찾아보세요.']};
    const head=sectionHead(...descriptions[section]);
    const actions=el('div',undefined,'workspace-actions');head.append(actions);
    actions.append(button('새로고침',()=>void load()));if(focusItem)actions.append(button('전체 내용 보기',()=>{focusItem=null;void load();}));
    if(section==='notices'&&['OWNER','MODERATOR'].includes(s.room.role))actions.append(button('공지 쓰기',()=>createDialog('notice_create',s),'primary-button'));
    if(section==='events'){actions.append(button('일정 만들기',()=>createDialog('event_create',s),'primary-button'));const shared=el('a','공동 행사 보기','small-button');shared.href='/unified-1225/events/?roomId='+encodeURIComponent(s.roomId);actions.append(shared);}
    if(section==='materials'&&onSaved)actions.append(button('저장한 자료',()=>onSaved(s)));if(section==='materials'){const library=el('a','모임 자료실','small-button');library.href='/unified-1225/network-workspace/?view=files&scope=GROUP&roomId='+encodeURIComponent(s.roomId);actions.append(library);}
    if(section==='polls')actions.append(button('투표 만들기',()=>createDialog('poll_create',s),'primary-button'));
    let visible=rows;if(section==='events'){panel.append(calendar(s));if(selectedDay)visible=rows.filter(row=>kstDay(row.startsAt)===selectedDay);}
    const cards=el('div',undefined,'workspace-cards');
    for(const row of visible){const card=section==='notices'?noticeCard(row,s):section==='events'?eventCard(row,s):section==='polls'?pollCard(row,s):materialCard(row,s);card.dataset.seq=String(row.seq);card.dataset.itemId=row.id;if(row.id===focusItem){card.classList.add('source-highlight');card.tabIndex=-1;}cards.append(card);}
    panel.append(cards);observeRead(cards,s,{notices:'NOTICE',events:'EVENT',polls:'POLL'}[section]);if(!visible.length)hint(section==='materials'?'아직 공유한 자료가 없어요. 대화에서 사진·자료·음성을 보내면 여기에 모입니다.':selectedDay&&section==='events'?'선택한 날짜에 등록된 일정이 없습니다.':'아직 등록된 내용이 없습니다. 함께할 첫 내용을 남겨 보세요.');
    if(nextBefore)panel.append(button('이전 내용 더 보기',()=>void load(true),'load-more'));if(focusItem){const found=[...cards.children].find(c=>c.dataset.itemId===focusItem);found?.scrollIntoView?.({block:'center',behavior:'smooth'});found?.focus?.({preventScroll:true});}
  }
  function saveButton(s,kind,id){const b=button('저장',async()=>{if(!current(s)||b.disabled||!onBookmark)return;b.disabled=true;try{await onBookmark(s,kind,id);if(current(s)&&b.isConnected)b.textContent='저장됨';}catch(error){if(current(s)&&b.isConnected){b.textContent='다시 저장';b.disabled=false;}}},'save-item-button');b.setAttribute('aria-label',({NOTICE:'공지',EVENT:'일정',POLL:'투표',MATERIAL:'자료'}[kind]||'내용')+' 저장');return b;}
  function observeRead(cards,s,kind){if(!kind||!onRead||typeof IntersectionObserver!=='function')return;const run=generation,observer=new IntersectionObserver(entries=>{if(!current(s,run)||document.visibilityState==='hidden'||document.querySelector('dialog[open]'))return;const seqs=entries.filter(e=>e.isIntersecting).map(e=>Number(e.target.dataset.seq)).filter(n=>Number.isSafeInteger(n)&&n>0);if(seqs.length)onRead(s,kind,Math.max(...seqs));},{root:panel,threshold:.1});observers.add(observer);for(const c of cards.children)observer.observe(c);}
  function observeAds(cards,s){if(!onAdEvent||typeof IntersectionObserver!=='function')return;const run=generation,observer=new IntersectionObserver(entries=>{if(!current(s,run)||document.visibilityState==='hidden'||document.querySelector('dialog[open]'))return;for(const entry of entries)if(entry.isIntersecting&&UUID.test(entry.target.dataset.cardId||'')){onAdEvent(s,entry.target.dataset.cardId,'IMPRESSION');observer.unobserve(entry.target);}},{root:panel,threshold:.5});observers.add(observer);for(const c of cards.children)observer.observe(c);}
  function card(title,label){const box=el('article',undefined,'workspace-card');if(label)box.append(el('span',label,'content-label'));box.append(el('h4',title));return box;}
  function meta(box,name,createdAt){box.append(el('p',[name,dateText(createdAt)].filter(Boolean).join(' · '),'card-meta'));}
  function commandButton(label,operation,payload,s,cls='small-button'){
    const requestId=crypto.randomUUID(),run=generation,b=button(label,async()=>{if(!current(s,run)||b.disabled)return;b.disabled=true;const feedback=el('p','저장 중…','card-status');b.parentElement.append(feedback);
      try{const result=await client.communityRequest('workspace_command',{roomId:s.roomId,admissionId:s.admissionId,requestId,operation,payload});if(!current(s,run))return;if(result.roomId!==s.roomId||result.requestId!==requestId)throw Error('처리 결과를 다시 확인해 주세요.');await load();}
      catch(error){if(current(s,run)&&b.isConnected){feedback.textContent=error.message||'처리하지 못했습니다. 다시 눌러 주세요.';feedback.dataset.error='true';b.disabled=false;if(error.status===401||error.status===403)onError(error,s);}}
    },cls);return b;
  }
  function noticeCard(row,s){const box=card(row.title,'공지');box.append(saveButton(s,'NOTICE',row.id));const pin=s.groupPins?.control(row.id);if(pin)box.append(pin);box.append(el('p',row.body,'card-body'));meta(box,row.authorName,row.createdAt);if(['OWNER','MODERATOR'].includes(s.room.role))box.append(commandButton('공지 내리기','notice_archive',{itemId:row.id,version:row.version},s));return box;}
  function eventCard(row,s){
    const box=card(row.title,row.state==='CANCELLED'?'취소된 일정':'모임 일정');box.append(saveButton(s,'EVENT',row.id));box.append(el('p',dateText(row.startsAt)+(row.endsAt?' ~ '+dateText(row.endsAt):''),'event-time'));
    if(row.place)box.append(el('p',row.place,'event-place'));if(row.description)box.append(el('p',row.description,'card-body'));
    const links=el('div',undefined,'card-actions');for(const [label,url]of [['지도 열기',row.mapUrl],['예약 페이지 열기',row.reservationUrl]]){const a=external(label,url);if(a)links.append(a);}
    links.append(button('내 캘린더에 저장',()=>{const url=URL.createObjectURL(new Blob([calendarFile(row)],{type:'text/calendar;charset=utf-8'})),a=el('a');a.href=url;a.download='doctorpet-meeting.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}));box.append(links);
    if(row.reservationUrl)box.append(el('p','예약은 연결된 페이지에서 직접 진행하고 확정 여부를 확인해 주세요.','helper-text'));
    const counts=row.rsvp||{};box.append(el('p',`참석 ${Number(counts.GOING)||0} · 미정 ${Number(counts.MAYBE)||0} · 불참 ${Number(counts.DECLINED)||0}`,'rsvp-counts'));
    if(row.state!=='CANCELLED'){
      const responses=el('div',undefined,'card-actions');for(const [value,label]of [['GOING','참석'],['MAYBE','미정'],['DECLINED','불참']]){const b=commandButton(label,'event_rsvp',{itemId:row.id,response:value},s);b.setAttribute('aria-pressed',String(row.myResponse===value));responses.append(b);}if(row.myResponse)responses.append(commandButton('응답 취소','event_rsvp',{itemId:row.id,response:'NONE'},s));box.append(responses);
      if(['OWNER','MODERATOR'].includes(s.room.role)||row.creatorPersonId===s.personId)box.append(commandButton('일정 취소','event_cancel',{itemId:row.id,version:row.version},s,'quiet-action'));
    }
    meta(box,row.creatorName,row.createdAt);return box;
  }
  function pollCard(row,s){
    const box=card(row.title,row.kind==='MEAL'?'식사 투표':'투표');box.append(saveButton(s,'POLL',row.id));const options=el('div',undefined,'poll-options'),total=(row.options||[]).reduce((sum,o)=>sum+(Number(o.votes)||0),0),closed=row.state==='CLOSED'||row.closesAt&&Date.parse(row.closesAt)<=Date.now();
    for(const option of row.options||[]){const count=Number(option.votes)||0,b=commandButton('', 'poll_vote',{itemId:row.id,optionId:option.id},s,'poll-option');b.append(el('span',option.label),el('strong',`${count}표`));b.setAttribute('aria-pressed',String(row.myOptionId===option.id));b.style.setProperty('--vote-share',total?Math.round(count/total*100)+'%':'0%');if(closed)b.disabled=true;options.append(b);}box.append(options,el('p',`${total}명 투표 · ${closed?'종료':row.closesAt?dateText(row.closesAt)+' 마감':'진행 중'}`,'card-meta'));
    if(!closed&&(['OWNER','MODERATOR'].includes(s.room.role)||row.creatorPersonId===s.personId))box.append(commandButton('투표 마감','poll_close',{itemId:row.id,version:row.version},s,'quiet-action'));meta(box,row.creatorName,row.createdAt);return box;
  }
  function materialCard(row,s){const box=card(row.text||'공유한 자료');const files=el('div',undefined,'attachments');for(const file of row.attachments||[])if(UUID.test(file?.id||'')&&typeof file.name==='string'&&typeof file.type==='string'){const entry=el('div',undefined,'material-entry');entry.append(renderAttachment(s,file),saveButton(s,'MATERIAL',file.id));files.append(entry);}for(const ref of row.resourceRefs||[])if(renderResource)files.append(renderResource(s,ref));box.append(files);if(onSource)box.append(button('대화 원문 보기',()=>onSource(s,row.id)));meta(box,row.senderName,row.createdAt);return box;}
  function calendar(s){
    const box=el('section',undefined,'meeting-calendar'),head=el('div',undefined,'calendar-head'),[year,month]=calendarMonth.split('-').map(Number);
    const change=delta=>{const date=new Date(Date.UTC(year,month-1+delta,1));calendarMonth=date.toISOString().slice(0,7);selectedDay=null;render(s);};
    head.append(button('이전 달',()=>change(-1)),el('h4',`${year}년 ${month}월`),button('다음 달',()=>change(1)));box.append(head);
    const grid=el('div',undefined,'calendar-grid');for(const day of ['일','월','화','수','목','금','토'])grid.append(el('span',day,'calendar-weekday'));
    const first=new Date(Date.UTC(year,month-1,1)).getUTCDay(),days=new Date(Date.UTC(year,month,0)).getUTCDate(),today=kstDay(new Date());for(let i=0;i<first;i++)grid.append(el('span'));
    for(let day=1;day<=days;day++){const key=`${calendarMonth}-${String(day).padStart(2,'0')}`,count=rows.filter(row=>row.state!=='CANCELLED'&&kstDay(row.startsAt)===key).length,b=button('',()=>{selectedDay=selectedDay===key?null:key;render(s);},'calendar-day');b.append(el('span',String(day)));if(count)b.append(el('small',`${count}건`));b.setAttribute('aria-label',`${month}월 ${day}일${count?', '+count+'개 일정':''}`);b.setAttribute('aria-pressed',String(selectedDay===key));if(key===today)b.classList.add('today');grid.append(b);}box.append(grid);
    if(selectedDay)box.append(button('모든 일정 보기',()=>{selectedDay=null;render(s);},'quiet-action'));return box;
  }
  function openDialog(title,description){dialogBody.replaceChildren();const head=el('div',undefined,'dialog-heading');head.append(el('h2',title),button('닫기',()=>dialog.close()));dialogBody.append(head,el('p',description));dialog.showModal();}
  function createDialog(operation,s){
    if(!current(s))return;const run=generation,labels={notice_create:['공지 쓰기','함께 확인할 안내를 남겨 주세요.'],event_create:['일정 만들기','모임 장소와 시간을 정하고 참석 의견을 모아 보세요.'],poll_create:['투표 만들기','후보를 한 줄에 하나씩 적어 주세요. 한 사람당 한 표를 선택할 수 있어요.']};openDialog(...labels[operation]);
    const form=el('form'),title=field(form,operation==='poll_create'?'투표 제목':'제목','input',{required:true,maxLength:120,placeholder:operation==='poll_create'?'예: 다음 모임, 어디서 식사할까요?':'제목을 입력해 주세요'});let body,startsAt,endsAt,place,mapUrl,reservationUrl,kind,options,closesAt;
    if(operation==='notice_create')body=field(form,'공지 내용','textarea',{required:true,maxLength:5000,rows:5});
    if(operation==='event_create'){
      startsAt=field(form,'시작 (한국 시간)','input',{type:'datetime-local',required:true});endsAt=field(form,'종료 (선택, 한국 시간)','input',{type:'datetime-local'});place=field(form,'장소 (선택)','input',{maxLength:300,placeholder:'예: 강남역 ○○식당'});mapUrl=field(form,'지도 링크 (선택)','input',{type:'url',placeholder:'https://',maxLength:2048});reservationUrl=field(form,'식당·장소 예약 링크 (선택)','input',{type:'url',placeholder:'https://',maxLength:2048});body=field(form,'모임 안내 (선택)','textarea',{maxLength:3000,rows:3});
      form.append(el('p','예약 링크는 외부 예약 페이지로 연결합니다. 일정 등록만으로 예약이 확정되지는 않습니다.','helper-text'));
    }
    if(operation==='poll_create'){kind=field(form,'투표 종류','select');for(const [value,label]of [['GENERAL','일반 투표'],['MEAL','식사·맛집 투표']]){const option=el('option',label);option.value=value;kind.append(option);}options=field(form,'선택지 (2~10개)','textarea',{required:true,rows:4,maxLength:1210,placeholder:'한식\n중식\n샐러드'});closesAt=field(form,'마감 (선택, 한국 시간)','input',{type:'datetime-local'});}
    const status=el('p','','dialog-status'),submit=button('등록하기',null,'primary-button');submit.type='submit';form.append(status,submit);dialogBody.append(form);let requestId,lastPayload;
    form.addEventListener('submit',async event=>{event.preventDefault();if(!current(s,run)||submit.disabled)return;status.dataset.error='false';
      try{
        const payload=operation==='notice_create'?{title:title.value,body:body.value}:operation==='event_create'?{title:title.value,description:body.value,startsAt:kstToIso(startsAt.value),...(endsAt.value?{endsAt:kstToIso(endsAt.value)}:{}),place:place.value,mapUrl:mapUrl.value,reservationUrl:reservationUrl.value}:{title:title.value,kind:kind.value,options:options.value.split(/\r?\n/).map(v=>v.trim()).filter(Boolean),...(closesAt.value?{closesAt:kstToIso(closesAt.value)}:{})};
        const serialized=JSON.stringify(payload);if(!requestId||lastPayload!==serialized){requestId=crypto.randomUUID();lastPayload=serialized;}submit.disabled=true;status.textContent='등록하고 있습니다.';
        const result=await client.communityRequest('workspace_command',{roomId:s.roomId,admissionId:s.admissionId,requestId,operation,payload});if(!current(s,run)||!dialog.open||!form.isConnected)return;if(result.roomId!==s.roomId||result.requestId!==requestId)throw Error('등록 결과를 다시 확인해 주세요.');dialog.close();await load();
      }catch(error){if(current(s,run)&&dialog.open&&form.isConnected){status.textContent=error.message||'등록하지 못했습니다.';status.dataset.error='true';if(error.status===401||error.status===403)onError(error,s);}}finally{if(form.isConnected)submit.disabled=false;}
    });
  }
  function renderPlaces(){
    panel.replaceChildren();sectionHead('함께 갈 곳을 찾아보세요','맛집과 모임 장소를 지도에서 찾고, 정해진 장소는 일정에 붙여 주세요.');
    const box=el('section',undefined,'workspace-card places-card'),form=el('form'),query=field(form,'지역·맛집·장소 검색','input',{type:'search',placeholder:'예: 강남역 모임 식당',maxLength:150,required:true}),results=el('div',undefined,'card-actions'),submit=button('지도에서 찾기',null,'primary-button');submit.type='submit';form.append(submit);box.append(form,results,el('p','지도와 예약 서비스는 새 창에서 열립니다. 예약은 해당 서비스에서 직접 확정해 주세요.','helper-text'));panel.append(box);
    form.addEventListener('submit',event=>{event.preventDefault();const value=query.value.trim();if(!value)return;results.replaceChildren();for(const [label,url]of [['네이버 지도',`https://map.naver.com/p/search/${encodeURIComponent(value)}`],['카카오맵',`https://map.kakao.com/?q=${encodeURIComponent(value)}`]])results.append(external(label,url));});
    const s=getScope();panel.append(button('장소와 일정 함께 등록',()=>createDialog('event_create',s),'small-button'));
  }
  function renderBenefits(cards,s){
    panel.replaceChildren();const head=sectionHead('모임 혜택·광고','닥터펫에서 승인한 기업 소식과 공동구매 안내를 확인하세요.'),actions=el('div',undefined,'workspace-actions');actions.append(button('새로고침',()=>void load()));if(onOrders)actions.append(button('내 신청 내역',onOrders));if(isEnterprise())actions.append(button('기업 신청·권한',onCommerce));head.append(actions);
    const list=el('div',undefined,'workspace-cards');for(const row of cards){if(!UUID.test(row?.id||''))continue;const box=card(row.title,row.kind==='GROUP_BUY'?'공동구매 안내':row.kind==='SPONSOR'?'스폰서':'광고'),link=external(row.kind==='GROUP_BUY'?'공동구매 안내 열기':'자세히 보기',row.destinationUrl);box.append(el('p',row.enterpriseName||'기업 소식','enterprise-name'),el('p',row.description,'card-body'));if(link){link.addEventListener('click',()=>onAdEvent?.(s,row.id,'CLICK'));box.append(link);}if(row.kind==='GROUP_BUY'&&onOrder)box.append(button('공동구매 신청',()=>onOrder(s,row),'primary-button'));box.dataset.cardId=row.id;if(row.expiresAt)box.append(el('p','게시 기간 · '+dateText(row.expiresAt),'card-meta'));list.append(box);}panel.append(list);observeAds(list,s);if(!list.children.length)hint('현재 이 모임에 게시된 혜택·광고가 없습니다.');
  }
  return {select,get section(){return section;},setRoom(){selectedDay=null;select('chat',{refreshChat:false});},clear(){reset();panel.replaceChildren();},dispose(){if(!alive)return;alive=false;reset();dialog.remove();}};
}
