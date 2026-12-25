function carePath(path){
 const a=new URL(path,location.origin),q=new URLSearchParams(location.search);
 a.searchParams.set('clinic',q.get('clinic'));a.searchParams.set('room',q.get('room'));a.searchParams.set('side','guardian');
 return '/api/branded-care/api/direct-care/chat'+a.pathname.slice(4)+a.search;
}// A draft stays out of the chat composer until the guardian explicitly sends it.
function makeGuardianRecordingReview({dialog,transcribe,onSend,limit=()=>300,win=window}){
 const audio=dialog.querySelector('audio'),text=dialog.querySelector('[data-transcript]'),status=dialog.querySelector('[role=status]');
 const audioOnly=dialog.querySelector('[data-audio-only]');
 const retry=dialog.querySelector('[data-retry]'),send=dialog.querySelector('[data-send]'),cancel=dialog.querySelector('[data-cancel]');
 let current=null;
 function clear(close=true){
  const old=current;current=null;
  if(old){old.controller?.abort();win.URL.revokeObjectURL(old.url);}
  audio.removeAttribute('src');text.textContent='';text.hidden=true;status.textContent='';update();
  if(close&&dialog.open)dialog.close();
 }
 function update(){
  send.disabled=!current||!!current.controller||!text.textContent.trim();
  retry.hidden=!current?.failed;
  if(audioOnly)audioOnly.hidden=!current?.failed||!!current?.controller;
 }
 async function convert(entry){
  if(current!==entry||entry.controller)return;
  const controller=new AbortController();entry.controller=controller;entry.failed=false;
  status.textContent='녹음을 글로 바꾸고 있어요. 아직 병원에 보내지 않았어요.';update();
  try{
   const value=await transcribe(entry.file,controller.signal);
   if(current!==entry)return;
   if(typeof value!=='string'||!value.trim())throw Error();
   text.textContent=value.trim();text.hidden=false;
   status.textContent=[...text.textContent].length>limit()?'받아쓴 글이 한 번에 보낼 수 있는 길이를 넘었어요. 취소 후 짧게 나눠 녹음해 주세요.':'';
  }catch{
   if(current===entry){entry.failed=true;status.textContent='글로 바꾸지 못했어요. 다시 변환하거나 취소해 주세요.';}
  }finally{
   if(current===entry){entry.controller=null;update();}
  }
 }
 retry.addEventListener('click',()=>{if(current)void convert(current);});
 cancel.addEventListener('click',()=>clear());
 dialog.addEventListener('cancel',event=>{event.preventDefault();clear();});
 function submit(onlyAudio){
  const entry=current,value=onlyAudio?'':text.textContent.trim();
  if(!entry||entry.controller||(onlyAudio?!entry.failed:!value))return;
  if([...value].length>limit()){status.textContent='이 음성은 길어서 보낼 수 없어요. 취소 후 짧게 나눠 녹음해 주세요.';return;}
  // Release first so the existing form submission can proceed; never issue a second request here.
  const file=entry.file;current=null;
  const result=onSend(file,value);
  if(result===false){current=entry;status.textContent='아직 보낼 수 없어요. 잠시 뒤 다시 눌러 주세요.';return;}
  win.URL.revokeObjectURL(entry.url);clear();
 }
 send.addEventListener('click',()=>submit(false));
 audioOnly?.addEventListener('click',()=>submit(true));
 update();
 return {active:()=>!!current,clear,start(file){
  clear();const entry={file,url:win.URL.createObjectURL(file),controller:null,failed:false};current=entry;
  audio.src=entry.url;
  try{dialog.showModal();}catch(error){clear();throw error;}
  void convert(entry);
 }};
}

function makeFirstPetGate({button,prompt,dialog,guide,title,openCard,queue=requestAnimationFrame}){
 let attempted=false,generation=0;
 const open=()=>{
  guide.hidden=false;
  title?.setAttribute('tabindex','-1');
  title?.setAttribute('autofocus','');
  try{openCard();}catch{}
 };
 if(button)button.onclick=open;
 function reset(){generation++;attempted=false;if(prompt)prompt.hidden=true;guide.hidden=true;}
 return {
  update({allowed,ready}){
   if(!allowed){reset();return;}
   if(ready){
    if(attempted&&dialog.open)dialog.close();
    reset();return;
   }
   if(prompt)prompt.hidden=false;
   guide.hidden=false;
   if(attempted)return;
   attempted=true;
   const stamp=++generation;
   open();
   if(!dialog.open)queue(()=>{if(stamp===generation&&!dialog.open)open();});
  },reset
 };
}

const nativeQrClinic=/^[0-9]{18}$/;
const nativeQrRoom=/^pair-[a-f0-9]{32}$/;
const nativeQrToken=/^[a-f0-9]{64}$/;
const nativeQrSessionPrefix=clinic=>clinic==='386000001020110005'?'dp-care:ezi-qr-session:v2:':'dp-care:verified-room:v2:'+clinic+':';
const previousQrSessionPrefix='dp-care:ezi-qr-session:v1:';
const previousQrSessionLife=30*60_000;
const nativeQrSessionLife=30*24*60*60_000;

function firstPartyQrWindow(win){
 try{
  if(!win || !win.location.origin || win.location.origin==='null')return false;
  for(let frame=win;frame!==win.top;frame=frame.parent){
   if(frame.parent.location.origin!==win.location.origin)return false;
  }
  return true;
 }catch{return false;}
}

// Different chat tabs write different keys, so simultaneous visits cannot select
// a room by accident. The landing rechecks every candidate with guardian intake.
function verifiedQrSessions(clinic,{win=globalThis.window,now=Date.now()}={}){
 if(!nativeQrClinic.test(clinic||'')||!firstPartyQrWindow(win))return [];
 const sessions=new Map(), prefix=nativeQrSessionPrefix(clinic);
 try{
  const storage=win.localStorage;
  for(let i=storage.length-1;i>=0;i--){
   const key=storage.key(i);
   const previous=clinic==='386000001020110005'&&key?.startsWith(previousQrSessionPrefix);
   if(!previous&&!key?.startsWith(prefix))continue;
   const room=key.slice((previous?previousQrSessionPrefix:prefix).length);
   let entry;
   try{entry=JSON.parse(storage.getItem(key));}catch{}
   let verifiedAt=entry?.verifiedAt;
   if(previous)verifiedAt=Number.isSafeInteger(entry?.until)?entry.until-previousQrSessionLife:null;
   if(!nativeQrRoom.test(room)||typeof entry?.token!=='string'||!nativeQrToken.test(entry.token)||
      !Number.isSafeInteger(verifiedAt)||verifiedAt<=0||verifiedAt>now||verifiedAt<=now-nativeQrSessionLife){
    storage.removeItem(key);continue;
   }
   const current=sessions.get(room);
   if(!current||current.verifiedAt<verifiedAt||(!previous&&current.verifiedAt===verifiedAt)){
    sessions.set(room,{token:entry.token,verifiedAt,previous});
   }
  }
  // A page running the old release may prune v1 after half an hour. Copy the
  // last verified instant, never the current scan time, into the new format.
  for(const [room,entry] of sessions){
   if(entry.previous){
    try{storage.setItem(prefix+room,JSON.stringify({token:entry.token,verifiedAt:entry.verifiedAt}));}catch{}
   }
  }
 }catch{return [];}
 return Array.from(sessions,([room,{token}])=>({room,token}));
}

function rememberVerifiedQrSession(clinic,room,token,{win=globalThis.window,now=Date.now()}={}){
 if(!nativeQrClinic.test(clinic||'')||!nativeQrRoom.test(room)||!nativeQrToken.test(token)||!firstPartyQrWindow(win))return;
 try{
  verifiedQrSessions(clinic,{win,now});
  win.localStorage.setItem(nativeQrSessionPrefix(clinic)+room,JSON.stringify({token,verifiedAt:now}));
 }catch{ /* An open chat can still respond through its own channel. */ }
}

let lastVerifiedGuardian=null;
function syncVerifiedGuardianSession({allowed,clinic,room,token}){
 if(!allowed||!nativeQrClinic.test(clinic||'')||!nativeQrRoom.test(room)||!nativeQrToken.test(token)||!firstPartyQrWindow(globalThis.window)){
  lastVerifiedGuardian=null;return;
 }
 const now=Date.now();
 if(lastVerifiedGuardian?.clinic===clinic&&lastVerifiedGuardian.room===room&&lastVerifiedGuardian.token===token&&now-lastVerifiedGuardian.savedAt<60000)return;
 rememberVerifiedQrSession(clinic,room,token,{now});
 lastVerifiedGuardian={clinic,room,token,savedAt:now};
}

const guardianPcCodeInterval=10_000;
let guardianPcCodeSession=null;

function renderGuardianPcCodes(session,entries=[],message=''){
 const now=Date.now();
 const live=entries.filter(entry=>entry.expiresAt>now).sort((a,b)=>b.expiresAt-a.expiresAt);
 const fingerprint=JSON.stringify([live,message]);
 if(fingerprint===session.rendered)return;
 session.rendered=fingerprint;
 session.win.clearTimeout(session.expiryTimer);
 const {banner,button,note,digits,heading}=session;
 const wasHidden=banner.hidden;
 if(!live.length){
  digits.textContent='';
  note.textContent=message;
  banner.hidden=!message;
  if(message){
   banner.className='pc-link-help';
   if(banner.firstElementChild!==note)banner.replaceChildren(note,button);
   if(wasHidden)session.host.scrollTop=session.host.scrollHeight;
  }
  return;
 }
 const code=live[0].code;
 const grouped=code.slice(0,4)+' '+code.slice(4);
 const isNew=digits.textContent!==grouped;
 digits.textContent=grouped;
 session.manual=false;
 note.textContent=live.length>1
  ?'가장 최근에 연결을 요청한 기기에 입력해 주세요. 다른 기기를 연결하려면 그 기기에서 ‘새 번호 요청’을 눌러 주세요.'
  :'연결을 요청한 기기에 이 숫자 8자리를 입력해 주세요.';
 banner.className='pc-link-card';
 if(banner.firstElementChild!==heading)banner.replaceChildren(heading,digits,note);
 banner.hidden=false;
 if(isNew)session.host.scrollTop=session.host.scrollHeight;
 const firstExpiry=Math.min(...live.map(entry=>entry.expiresAt));
 session.expiryTimer=session.win.setTimeout(()=>{
  if(guardianPcCodeSession===session)renderGuardianPcCodes(session,live);
 },firstExpiry-now);
}

function createGuardianPcCodePanel(session){
 const doc=session.host.ownerDocument;
 const banner=doc.createElement('section'),button=doc.createElement('button');
 banner.id='guardian-pc-code';
 banner.hidden=true;
 banner.setAttribute('role','status');
 banner.setAttribute('aria-live','polite');
 banner.setAttribute('aria-atomic','true');
 button.type='button';
 button.textContent='다시 확인';
 button.onclick=()=>{
  session.manual=true;
  renderGuardianPcCodes(session,[],'연결번호를 확인하고 있어요.');
  void readGuardianPcCode(session,true);
 };
 const heading=doc.createElement('strong');
 heading.textContent='기기 연결번호';
 const digits=doc.createElement('strong');
 digits.id='guardian-pc-code-value';
 digits.setAttribute('data-guardian-pc-code-value','');
 digits.dir='ltr';
 const note=doc.createElement('p');
 Object.assign(session,{banner,button,heading,digits,note});
 // The message list is replaced by chat polling. Its next sibling shares
 // the same scroll area without becoming part of the saved conversation.
 session.host.append(banner);
 renderGuardianPcCodes(session);
}

async function readGuardianPcCode(session,immediate=false){
 const doc=session.host.ownerDocument;
 if(guardianPcCodeSession!==session||doc.hidden||session.suspended||!session.host.isConnected||session.request||(!immediate&&Date.now()<session.nextRead))return;
 session.win.clearTimeout(session.pollTimer);
 session.nextRead=Date.now()+guardianPcCodeInterval;
 const controller=new AbortController();
 session.request=controller;
 const timeout=session.win.setTimeout(()=>controller.abort(),8000);
 try{
  const response=await session.win.fetch('/api/branded-care/api/direct-care/pair/code-check?clinic='+session.clinic,{
   method:'POST',cache:'no-store',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',
   headers:{authorization:'Bearer '+session.token,'content-type':'application/json'},
   body:JSON.stringify({room:session.room}),signal:controller.signal
  });
  if(!response.ok)throw Error('PC_CODE_UNAVAILABLE');
  const data=await response.json();
  if(guardianPcCodeSession!==session||session.request!==controller||doc.hidden||!session.host.isConnected)return;
  if(data?.stage==='idle'){
   const name=typeof data.guardianName==='string'?data.guardianName.trim():'';
   const identity=name?'이 방에 등록된 보호자 이름은 ‘'+name+'’예요. ':'';
   const message=session.manual?'이 방에 도착한 연결 요청이 없어요. '+identity+'새 기기에서 이 병원에 등록한 보호자 이름과 휴대전화 번호로 ‘연결번호 요청’을 눌러 주세요.':'';
   renderGuardianPcCodes(session,[],message);
   return;
  }
  if(data?.stage!=='code')throw Error('PC_CODE_UNAVAILABLE');
  const rows=Array.isArray(data.requests)?data.requests.slice(0,4):[data];
  const entries=rows.filter(row=>typeof row?.code==='string'&&/^\d{8}$/.test(row.code)&&Number.isSafeInteger(row.expiresAt))
   .map(row=>({code:row.code,expiresAt:row.expiresAt}));
  renderGuardianPcCodes(session,entries);
 }catch{
  if(guardianPcCodeSession===session&&session.request===controller)renderGuardianPcCodes(session,[],session.manual?'연결번호를 확인하지 못했어요. 잠시 후 다시 눌러 주세요.':'');
 }finally{
  session.win.clearTimeout(timeout);
  if(guardianPcCodeSession===session&&session.request===controller){
   session.request=null;
   if(!doc.hidden&&!session.suspended&&session.host.isConnected)
    session.pollTimer=session.win.setTimeout(()=>void readGuardianPcCode(session,true),Math.max(0,session.nextRead-Date.now()));
  }
 }
}

function suspendGuardianPcCode(session){
 session.suspended=true;
 session.request?.abort();
 session.request=null;
 session.win.clearTimeout(session.pollTimer);
 session.manual=false;
 renderGuardianPcCodes(session);
}

function clearGuardianPcCode(){
 const session=guardianPcCodeSession;
 if(!session)return;
 guardianPcCodeSession=null;
 suspendGuardianPcCode(session);
 session.host.ownerDocument.removeEventListener('visibilitychange',session.onVisibility);
 session.win.removeEventListener('pagehide',session.onPageHide);
 session.win.removeEventListener('pageshow',session.onVisibility);
 session.win.removeEventListener('focus',session.onFocus);
 session.banner.remove();
}

function syncGuardianPcCode({enabled,clinic,room,token,host,autoCheck=false}){
 if(!/^[0-9]{18}$/.test(clinic||'')||!enabled||!host?.isConnected||!/^pair-[0-9a-f]{32}$/.test(room||'')||!/^[0-9a-f]{64}$/.test(token||'')){
  clearGuardianPcCode();return;
 }
 let session=guardianPcCodeSession;
 if(!session||session.clinic!==clinic||session.room!==room||session.token!==token||session.host!==host){
  clearGuardianPcCode();
  const doc=host.ownerDocument;
  session={clinic,room,token,host,win:doc.defaultView,request:null,nextRead:0,rendered:null,suspended:doc.hidden,manual:autoCheck===true};
  guardianPcCodeSession=session;
  createGuardianPcCodePanel(session);
  if(session.manual)renderGuardianPcCodes(session,[],'연결번호를 확인하고 있어요.');
  session.onVisibility=()=>{
   if(doc.hidden){suspendGuardianPcCode(session);return;}
   session.suspended=false;
   void readGuardianPcCode(session,true);
  };
  session.onFocus=()=>void readGuardianPcCode(session);
  session.onPageHide=event=>{if(event.persisted)suspendGuardianPcCode(session);else clearGuardianPcCode();};
  doc.addEventListener('visibilitychange',session.onVisibility);
  session.win.addEventListener('pagehide',session.onPageHide);
  session.win.addEventListener('pageshow',session.onVisibility);
  session.win.addEventListener('focus',session.onFocus);
 }
 return readGuardianPcCode(session);
}

// Use only the authenticated room feature flag and its current clinic.
let releaseEziGuardianMenu = null;

function syncEziGuardianMenu(room, doc = document) {
  if (room?.role !== 'guardian' || room.bookingEnabled !== true) {
    releaseEziGuardianMenu?.();
    releaseEziGuardianMenu = null;
    return;
  }
  const clinic=new URLSearchParams(doc.defaultView.location?.search||'').get('clinic');
  if(!/^[0-9]{18}$/.test(clinic||''))return;
  if (releaseEziGuardianMenu) return;
  const nav = doc.querySelector('#hello .guardian-services');
  if (!nav) return;

  function openButton(label, action) {
    const button = doc.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.dataset.careAction = action;
    button.setAttribute('aria-haspopup', 'dialog');
    button.onclick = () => doc.dispatchEvent(new doc.defaultView.Event('doctorpet:open-' + action));
    return button;
  }
  const news = openButton('우리 병원 소식', 'news');
  const unread = doc.createElement('span');
  unread.className = 'care-news-count';
  unread.hidden = true;
  unread.setAttribute('aria-hidden', 'true');
  news.append(unread);
  function updateUnread(event) {
    const count = event.detail?.count;
    if (!Number.isSafeInteger(count) || count < 0) return;
    unread.hidden = count === 0;
    unread.textContent = count > 99 ? '99+' : String(count);
    news.setAttribute('aria-label', count ? '우리 병원 소식, 읽지 않은 소식 ' + count + '건' : '우리 병원 소식');
  }
  const reading = doc.createElement('a');
  reading.textContent = '건강수첩';
  reading.dataset.careAction = 'reading';
  reading.href = '/unified-1225/public-clinic/guardian-reading/?'+new URLSearchParams({clinic,v:'public770'});
  const desktop = doc.defaultView.matchMedia?.('(hover: hover) and (pointer: fine)')?.matches === true;
  reading.target = desktop ? '_top' : '_blank';
  reading.rel = 'noopener noreferrer';
  reading.setAttribute('aria-label', '건강수첩 · 강아지와 고양이 건강정보 770편' + (desktop ? '' : ', 새 창'));

  nav.dataset.eziCareMenu = '';
  nav.append(news, reading);
  doc.addEventListener('doctorpet:news-unread', updateUnread);
  releaseEziGuardianMenu = () => {
    doc.removeEventListener('doctorpet:news-unread', updateUnread);
    delete nav.dataset.eziCareMenu;
    news.remove();
    reading.remove();
  };
}

// Resolve only the public map destination. No room identifier or token is read or sent.
function prepareGuardianServiceNavigation(doc, fetcher = doc.defaultView.fetch.bind(doc.defaultView)) {
  const nav=doc.querySelector('#hello .guardian-services');
  if(!nav)return;
  const desktop=doc.defaultView.matchMedia?.('(hover: hover) and (pointer: fine)')?.matches===true;
  const notebook=nav.querySelector(':scope > a[href="/unified-1225/guardian/"]');
  if(desktop&&notebook)notebook.target='_top';
  const map=doc.getElementById('ezi-map');
  if(!map||map.dataset.destinationRequested==='1')return;
  const url=new URL(map.href,doc.baseURI);
  if(url.origin!==doc.defaultView.location.origin||url.pathname!=='/unified-1225/care/clinic-location')return;
  map.dataset.destinationRequested='1';
  url.searchParams.set('format','destination');
  // The anchor stays usable with its same-tab HTTP redirect while prefetch is pending.
  void Promise.resolve().then(()=>fetcher(url.href,{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'}))
   .then(r=>r.ok?r.json():null).then(data=>{
    if(typeof data?.location!=='string')return;
    const dest=new URL(data.location);
    if(dest.origin==='https://place.map.kakao.com'&&/^\/\d+$/.test(dest.pathname)||
       dest.origin==='https://map.kakao.com'&&dest.pathname.startsWith('/link/search/')){
      map.href=dest.href;
    }
   }).catch(()=>{});
}

let guardianNewsView=null;
function syncGuardianCareNews(room,requestFor){
 const query=new URLSearchParams(location.search);
 const roomId=query.get('room'),clinic=query.get('clinic');
 if(!room?.bookingEnabled||room.role!=='guardian'||!/^[0-9]{18}$/.test(clinic||'')||!roomId){
  guardianNewsView?.destroy();guardianNewsView=null;return;
 }
 if(guardianNewsView?.id===roomId&&guardianNewsView.clinic===clinic){guardianNewsView.poll();return;}
 guardianNewsView?.destroy();
 guardianNewsView=mountGuardianCareNews(clinic,roomId,requestFor,query.get('action')==='news');
}
function mountGuardianCareNews(clinic,roomId,requestFor,openOnLoad){
 const legacy=clinic==='386000001020110005';
 const pushScope=legacy?'/unified-1225/care/welcome/':'/unified-1225/care/welcome/alerts/'+clinic+'/';
 const pushScript='/unified-1225/care/welcome/clinic-news-sw.js'+(legacy?'':'?clinic='+clinic);
 const life=new AbortController(),signal=life.signal;
 const make=(tag,label='',parent=null)=>{const node=document.createElement(tag);node.textContent=label;parent?.append(node);return node;};
 const button=(label,parent)=>{const node=make('button',label,parent);node.type='button';return node;};
 const style=make('style');style.textContent=`
 #dp-clinic-news-view{box-sizing:border-box;width:min(34rem,calc(100% - 20px));max-height:86vh;max-height:86dvh;overflow:auto;padding:16px;border:1px solid #bad5c9;border-radius:16px;color:#183c32;background:white;font:1rem/1.5 system-ui;text-align:left}
 #dp-clinic-news-view::backdrop{background:#12342b61}
 #dp-clinic-news-view header{display:flex;align-items:center;justify-content:space-between;gap:10px}
 #dp-clinic-news-view h2{font-size:1.2rem;margin:0}
 #dp-clinic-news-view button,#dp-clinic-news-view a{color:#165640;font:inherit}
 #dp-clinic-news-view button{background:#eff8f3;border:1px solid #b3d1c3;border-radius:8px;min-height:44px;padding:6px 12px;cursor:pointer}
 #dp-clinic-news-view button[hidden],#dp-clinic-news-view a[hidden]{display:none}
 #dp-clinic-news-view .dp-news-status{font-size:.875rem;margin:6px 0;color:#355d51}
 #dp-clinic-news-view .dp-news-entry{border-bottom:1px solid #daE6df;padding:8px 0}
 #dp-clinic-news-view .dp-news-entry summary{cursor:pointer;min-height:44px;list-style-position:inside;overflow-wrap:anywhere;padding:4px 0}
 #dp-clinic-news-view .dp-news-entry strong{color:#203c32}
 #dp-clinic-news-view .dp-news-entry small{color:#3c6556;font-size:.86rem;display:block}
 #dp-clinic-news-view .dp-news-entry p{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.6;margin:5px 0 10px}
 #dp-clinic-news-view .dp-news-toolbar{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:10px 0}
 #dp-clinic-news-view .dp-news-pager{margin-top:8px;width:100%}
 `;document.head.append(style);
 const dialog=make('dialog');dialog.id='dp-clinic-news-view';dialog.setAttribute('aria-labelledby','dp-clinic-news-title');document.body.append(dialog);
 const header=make('header','',dialog);make('h2','우리 병원 소식',header).id='dp-clinic-news-title';
 const close=button('닫기',header);
 const toolbar=make('div','',dialog);toolbar.className='dp-news-toolbar';
 const push=button('휴대폰 알림 받기',toolbar);push.hidden=true;
 const openTop=make('a','새 창에서 알림 설정',toolbar);openTop.hidden=true;openTop.href=location.href;openTop.target='_blank';openTop.rel='noopener noreferrer';
 const pushStatus=make('p','',dialog);pushStatus.setAttribute('role','status');pushStatus.className='dp-news-status';
 const status=make('p','',dialog);status.className='dp-news-status';status.setAttribute('role','status');
 const list=make('div','',dialog),more=button('이전 소식 더 보기',dialog);more.className='dp-news-pager';more.hidden=true;
 let feed=[],cursor=null,unread=0,key=null,loaded=false,reading=false,last=0,revision=0,registration=null,subscribed=false,checkedSubscription=false;
 const pending=new Set(),knownRead=new Set();
 const dates=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'long',day:'numeric'});
 function showCount(){document.dispatchEvent(new CustomEvent('doctorpet:news-unread',{detail:{count:unread}}));}
 async function request(path,data){
  const options=data?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data),signal}:{signal};
  const result=await requestFor(path,options);
  if(!result.ok)throw Error('소식을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
  return result.json();
 }
 async function markRead(item,meta){
  if(item.read||pending.has(item.id))return;
  pending.add(item.id);
  try{
   await request('/api/news',{action:'read',id:item.id});if(signal.aborted)return;
   if(!knownRead.has(item.id)){
    knownRead.add(item.id);item.read=true;unread=Math.max(0,unread-1);
    const current=list.querySelector('[data-news-id="'+item.id+'"] small')||meta;
    current.textContent=dates.format(item.publishedAt)+' · 읽음';showCount();
   }
  }catch{if(!signal.aborted)status.textContent='읽음 표시를 저장하지 못했어요. 소식을 다시 열어 주세요.';}
  finally{pending.delete(item.id);}
 }
 function render(items,append){
  const expanded=new Set([...list.querySelectorAll('details[open]')].map(entry=>entry.dataset.newsId));
  if(!append)list.replaceChildren();
  for(const item of items){
   if(knownRead.has(item.id))item.read=true;
   const entry=make('details','',list);entry.className='dp-news-entry';entry.dataset.newsId=item.id;
   const summary=make('summary','',entry);
   make('strong',item.category+' · '+item.title,summary);
   const meta=make('small',dates.format(item.publishedAt)+' · '+(item.read?'읽음':'새 소식'),summary);
   make('p',item.body,entry);
   entry.addEventListener('toggle',()=>{if(entry.open)void markRead(item,meta);},{signal});
   if(expanded.has(item.id))entry.open=true;
  }
  more.hidden=!cursor;
 }
 function supported(){return !!key&&window.isSecureContext&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;}
 function setPush(){
  push.hidden=!supported();
  if(key&&!supported()&&!pushStatus.textContent){
   const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
   if(ios&&!window.matchMedia('(display-mode: standalone)').matches){
    pushStatus.textContent='아이폰·아이패드는 건강관리실을 홈 화면에 추가한 뒤 앱에서 알림을 켜 주세요.';
    openTop.hidden=window.top===window;
   }
  }
  push.textContent=subscribed?'휴대폰 알림 끄기':'휴대폰 알림 받기';
  if(notificationAvailable()&&Notification.permission==='denied'&&!subscribed){
   push.hidden=true;pushStatus.textContent='휴대폰 알림은 브라우저의 사이트 알림 설정에서 허용할 수 있어요.';
  }
 }
 function notificationAvailable(){return typeof Notification!=='undefined';}
 async function checkSubscription(){
  if(checkedSubscription||!supported())return;checkedSubscription=true;
  try{
   registration=await navigator.serviceWorker.getRegistration(pushScope);
   if(registration?.scope!==new URL(pushScope,location.origin).href)registration=null;
   if(signal.aborted)return;
   const sub=await registration?.pushManager.getSubscription();
   if(sub){const result=await request('/api/news',{action:'subscription',endpoint:sub.endpoint});subscribed=result.subscribed===true;}
  }catch{checkedSubscription=false;}
  if(!signal.aborted)setPush();
 }
 async function refresh(append=false,onOpen=false){
  if(signal.aborted||(reading&&!onOpen))return;
  const current=++revision;reading=true;last=Date.now();more.disabled=true;
  try{
   const page=await request('/api/news'+(append&&cursor?'?before='+cursor:''));
   if(signal.aborted||current!==revision)return;
   const rows=Array.isArray(page.items)?page.items:[];
   let next=append?[...feed,...rows]:rows,nextCursor=page.nextBefore;
   if(!append&&rows.length&&page.nextBefore){
    // A fresh first page may overlap the older pages that the guardian already opened.
    const edge=feed.findIndex(item=>item.id===rows.at(-1).id);
    if(edge>=0&&edge+1<feed.length){next=[...rows,...feed.slice(edge+1)];nextCursor=cursor;}
   }
   const changed=next.length!==feed.length||next.some((item,index)=>item.id!==feed[index].id||item.read!==feed[index].read);
   feed=next;cursor=nextCursor;unread=page.unread;key=page.pushKey;loaded=true;showCount();setPush();
   if(changed)render(append?rows:feed,append);
   else more.hidden=!cursor;
   status.textContent=feed.length?'':'아직 등록된 병원 소식이 없습니다.';
   if(dialog.open)await checkSubscription();
  }catch{if(!signal.aborted&&current===revision){loaded=false;status.textContent='병원 소식을 불러오지 못했어요. 다시 열어 주세요.';}}
  finally{if(current===revision){reading=false;more.disabled=false;}}
 }
 function poll(){if(!document.hidden&&!reading&&Date.now()-last>(dialog.open?15000:60000))void refresh();}
 function open(){
  if(signal.aborted)return;
  if(!dialog.open){if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','');}
  if(!loaded)status.textContent='소식을 불러오는 중입니다.';
  void refresh(false,true);
 }
 close.onclick=()=>{if(dialog.close)dialog.close();else dialog.removeAttribute('open');};
 more.onclick=()=>{if(cursor)void refresh(true);};
 push.onclick=async()=>{
  if(push.disabled||!supported())return;push.disabled=true;pushStatus.textContent='';openTop.hidden=true;
  try{
   if(subscribed){
    const sub=await registration?.pushManager.getSubscription();
    if(sub){await request('/api/news',{action:'unsubscribe',endpoint:sub.endpoint});await sub.unsubscribe();}
    subscribed=false;pushStatus.textContent='이 기기의 병원 소식 알림을 껐습니다.';
   }else{
    if(await Notification.requestPermission()!=='granted')throw Error('알림 권한을 허용하면 새 병원 소식을 휴대폰에서 받을 수 있어요.');
    registration=await navigator.serviceWorker.register(pushScript,{scope:pushScope});
    await waitForClinicPushWorker(registration);
    if(signal.aborted)return;
    const bytes=Uint8Array.from(atob(key.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-key.length%4)%4)),c=>c.charCodeAt(0));
    let sub=await registration.pushManager.getSubscription();
    if(!sub)sub=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
    await request('/api/news',{action:'subscribe',endpoint:sub.endpoint});subscribed=true;
    pushStatus.textContent='이 기기로 새 병원 소식 알림을 받습니다.';
   }
  }catch(error){
   if(signal.aborted)return;
   pushStatus.textContent=error.message?.startsWith('알림 권한')?error.message:'휴대폰 알림 설정을 완료하지 못했어요. 브라우저 알림 권한을 확인해 주세요.';
   openTop.hidden=window.top===window;
  }finally{if(!signal.aborted){push.disabled=false;setPush();}}
 };
 document.addEventListener('doctorpet:open-news',open,{signal});document.addEventListener('visibilitychange',poll,{signal});
 const timer=window.setInterval(()=>{if(dialog.open)poll();},16000);
 if(openOnLoad)open();else poll();
 return {id:roomId,clinic,poll,destroy(){window.clearInterval(timer);life.abort();if(dialog.open)close.click();dialog.remove();style.remove();}};
}

// A clinic-specific registration can receive push without controlling the chat URL.
async function waitForClinicPushWorker(registration){
 if(registration.active?.state==='activated')return;
 const worker=registration.installing||registration.waiting||registration.active;
 if(!worker)throw Error('PUSH_WORKER_UNAVAILABLE');
 await new Promise((resolve,reject)=>{
  const finish=active=>{
   worker.removeEventListener('statechange',onChange);clearTimeout(timer);
   if(active)resolve();else reject(Error('PUSH_WORKER_UNAVAILABLE'));
  };
  const onChange=()=>{
   if(worker.state==='activated')finish(true);
   else if(worker.state==='redundant')finish(false);
  };
  const timer=setTimeout(()=>finish(false),15000);
  worker.addEventListener('statechange',onChange);onChange();
 });
}

function eziEdgeGeometry(r,side,dx,dy,w,h){
 let x=r.left,y=r.top,ex=x+r.width,ey=y+r.height;
 const c=(v,a,b)=>Math.max(a,Math.min(Math.max(a,b),v));
 if(side==='left')x=c(x+dx,6,ex-360);
 if(side==='right')ex=c(ex+dx,x+360,w-6);
 if(side==='top')y=c(y+dy,6,ey-360);
 if(side==='bottom')ey=c(ey+dy,y+360,h-6);
 return {left:x,top:y,width:ex-x,height:ey-y};
}
function mountEziEdgeHandles({surface,win,active,read,apply}){
 const doc=surface.ownerDocument,parts=[];
 for(const side of ['top','bottom','left','right']){
  const e=doc.createElement('div');e.dataset.eziEdge=side;e.setAttribute('aria-hidden','true');
  const vertical=side==='left'||side==='right';
  e.style.cssText='position:absolute;z-index:90;touch-action:none;cursor:'+(vertical?'ew':'ns')+'-resize;'+side+':0;'+(vertical?'width:7px;top:13px;bottom:28px':'height:7px;left:13px;right:28px');
  e.hidden=true;surface.append(e);parts.push(e);let drag;
  e.onpointerdown=ev=>{
   if(ev.button!==0||!active())return;
   drag={id:ev.pointerId,x:ev.clientX,y:ev.clientY,r:read()};e.setPointerCapture(ev.pointerId);ev.preventDefault();
  };
  e.onpointermove=ev=>{if(drag?.id===ev.pointerId&&active())apply(eziEdgeGeometry(drag.r,side,ev.clientX-drag.x,ev.clientY-drag.y,win.innerWidth,win.innerHeight));};
  e.onpointerup=e.onpointercancel=e.onlostpointercapture=()=>{drag=null;};
 }
 return open=>{for(const part of parts)part.hidden=!open;};
}
function isEziHeaderBlank(target,zone){
 return target===zone||!target?.closest?.('button,a,input,select,textarea,summary,label,[role=button],.chat-brand,.brand-slot,.welcome-copy,[contenteditable],.dp-chat-copy-status,.dp-chat-copy-wrap');
}
function isEziConversationBlank(event,zone){
 const target=event.target;
 if(target!==zone&&target?.id!=='messages')return false;
 const box=zone.getBoundingClientRect();
 if(event.clientX<box.left||event.clientY<box.top||event.clientX>=box.left+zone.clientWidth||event.clientY>=box.top+zone.clientHeight)return false;
 return true;
}

const eziGuardianClinic='386000001020110005';
const directRoom=/^pair-[0-9a-f]{32}$/;
const eziGuardianPopupWidth=600;
const directToken=/^[a-f0-9]{64}$/;
function guardianDesktopQuery(location){
 const q=new URLSearchParams(location.search);
 if(q.getAll('clinic').length!==1||!/^[0-9]{18}$/.test(q.get('clinic')||'')||q.getAll('room').length!==1||!directRoom.test(q.get('room')||''))return null;
 return q;
}
function guardianPopupToken(win){
 const q=guardianDesktopQuery(win.location);
 if(!q||q.get('view')!=='popup'||win!==win.top)return '';
 try{const token=win.localStorage.getItem('dp-care:guest:v1:'+q.get('clinic'));return directToken.test(token||'')?token:'';}catch{return '';}
}
function mountEziGuardianDesktopTools({win,tools,token,notify,openChat,desktop}){
 const q=guardianDesktopQuery(win.location);
 if(!q||!tools||!directToken.test(token))return;
 const doc=tools.ownerDocument,brand=tools.parentElement,intro=brand?.parentElement;
 if(!intro||!brand?.classList.contains('brand-stack')||!intro.classList.contains('welcome-intro'))return;
 const status=message=>notify(message);
 const popupView=q.get('view')==='popup'&&win===win.top;
 const width=desktop||win.matchMedia('(hover: hover) and (pointer: fine)');
 const small=doc.createElement('button');
 small.className='ezi-guardian-desktop-btn';small.type='button';small.textContent=popupView?'작은 창 닫기':'채팅창 띄우기';
 let popup=null;
 small.onclick=()=>{
  if(popupView){win.close();return;}
  if(!width.matches)return;
  if(typeof openChat==='function'){openChat();return;}
  try{
   if(win.localStorage.getItem('dp-care:guest:v1:'+q.get('clinic'))!==token){status('건강관리실에서 대화를 다시 연 다음 작은 창을 열어 주세요.');return;}
   if(popup&&!popup.closed){popup.focus();return;}
   const child=win.open('about:blank','_blank','popup,width='+eziGuardianPopupWidth+',height=760,resizable=yes,scrollbars=yes');
   if(!child){status('작은 창이 차단됐어요. 브라우저에서 팝업을 허용하고 다시 눌러 주세요.');return;}
   try{
    const path='/unified-1225/assets/care25-r1/chat.html?'+new URLSearchParams({clinic:q.get('clinic'),room:q.get('room'),view:'popup'});
    child.opener=null;child.location.replace(new URL(path,win.location.origin).href);popup=child;
   }catch{child.close();status('작은 창을 열지 못했어요. 여기에서 대화를 계속할 수 있어요.');}
  }catch{status('작은 창을 열 수 없어요. 여기에서 대화를 계속할 수 있어요.');}
 };
 function apply(){
  if(width.matches&&!popupView){
   if(tools.parentElement!==intro)intro.append(tools);
   if(small.parentElement!==tools)tools.append(small);
  }else{
   if(tools.parentElement!==brand)brand.append(tools);
   if(popupView){if(small.parentElement!==tools)tools.append(small);}else small.remove();
  }
 }
 width.addEventListener('change',apply);apply();
}
function mountGuardianResize({win,shell,trigger,desktop,frame,onFloatChange=()=>{}}){
 if(!shell||!trigger)return;
 const doc=shell.ownerDocument,native=trigger.onclick,childOrigin=win.location?.origin;
 const tell=open=>{if(frame?.contentWindow)frame.contentWindow.postMessage({type:'DP_EZI_GUARDIAN_FLOAT_STATE',open},childOrigin);};
 const create=(tag,label,aria)=>{const node=doc.createElement(tag);node.type='button';node.textContent=label;node.setAttribute('aria-label',aria);node.hidden=true;return node;};
 const close=create('button','×','큰 화면 닫기'),grip=create('button','↘','채팅창 크기 조절. 방향키로도 조절할 수 있습니다.'),move=create('button','✥','채팅창 이동');
 close.className='ezi-guardian-float-close';grip.className='ezi-guardian-float-grip';move.className='ezi-guardian-float-move';
  (doc.getElementById?.('guardian-top-tools')||shell).append(move,close);
 const recover=create('button','채팅창 내리기','가려진 채팅창 상단을 다시 보기');
 recover.style&&(recover.style.cssText='position:absolute;right:8px;z-index:120;min-height:27px;padding:3px 8px;color:#234c40;background:#f4fbf8;border:1px solid #c7dbd3;border-radius:7px;font:11px system-ui;cursor:pointer');
 recover.onclick=()=>place(left,12);
 shell.append(grip,recover);
 let active=false,drag=null,moving=null,width,height,left=null,top=null;
 const showEdges=typeof mountEziEdgeHandles==='function'?mountEziEdgeHandles({surface:shell,win,active:()=>active,read:()=>({left,top,width,height}),
  apply:r=>{left=r.left;top=r.top;fit(r.width,r.height);}}):()=>{};
 const clamp=(v,min,max)=>Math.min(max,Math.max(Math.min(min,max),v));
 function place(x,y){
  left=clamp(Math.round(x),6,Math.max(6,win.innerWidth-width-6));top=clamp(Math.round(y),-Math.min(180,Math.max(0,height-140)),Math.max(6,win.innerHeight-Math.min(height,120)));
  recover.hidden=!active||top>=-8;if(recover.style)recover.style.top=Math.max(6,-top+4)+'px';
  shell.style.setProperty('--ezi-float-left',left+'px');shell.style.setProperty('--ezi-float-top',top+'px');
  if(active)onFloatChange({width,height,left,top});
 }
 function fit(w,h){
  width=clamp(Math.round(w),360,win.innerWidth-24);height=clamp(Math.round(h),360,win.innerHeight-24);
  shell.style.setProperty('--ezi-float-w',width+'px');shell.style.setProperty('--ezi-float-h',height+'px');
  shell.classList.toggle('ezi-guardian-float-compact',width<600||height<510);
  place(left??(win.innerWidth-width)/2,top??(win.innerHeight-height)/2);
 }
 function end(restore=true){
  if(!active)return;active=false;drag=moving=null;
  try{if(shell.matches(':popover-open'))shell.hidePopover();}catch{}
  shell.removeAttribute('popover');shell.classList.remove('ezi-guardian-float','ezi-guardian-float-compact');
  close.hidden=grip.hidden=move.hidden=recover.hidden=true;showEdges(false);tell(false);onFloatChange(null);
  if(restore)trigger.focus({preventScroll:true});
 }
 function open(saved){
  if(!desktop.matches)return;
  if(active){
   if(typeof shell.showPopover==='function'&&!shell.matches(':popover-open')){try{shell.setAttribute('popover','manual');shell.showPopover();}catch{}}
   tell(true);return;
  }
  if(saved&&['width','height','left','top'].every(k=>Number.isFinite(saved[k]))){({width,height,left,top}=saved);}
  active=true;
  shell.classList.add('ezi-guardian-float');
  fit(width||eziGuardianPopupWidth,height||win.innerHeight-24);
  close.hidden=grip.hidden=move.hidden=false;showEdges(true);tell(true);
  if(typeof shell.showPopover==='function'){
   try{shell.setAttribute('popover','manual');shell.showPopover();}catch{shell.removeAttribute('popover');}
  }
  close.focus({preventScroll:true});
 }
 trigger.onclick=event=>{
  if(desktop.matches&&doc.fullscreenElement!==shell){event?.preventDefault();if(active)end();else open();return;}
  return native?.call(trigger,event);
 };
 close.onclick=()=>end();
 grip.onpointerdown=e=>{
  if(e.button!==0)return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,w:width,h:height};grip.setPointerCapture(e.pointerId);e.preventDefault();
 };
 grip.onpointermove=e=>{if(drag?.id===e.pointerId)fit(drag.w+(e.clientX-drag.x),drag.h+(e.clientY-drag.y));};
 const stop=e=>{if(drag?.id===e.pointerId)drag=null;};
 grip.onpointerup=grip.onpointercancel=grip.onlostpointercapture=stop;
 grip.onkeydown=e=>{
  const n={ArrowRight:[24,0],ArrowLeft:[-24,0],ArrowUp:[0,-24],ArrowDown:[0,24]}[e.key];
  if(n){e.preventDefault();fit(width+n[0],height+n[1]);}
 };
 move.onpointerdown=e=>{if(e.button!==0)return;moving={id:e.pointerId,x:e.screenX,y:e.screenY,l:left,t:top};move.setPointerCapture(e.pointerId);e.preventDefault();};
 move.onpointermove=e=>{if(moving?.id===e.pointerId)place(moving.l+e.screenX-moving.x,moving.t+e.screenY-moving.y);};
 move.onpointerup=move.onpointercancel=move.onlostpointercapture=e=>{if(moving?.id===e.pointerId)moving=null;};
 const intro=doc.querySelector?.('#hello .welcome-intro');
 if(intro){
  intro.addEventListener('pointerdown',e=>{if(!active||e.button!==0||!isEziHeaderBlank(e.target,intro))return;moving={id:e.pointerId,x:e.screenX,y:e.screenY,l:left,t:top};intro.setPointerCapture(e.pointerId);e.preventDefault();});
  intro.addEventListener('pointermove',move.onpointermove);
  for(const type of ['pointerup','pointercancel','lostpointercapture'])intro.addEventListener(type,move.onpointerup);
 }
 const body=doc.getElementById?.('chat-scroll');
 if(body){
  body.addEventListener('pointerdown',e=>{if(!active||e.button!==0||!isEziConversationBlank(e,body))return;moving={id:e.pointerId,x:e.screenX,y:e.screenY,l:left,t:top};body.setPointerCapture(e.pointerId);e.preventDefault();});
  body.addEventListener('pointermove',move.onpointermove);
  for(const type of ['pointerup','pointercancel','lostpointercapture'])body.addEventListener(type,move.onpointerup);
 }
 move.onkeydown=e=>{const n={ArrowRight:[24,0],ArrowLeft:[-24,0],ArrowUp:[0,-24],ArrowDown:[0,24]}[e.key];if(n){e.preventDefault();place(left+n[0],top+n[1]);}};
 win.addEventListener('resize',()=>{if(active)fit(width,height);});
 win.addEventListener('keydown',e=>{if(active&&e.key==='Escape'){e.preventDefault();end();}});
 desktop.addEventListener('change',()=>{if(!desktop.matches)end(false);});
 if(frame){
  frame.addEventListener('load',()=>{if(active)tell(true);});
  win.addEventListener('message',e=>{
   if(e.source!==frame.contentWindow||e.origin!==childOrigin)return;
   if(e.data?.type==='DP_EZI_GUARDIAN_FLOAT_OPEN'){open();return;}
   if(!active)return;
   if(e.data?.type==='DP_EZI_GUARDIAN_FLOAT_HEADER'){close.hidden=move.hidden=true;return;}
   if(e.data?.type==='DP_EZI_GUARDIAN_FLOAT_CLOSE'){end();return;}
   if(e.data?.type==='DP_EZI_GUARDIAN_FLOAT_MOVE'&&Number.isFinite(e.data.x)&&Number.isFinite(e.data.y))place(left+e.data.x,top+e.data.y);
  });
 }
 return {open};
}

function connectGuardianInlineFloat({win,tools,trigger,desktop}){
 const origin=win.location.origin,parent=win.parent;
 if(win===parent||!tools)return null;
 try{if(new URL(parent.location.href).origin!==origin||!['/unified-1225/care/welcome/','/25시동물병원/건강관리실','/25시동물병원/건강관리실/'].includes(decodeURI(parent.location.pathname)))return null;}catch{return null;}
 const send=(type,detail={})=>parent.postMessage({type,...detail},origin);
 const create=(label,aria,css)=>{const node=tools.ownerDocument.createElement('button');node.type='button';node.textContent=label;node.className=css;node.setAttribute('aria-label',aria);node.title=aria;node.hidden=true;tools.append(node);return node;};
 const move=create('✥','채팅창 이동','ezi-guardian-float-move'),close=create('×','큰 화면 닫기','ezi-guardian-float-close');
 let active=false,drag=null;
 const opened=()=>send('DP_EZI_GUARDIAN_FLOAT_OPEN');
 const end=()=>send('DP_EZI_GUARDIAN_FLOAT_CLOSE');
 close.onclick=end;
 const native=trigger.onclick;
 trigger.onclick=event=>{
  if(desktop.matches){event?.preventDefault();if(active)end();else opened();return;}
  return native?.call(trigger,event);
 };
 win.addEventListener('message',e=>{
  if(e.source!==parent||e.origin!==origin||e.data?.type!=='DP_EZI_GUARDIAN_FLOAT_STATE'||typeof e.data.open!=='boolean')return;
  active=e.data.open;drag=null;tools.ownerDocument.documentElement.classList.toggle('ezi-guardian-parent-overlay',active);move.hidden=close.hidden=!active;
  if(active)send('DP_EZI_GUARDIAN_FLOAT_HEADER');
 });
 const intro=tools.closest('.welcome-intro'),body=tools.ownerDocument.getElementById('chat-scroll');
 for(const zone of [move,intro,body].filter(Boolean)){
  zone.addEventListener('pointerdown',e=>{
   if(!active||e.button!==0||(zone===intro&&!isEziHeaderBlank(e.target,zone))||(zone===body&&!isEziConversationBlank(e,zone)))return;
   drag={id:e.pointerId,x:e.screenX,y:e.screenY};zone.setPointerCapture(e.pointerId);e.preventDefault();
  });
  zone.addEventListener('pointermove',e=>{
   if(drag?.id!==e.pointerId)return;
   send('DP_EZI_GUARDIAN_FLOAT_MOVE',{x:e.screenX-drag.x,y:e.screenY-drag.y});drag.x=e.screenX;drag.y=e.screenY;
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture'])zone.addEventListener(event,()=>{drag=null;});
 }
 win.addEventListener('keydown',e=>{if(active&&e.key==='Escape'&&!e.defaultPrevented)end();});
 return {open:opened};
}

let nowonCapacity=false;
const careBookingLabels={pending:'확인 대기',proposed:'시간 제안',confirmed:'예약 확정',cancelled:'예약 취소'};
const careBookingClock=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'long',day:'numeric',weekday:'short',hour:'numeric',minute:'2-digit'});
function careBookingWhen(value){
 const instant=new Date(value+':00+09:00');
 return Number.isFinite(instant.getTime())?careBookingClock.format(instant):'';
}
function careBookingToday(){
 return new Date(Date.now()+9*3600000).toISOString().slice(0,10);
}
let activeCareBookingChat;
function syncCareChatBookings(room,request){
 if(room?.bookingEnabled!==true||!['owner','guardian'].includes(room.role)){
  activeCareBookingChat?.dispose();activeCareBookingChat=null;return;
 }
 if(activeCareBookingChat?.request!==request||activeCareBookingChat.role!==room.role){
  activeCareBookingChat?.dispose();
  activeCareBookingChat=mountCareChatBookings(document,room.role,request);
 }
 activeCareBookingChat.refresh();
}
function mountCareChatBookings(doc,role,request){
 const guardian=role==='guardian',life=new AbortController();
 const node=(tag,text,parent)=>{
  const el=doc.createElement(tag);if(text)el.textContent=text;if(parent)parent.append(el);return el;
 };
 const button=(parent,text,click)=>{
  const b=node('button',text,parent);b.type='button';b.onclick=click;return b;
 };
 const style=node('style','',doc.head);
 style.textContent=`
 .dp-booking-summary{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:4px 8px 8px;padding:8px 12px;background:#eff7f3;border:1px solid #c3d9ce;border-radius:10px;color:#164737;font:600 14px/1.45 system-ui;overflow-wrap:anywhere}
 .dp-booking-summary[hidden],.dp-booking-dialog [hidden]{display:none!important}
 .dp-booking-summary button,.dp-booking-dialog button{min-height:44px;border:1px solid #9bb9ab;border-radius:8px;background:white;color:#24503e;padding:6px 12px;font:650 14px/1.4 system-ui;cursor:pointer}
 .dp-booking-summary button{flex:none}
 .dp-chat-previsit{display:block;width:max-content;max-width:100%;min-height:44px;margin:0 0 4px auto;padding:4px 12px;border:1px solid #a8c5fb;border-radius:8px;background:#f1f6ff;color:#1d4ed8;font:750 14px/1.3 system-ui;cursor:pointer}
 .dp-chat-previsit:focus-visible{outline:2px solid #1d4ed8;outline-offset:2px}
 html.chat-keyboard-open .dp-chat-previsit{display:none}
 .dp-booking-dialog{box-sizing:border-box;width:min(32rem,calc(100% - 16px));max-height:calc(100% - 16px);overflow:auto;margin:auto;padding:16px;color:#183d32;border:1px solid #a4c1b3;border-radius:14px;background:#fff;font:16px/1.5 system-ui}
 .dp-booking-dialog::backdrop{background:#142b2480}
 .dp-booking-dialog header,.dp-booking-dialog .booking-actions{display:flex;justify-content:space-between;align-items:center;gap:8px}
 .dp-booking-dialog h2,.dp-booking-dialog p{margin:0}
 .dp-booking-dialog h2{font-size:20px}
 .dp-booking-dialog .booking-actions{justify-content:flex-start;flex-wrap:wrap;margin-top:8px}
 .dp-booking-dialog .booking-action-primary{color:white;background:#1b6249;border-color:#1b6249}
 .dp-booking-dialog button:disabled{opacity:.65;cursor:wait}
 .dp-booking-dialog article{padding:12px 0;border-top:1px solid #d4e3db;overflow-wrap:anywhere}
 .dp-booking-dialog article p{margin-top:3px;white-space:pre-wrap}
 .dp-booking-dialog .booking-status{font-size:14px;color:#315549}
 .dp-booking-dialog .booking-focus-form{display:grid;gap:8px;padding:12px 0}
 .dp-booking-dialog label{display:grid;gap:4px;font-weight:650}
 .dp-booking-dialog :is(input,textarea,select){display:block;min-height:44px;width:100%;min-width:0;box-sizing:border-box;padding:7px;border:1px solid #9cb8ab;border-radius:7px;background:white;color:#163b2e;font:16px/1.4 system-ui}
 .dp-booking-dialog [role="status"]:not(:empty){padding:8px 0;font-size:14px}
 `;
 const summary=node('section');summary.className='dp-booking-summary';summary.hidden=true;summary.setAttribute('aria-label','진료예약 상태');
 if(!guardian)doc.getElementById('messages').after(summary);
 const headline=node('span','',summary);
 const manage=button(summary,guardian?'예약 보기':'예약 관리',()=>open());
 const dialog=node('dialog','',doc.getElementById('chat'));dialog.className='dp-booking-dialog';dialog.setAttribute('aria-label','진료예약');
 const composerForm=guardian?doc.getElementById('form'):null;
 let previsitShortcut;
 if(composerForm){
  previsitShortcut=button(null,'예약 전 문진',openPrevisit);
  previsitShortcut.className='dp-chat-previsit';
  previsitShortcut.setAttribute('aria-haspopup','dialog');
  composerForm.before(previsitShortcut);
 }
 manage.setAttribute('aria-haspopup','dialog');
 const header=node('header','',dialog),title=node('h2','진료예약',header);
 button(header,'닫기',()=>dialog.close());
 const status=node('p','',dialog);status.setAttribute('role','status');
 const retry=button(dialog,'다시 불러오기',()=>void(quickPrevisit?loadQuickPrevisit():load(true)));retry.hidden=true;
 const create=button(dialog,'진료예약 신청',()=>edit('request',null));create.hidden=true;
 const form=node('form','',dialog);form.className='booking-focus-form';form.hidden=true;
 const formTitle=node('strong','',form);
 function field(label,type){
  const wrap=node('label',label,form),control=node(type==='textarea'?'textarea':'input','',wrap);
  if(type!=='textarea')control.type=type;return {wrap,control};
 }
 const day=field('날짜','date'),clock=field('시간','time'),reason=field('방문 이유','textarea');
 reason.control.rows=2;reason.control.maxLength=300;clock.control.step='60';
 const formActions=node('div','',form);formActions.className='booking-actions';
 const submit=node('button','',formActions);submit.type='submit';submit.className='booking-action-primary';
 const abandon=button(formActions,'돌아가기',()=>endEdit());
 const list=node('div','',dialog);
 const chooser=node('div','',dialog);chooser.hidden=true;
 const previsit=node('form','',dialog);previsit.className='booking-focus-form';previsit.hidden=true;
 const previsitTitle=node('h2','예약 전 문진',previsit);
 const bookedWhen=node('p','',previsit);bookedWhen.className='booking-status';bookedWhen.hidden=true;
 const previsitHelp=node('p','보내면 이 건강관리실의 같은 대화에 남고 담당 병원에서 확인합니다.',previsit);
 const wishLabel=node('label','희망 방문일 (선택)',previsit),wishDay=node('input','',wishLabel);wishDay.type='date';wishLabel.hidden=true;
 const petField=node('label','등록된 반려동물',previsit),petSelect=node('select','',petField);
 petSelect.required=true;petSelect.disabled=true;
 const petStatus=node('p','',previsit);petStatus.className='booking-status';petStatus.setAttribute('role','status');
 const petActions=node('div','',previsit);petActions.className='booking-actions';petActions.hidden=true;
 button(petActions,'아이 정보 등록',()=>{dialog.close();doc.getElementById('guardian-pet-card-open')?.click();}).hidden=true;
 button(petActions,'다시 조회',()=>void loadPrevisitPets(petSelect.value)).hidden=true;
 const petAdd=petActions.children[0],petRetry=petActions.children[1];

 function checklistField(label,max,required=false){
  const wrap=node('label',label,previsit),input=node('input','',wrap);
  input.type='text';input.maxLength=max;input.required=required;
  return input;
 }
 const concern=checklistField('방문 이유',200,true),onset=checklistField('증상이 시작된 때 (선택)',100),medication=checklistField('복용 중인 약 (선택)',100);
 const consultationLabel=node('label','예약 상담 내용 (선택)',previsit),consultation=node('textarea','',consultationLabel);
 consultation.rows=3;consultation.maxLength=125;
 const previsitActions=node('div','',previsit);previsitActions.className='booking-actions';
 const sendPrevisit=node('button','문진 보내기',previsitActions);sendPrevisit.type='submit';sendPrevisit.className='booking-action-primary';
 const backPrevisit=button(previsitActions,'돌아가기',()=>{
  if(!quickPrevisit){leavePrevisit();return;}
  if(quickOptions.length>1){leavePrevisit();chooseQuick(quickOptions);return;}
  dialog.close();
 });
 let previsitRow=null,previsitBusy=false,quickPrevisit=false,quickSequence=0,quickOptions=[],consultationMode=false,consultationDraft=null,petSequence=0,petOptions=new Map(),petsReady=false;
 const chosenPet=()=>petOptions.get(petSelect.value)||null;
 function syncPrevisitControls(){sendPrevisit.disabled=previsitBusy||!petsReady||!chosenPet();backPrevisit.disabled=previsitBusy;}
 petSelect.addEventListener('change',syncPrevisitControls);
 async function loadPrevisitPets(prior=''){
  const run=++petSequence,active=()=>!disposed&&!previsit.hidden&&dialog.open&&run===petSequence;
  petOptions.clear();petsReady=false;petSelect.replaceChildren();petSelect.disabled=true;petActions.hidden=true;
  petAdd.hidden=petRetry.hidden=true;petStatus.textContent='등록된 아이 정보를 확인하고 있습니다.';syncPrevisitControls();
  try{
   const result=await request('/api/pet-cards',{signal:life.signal});
   if(!result.ok)throw Error('PETS_READ');
   const data=await result.json();if(!active())return;
   if(!Array.isArray(data.pets))throw Error('PETS_DATA');
   for(const card of data.pets){
    const name=typeof card?.name==='string'?[...noteLine(card.name)].slice(0,40).join(''):'';
    if(!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(card?.id||'')||!name)throw Error('PETS_DATA');
    petOptions.set(card.id,{id:card.id,name});
   }
   if(!petOptions.size){
    petStatus.textContent='이 대화에 등록된 아이가 없어요. 아이 정보를 먼저 등록해 주세요.';
    petActions.hidden=false;petAdd.hidden=false;return;
   }
   const placeholder=node('option','아이를 선택해 주세요',petSelect);placeholder.value='';
   for(const pet of petOptions.values())node('option',pet.name,petSelect).value=pet.id;
   petSelect.value=petOptions.has(prior)?prior:petOptions.size===1?petOptions.keys().next().value:'';
   petSelect.disabled=false;petsReady=true;petStatus.textContent='';syncPrevisitControls();
  }catch{
   if(active()){petStatus.textContent='등록된 아이 정보를 확인하지 못했습니다.';petActions.hidden=false;petRetry.hidden=false;}
  }
 }
 function validWishDate(value){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||value<careBookingToday())return false;
  const day=new Date(value+'T00:00:00Z');return Number.isFinite(+day)&&day.toISOString().slice(0,10)===value;
 }
 function leavePrevisit(){
  petSequence++;petOptions.clear();petsReady=false;
  previsitRow=null;consultationMode=false;previsit.hidden=true;previsit.reset();list.hidden=quickPrevisit;status.textContent='';
  create.hidden=quickPrevisit||!guardian||!loaded;
 }
 function showPrevisit(row){
  if(!guardian||!row||row.status!=='confirmed'||!(Date.parse(row.confirmedAt+':00+09:00')>Date.now()))return false;
  previsitRow=row;consultationMode=false;previsit.reset();previsit.hidden=false;chooser.hidden=true;form.hidden=true;list.hidden=true;create.hidden=true;status.textContent='';
  previsitTitle.textContent='예약 전 문진';previsitHelp.textContent='보내면 이 건강관리실의 같은 대화에 남고 담당 병원에서 확인합니다.';
  bookedWhen.textContent='확정 진료 일시 · '+careBookingWhen(row.confirmedAt);bookedWhen.hidden=false;wishLabel.hidden=true;
  concern.required=true;sendPrevisit.textContent='문진 보내기';void loadPrevisitPets();
  concern.focus({preventScroll:true});return true;
 }
 function showConsultation(direct=false){
  previsitRow=null;consultationMode=true;previsit.reset();previsit.hidden=false;chooser.hidden=true;form.hidden=true;list.hidden=true;create.hidden=true;
  previsitTitle.textContent='예약 문의·상담';
  previsitHelp.textContent=direct?'병원에 상담을 남겨 주세요. 예약이 신청되거나 확정되는 것은 아닙니다.':'확정된 예약은 없지만 병원에 상담을 남길 수 있어요. 예약이 신청되거나 확정되는 것은 아닙니다.';
  bookedWhen.hidden=true;wishLabel.hidden=false;wishDay.min=careBookingToday();
  concern.required=false;sendPrevisit.textContent='상담 보내기';
  if(consultationDraft?.fields)for(const [field,value] of [[concern,consultationDraft.fields.concern],[onset,consultationDraft.fields.onset],[medication,consultationDraft.fields.medication],[consultation,consultationDraft.fields.note],[wishDay,consultationDraft.fields.wishDate]])field.value=value;
  status.textContent=consultationDraft?'이전 전송 결과를 확인하지 못했습니다. 같은 내용으로 다시 보내면 중복 접수되지 않습니다.':'';
  void loadPrevisitPets(consultationDraft?.fields.petId);concern.focus({preventScroll:true});
 }
 function sharePrevisit(row){
  const frame=new URL(doc.location.href),clinic=frame.searchParams.get('clinic');
  if(!/^[0-9]{18}$/.test(clinic||'')){status.textContent='공유할 병원 주소를 확인하지 못했습니다.';return;}
  // Build from scratch. No room identifier, access token, patient detail, or URL fragment is shared.
  const branded=clinic==='310000001019980001';
  const link=branded?new URL('/25시동물병원/건강관리실/','https://drpet.kr'):
   new URL('/unified-1225/care/welcome/','https://drpet.kr');
  link.search=new URLSearchParams({clinic,action:'previsit',appointment:row.id,revision:String(row.version)});
  void (async()=>{
   try{await doc.defaultView.navigator.clipboard.writeText(link.href);if(!disposed)status.textContent='예약 전 문진 링크를 복사했습니다.';}
   catch{if(!disposed)status.textContent='링크를 복사하지 못했습니다. 예약 환자에게 자동 발송하지 않았습니다.';}
  })();
 }
 function noteLine(value){return String(value).replace(/[\u0000-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069]+/g,' ').trim();}
 async function submitConsultation(note,pet){
  const wishDate=wishDay.value;
  if(wishDate&&!validWishDate(wishDate)){status.textContent='희망 방문일은 오늘 또는 이후 날짜를 선택해 주세요.';wishDay.focus({preventScroll:true});return;}
  const fields={concern:noteLine(concern.value),onset:noteLine(onset.value),medication:noteLine(medication.value),note,wishDate,petId:pet.id,petName:consultationDraft?.fields.petId===pet.id?consultationDraft.fields.petName:pet.name};
  if(!fields.concern&&!fields.note){status.textContent='방문 이유 또는 예약 상담 내용을 적어 주세요.';consultation.focus({preventScroll:true});return;}
  if([...fields.concern].length>200||[...fields.onset].length>100||[...fields.medication].length>100||[...fields.note].length>125)throw Error('CONSULTATION_LENGTH');
  const text=['[예약 문의·상담]',...Object.entries({'대상 반려동물':fields.petName,'희망 방문일':fields.wishDate,'방문 이유':fields.concern,'증상 시작':fields.onset,'복용 중인 약':fields.medication,'예약 상담 내용':fields.note}).filter(([,v])=>v).map(([k,v])=>k+': '+v)].join('\n');
  if(text.length>300){status.textContent='문의 주제를 포함해 300자까지 보낼 수 있습니다. 글을 조금 줄여 주세요.';return;}
  if(doc.getElementById('guardian-pet-card-open')?.dataset?.firstReady==='0'){status.textContent='문의 전에 아이 정보를 먼저 등록해 주세요.';return;}
  if(consultationDraft&&consultationDraft.text!==text){
   for(const [control,key] of [[concern,'concern'],[onset,'onset'],[medication,'medication'],[consultation,'note'],[wishDay,'wishDate'],[petSelect,'petId']])control.value=consultationDraft.fields[key];
   status.textContent='이전 전송 결과가 아직 확인되지 않았어요. 같은 내용으로 다시 보내 주세요.';return;
  }
  consultationDraft??={id:crypto.randomUUID(),text,fields};
  const {id}=consultationDraft;
  const res=await request('/api/consultation',{method:'POST',headers:{'Content-Type':'application/json'},signal:life.signal,body:JSON.stringify({id,petId:fields.petId,wishDate:fields.wishDate,concern:fields.concern,onset:fields.onset,medication:fields.medication,note:fields.note})});
  const answer=await res.json();if(disposed)return;
  if(res.ok&&answer?.message?.id===id&&answer.message.role==='guardian'&&answer.message.text===text){
   consultationDraft=null;leavePrevisit();status.textContent='같은 건강관리실 대화에 상담을 보냈습니다. 예약이 확정된 것은 아닙니다.';return;
  }
  if(answer?.error==='CONSULTATION_DATE_PAST'){consultationDraft=null;status.textContent='희망 방문일은 오늘 또는 이후 날짜를 선택해 주세요.';return;}
  if(answer?.error==='CONSULTATION_PET_REQUIRED'){consultationDraft=null;status.textContent='이 대화에 등록된 아이를 다시 선택해 주세요.';void loadPrevisitPets();return;}
  if(answer?.error==='PET_PROFILE_REQUIRED'){consultationDraft=null;status.textContent='문의 전에 아이 정보를 먼저 등록해 주세요.';return;}
  // A definite client-side rejection did not save this content. Transport and 5xx failures retain the exact UUID and text.
  if([400,401,403,404,410,429].includes(res.status))consultationDraft=null;
  status.textContent='상담 전송을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.';
 }
 previsit.addEventListener('submit',async event=>{
  event.preventDefault();
  if((!previsitRow&&!consultationMode)||previsitBusy||disposed)return;
  const pet=chosenPet();
  if(!petsReady||!pet){status.textContent='문진이나 상담을 보낼 아이를 선택해 주세요.';return;}
  previsitBusy=true;syncPrevisitControls();status.textContent=consultationMode?'상담을 보내는 중입니다.':'문진을 보내는 중입니다.';
  try{
   const note=noteLine(consultation.value);
   if(consultationMode){await submitConsultation(note,pet);return;}
   const {id,version}=previsitRow;
   const res=await request('/api/bookings',{method:'POST',headers:{'Content-Type':'application/json'},signal:life.signal,
    body:JSON.stringify({action:'previsit',id,version,petId:pet.id,concern:concern.value,onset:onset.value,medication:medication.value,...(note?{consultation:note}:{})})});
   const response=await res.json();if(disposed)return;
   if(res.ok&&typeof response.id==='string'){
    leavePrevisit();status.textContent=response.alreadySent?'이미 이 예약의 문진을 보냈습니다.':'같은 건강관리실 대화에 문진을 보냈습니다.';return;
   }
   if(response?.error==='PREVISIT_ALREADY_SENT'){leavePrevisit();status.textContent='이미 이 예약의 문진을 보냈습니다.';}
   else if(response?.error==='BOOKING_CHANGED'||response?.error==='BOOKING_NOT_FOUND'){leavePrevisit();status.textContent='이 예약의 상태가 바뀌었습니다. 최신 예약을 확인해 주세요.';void load(true);}
   else if(response?.error==='PREVISIT_PET_REQUIRED'){status.textContent='이 대화에 등록된 아이를 다시 선택해 주세요.';void loadPrevisitPets();}
   else if(response?.error==='PREVISIT_PET_UNAVAILABLE'){status.textContent='등록된 아이 정보를 확인하지 못했습니다. 다시 시도해 주세요.';}
   else if(response?.error==='PREVISIT_TOO_LONG'){status.textContent='아이 정보를 포함해 문진을 보낼 수 있도록 글을 조금 줄여 주세요.';}
   else status.textContent='문진을 확인하지 못했습니다. 입력한 내용을 다시 확인해 주세요.';
  }catch{if(!disposed)status.textContent='전송 결과를 확인하지 못했습니다. 같은 내용으로 다시 시도해 주세요.';}
  finally{previsitBusy=false;if(!disposed)syncPrevisitControls();}
 });

 let rows=[],selection=null,sending=false,loading=false,lastRead=0,sequence=0,loaded=false,disposed=false,openFormIfEmpty=false,requestDraft=null;
 let uncertainChange=null;
 const query=new URLSearchParams(doc.location.search),action=query.getAll('action').length===1?query.get('action'):'';
 const bookingLink=guardian&&action==='booking';
 const quickPrevisitLink=guardian&&action==='previsit-start';
 const consultationLink=guardian&&action==='consultation';
 const previsitLink=guardian&&action==='previsit'&&query.getAll('appointment').length===1&&query.getAll('revision').length===1?
  {id:query.get('appointment'),version:query.get('revision')}:null;
 let previsitTarget=previsitLink;
 let deepLinkOpened=false;
 function setDialogTitle(value){title.textContent=value;dialog.setAttribute('aria-label',value);}
 function showDialog(){
  if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
 }
 function chooseQuick(choices){
  chooser.replaceChildren();
  if(!choices.length){showConsultation();return;}
  if(choices.length===1&&showPrevisit(choices[0]))return;
  chooser.hidden=false;node('p','문진을 보낼 예약을 선택해 주세요.',chooser);
  const actions=node('div','',chooser);actions.className='booking-actions';
  for(const row of choices)button(actions,careBookingWhen(row.confirmedAt),()=>{if(!showPrevisit(row)){chooser.hidden=true;void loadQuickPrevisit();}});
  button(chooser,'예약 선택 없이 상담하기',()=>showConsultation());
  actions.querySelector?.('button')?.focus({preventScroll:true});
 }
 async function loadQuickPrevisit(){
  if(!quickPrevisit||!dialog.open||disposed||previsitBusy)return;
  const run=++quickSequence,active=()=>!disposed&&quickPrevisit&&dialog.open&&run===quickSequence;
  chooser.hidden=true;retry.hidden=true;status.textContent='확정된 예약을 확인하고 있습니다.';
  try{
   let next='',page=0;
   const found=new Map(),seen=new Set();
   do{
    if(++page>20||seen.has(next))throw Error('BOOKINGS_CURSOR');
    seen.add(next);
    const path='/api/bookings'+(next?'?'+new URLSearchParams({cursor:next}):'');
    const response=await request(path,{signal:life.signal});
    if(!response.ok)throw Error('BOOKINGS_READ');
    const data=await response.json();if(!active())return;
    if(!Array.isArray(data.bookings)||(data.nextCursor!=null&&(typeof data.nextCursor!=='string'||!data.nextCursor)))throw Error('BOOKINGS_DATA');
    for(const row of data.bookings)if(row.status==='confirmed'&&Date.parse(row.confirmedAt+':00+09:00')>Date.now())found.set(row.id,row);
    next=data.nextCursor||'';
   }while(next);
   quickOptions=[...found.values()].filter(row=>Date.parse(row.confirmedAt+':00+09:00')>Date.now()).sort((a,b)=>a.confirmedAt.localeCompare(b.confirmedAt));
   if(active()){status.textContent='';chooseQuick(quickOptions);}
  }catch{if(active()){status.textContent='확정된 예약을 확인하지 못했습니다. 다시 시도해 주세요.';retry.hidden=false;}}
 }
 function openPrevisit(){
  if(!guardian||disposed||dialog.open||previsitBusy)return;
  setDialogTitle('예약 전 문진');quickPrevisit=true;quickOptions=[];openFormIfEmpty=false;previsitTarget=null;
  selection=null;form.hidden=true;list.hidden=true;create.hidden=true;showDialog();
  void loadQuickPrevisit();
 }
 function openConsultation(){
  if(!guardian||disposed||dialog.open||previsitBusy)return;
  setDialogTitle('예약 문의·상담');quickPrevisit=true;quickOptions=[];openFormIfEmpty=false;previsitTarget=null;
  selection=null;showDialog();showConsultation(true);
 }
 function open(){
  if(disposed||dialog.open||previsitBusy)return;
  setDialogTitle(previsitTarget?'예약 전 문진':'진료예약');
  showDialog();
  openFormIfEmpty=guardian&&!loaded&&!previsitTarget;
  if(guardian&&loaded&&!rows.length&&!selection&&!previsitTarget)edit('request',null);
  void load(true);
 }
 dialog.addEventListener('close',()=>{
  quickSequence++;quickPrevisit=false;quickOptions=[];chooser.hidden=true;retry.hidden=true;
  if((previsitRow||consultationMode)&&!previsitBusy)leavePrevisit();
  if(!previsitBusy){list.hidden=false;status.textContent='';}
 },{signal:life.signal});
 doc.addEventListener('doctorpet:open-bookings',open,{signal:life.signal});
 if(guardian)doc.addEventListener('doctorpet:open-previsit',openPrevisit,{signal:life.signal});
 doc.addEventListener('visibilitychange',()=>{if(!doc.hidden)void load(true);},{signal:life.signal});
 function endEdit(){
  selection=null;form.hidden=true;list.hidden=false;create.hidden=!guardian||!loaded;
  if(guardian&&loaded)create.focus({preventScroll:true});
 }
 function edit(action,row){
  if(sending)return;
  const slot=action==='propose'?(row.slotAt||row.requestedAt):'';
  selection={action,id:row?.id,version:row?.version};
  list.hidden=true;create.hidden=true;form.hidden=false;status.textContent='';retry.hidden=true;
  formTitle.textContent=action==='request'?'희망 진료 일시':action==='propose'?'보호자에게 제안할 진료 일시':'이 예약을 취소할까요?';
  if(action==='cancel')formTitle.textContent+=' '+careBookingWhen(row.slotAt||row.requestedAt);
  for(const f of [day,clock]){f.wrap.hidden=action==='cancel';f.control.required=action!=='cancel';}
  day.control.min=careBookingToday();day.control.value=slot.slice(0,10);clock.control.value=slot.slice(11,16);
  reason.wrap.hidden=action!=='request';reason.control.required=action==='request';reason.control.value='';
  if(action==='request'&&requestDraft){
   day.control.value=requestDraft.requestedAt.slice(0,10);clock.control.value=requestDraft.requestedAt.slice(11);reason.control.value=requestDraft.reason;
  }
  submit.textContent=action==='request'?'예약 신청 보내기':action==='propose'?'시간 제안 보내기':'예약 취소하기';
  (action==='cancel'?abandon:day.control).focus({preventScroll:true});
 }
 function render(){
  const latest=rows[0];
  summary.hidden=!latest;
  if(latest)headline.textContent=careBookingLabels[latest.status]+' · '+careBookingWhen(latest.slotAt||latest.requestedAt);
  list.replaceChildren();
  if(!rows.length)node('p',loaded?'이 대화에 신청한 예약이 없습니다.':'예약을 불러오는 중입니다.',list);
  for(const row of rows){
   const card=node('article','',list);node('strong',careBookingLabels[row.status],card);
   if(row.status==='proposed'&&row.confirmedAt)node('p','기존 확정 일시 · '+careBookingWhen(row.confirmedAt),card);
   const slot=row.slotAt||row.requestedAt;
   const prefix=row.status==='pending'?'희망 일시':row.status==='proposed'?'제안 일시':row.status==='confirmed'?'확정 일시':'신청 일시';
   node('p',prefix+' · '+careBookingWhen(row.status==='cancelled'?row.requestedAt:slot),card);
   node('p',row.reason,card).className='booking-status';
   if(row.status==='cancelled'||row.status==='confirmed'&&Date.parse(slot+':00+09:00')<=Date.now())continue;
   const actions=node('div','',card);actions.className='booking-actions';
   const upcoming=Date.parse(slot+':00+09:00')>Date.now();
   if(guardian&&row.status==='proposed'&&upcoming)button(actions,'제안 시간 수락',()=>void change({action:'accept',id:row.id,version:row.version})).className='booking-action-primary';
   if(!guardian&&row.status==='confirmed'&&upcoming)button(actions,'사전 문진 링크 복사',()=>sharePrevisit(row));
   if(!guardian){
    if(row.status==='pending'&&upcoming)button(actions,'희망 시간 확정',()=>void change({action:'confirm',id:row.id,version:row.version})).className='booking-action-primary';
    button(actions,row.status==='confirmed'?'시간 변경 제안':'다른 시간 제안',()=>edit('propose',row));
   }
   button(actions,'예약 취소',()=>edit('cancel',row));
  }
  if(!selection&&!previsitRow)create.hidden=quickPrevisit||!guardian||!loaded;
 }
 async function load(force=false){
  const waiting=rows.some(row=>row.status==='pending'||row.status==='proposed');
  const refreshEvery=dialog.open||waiting?3500:30000;
  if(quickPrevisit||disposed||sending||loading||(!force&&Date.now()-lastRead<refreshEvery))return;
  loading=true;lastRead=Date.now();
  const current=++sequence;
  try{
   const response=await request('/api/bookings',{signal:life.signal});
   if(!response.ok)throw Error();
   const data=await response.json();
   if(!Array.isArray(data.bookings))throw Error();
   if(quickPrevisit||disposed||current!==sequence)return;
   const changed=!loaded||JSON.stringify(rows)!==JSON.stringify(data.bookings);
   loaded=true;retry.hidden=true;rows=data.bookings;
   if(requestDraft&&rows.some(r=>r.id===requestDraft.requestId)){
    requestDraft=null;if(selection?.action==='request')endEdit();
    status.textContent='예약 신청을 확인했습니다.';
   }
   if(uncertainChange){
    const row=rows.find(r=>r.id===uncertainChange.id),wanted={accept:'confirmed',confirm:'confirmed',propose:'proposed',cancel:'cancelled'}[uncertainChange.action];
    if(row&&row.version>uncertainChange.version&&row.status===wanted&&(!uncertainChange.slotAt||row.slotAt===uncertainChange.slotAt)){
     uncertainChange=null;endEdit();status.textContent=careBookingLabels[row.status]+' 상태를 확인했습니다.';
    }
   }
   if(changed)render();
   if(previsitTarget&&dialog.open){
    const target=rows.find(row=>row.id===previsitTarget.id&&String(row.version)===previsitTarget.version);
    previsitTarget=null;
    if(!showPrevisit(target))status.textContent='이 대화에서 현재 사용할 수 있는 예약 전 문진 링크가 아닙니다.';
   }
   if(openFormIfEmpty&&dialog.open&&!rows.length&&!selection)edit('request',null);
   openFormIfEmpty=false;
  }catch{
   if(!quickPrevisit&&!disposed&&current===sequence&&dialog.open){status.textContent='예약을 불러오지 못했습니다. 다시 시도해 주세요.';retry.hidden=false;}
  }finally{if(current===sequence)loading=false;}
 }
 const errors={
  SLOT_TAKEN:'병원에서 이미 확정한 시간입니다. 다른 시간을 선택해 주세요.',
  BOOKING_CHANGED:'다른 화면에서 예약이 변경됐습니다. 최신 상태를 확인해 주세요.',
  BOOKING_TIME_PAST:'이미 지난 시간입니다. 앞으로 방문할 일시를 선택해 주세요.',
  BOOKING_NOT_FOUND:'예약을 찾을 수 없습니다. 최신 목록을 확인해 주세요.',
  INVALID_BOOKING:'날짜·시간과 방문 이유를 확인해 주세요.',
  CARE_DENIED:'이 예약을 변경할 권한이 없습니다.'
 };
 async function change(body){
  if(sending||disposed)return;
  sending=true;sequence++;loading=false;uncertainChange=null;retry.hidden=true;status.textContent='저장 중입니다.';
  submit.disabled=abandon.disabled=true;
  try{
   const response=await request('/api/bookings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:life.signal});
   const data=await response.json();if(disposed)return;
   if(!response.ok||!data.booking){
    if(data.error==='BOOKING_CHANGED')endEdit();
    throw Error(errors[data.error]||'예약 변경을 확인하지 못했습니다. 다시 시도해 주세요.');
   }
   if(body.action==='request')requestDraft=null;
   rows=[data.booking,...rows.filter(b=>b.id!==data.booking.id)];loaded=true;endEdit();render();
   status.textContent=body.action==='request'?'신청을 보냈습니다. 병원 확인을 기다려 주세요.':careBookingLabels[data.booking.status]+' 상태로 저장했습니다.';
  }catch(e){
   if(!disposed){
    const known=Object.values(errors).includes(e.message);
    if(!known&&body.action!=='request')uncertainChange=body;
    status.textContent=known?e.message:'저장 결과를 확인하지 못했습니다. 같은 내용으로 다시 시도해 주세요.';
   }
  }finally{
   if(!disposed){sending=false;submit.disabled=abandon.disabled=false;void load(true);}
  }
 }
 form.addEventListener('submit',e=>{
  e.preventDefault();if(sending||!selection)return;
  const {action,id,version}=selection,slot=day.control.value+'T'+clock.control.value;
  if(action!=='cancel'&&!(new Date(slot+':00+09:00').getTime()>Date.now())){status.textContent='현재 시각 이후의 날짜와 시간을 선택해 주세요.';return;}
  if(action==='request'){
   const note=reason.control.value.trim();
   if(!note){status.textContent='방문 이유를 입력해 주세요.';reason.control.focus();return;}
   if(requestDraft?.requestedAt!==slot||requestDraft.reason!==note){
    requestDraft={action:'request',requestId:crypto.randomUUID(),requestedAt:slot,reason:note};
   }
   void change(requestDraft);
  }else void change({action,id,version,...(action==='propose'?{slotAt:slot}:{})});
 });
 render();
 return {role,request,refresh(){
  if(!deepLinkOpened&&(bookingLink||previsitLink||quickPrevisitLink||consultationLink)){
   deepLinkOpened=true;
   if(quickPrevisitLink)openPrevisit();else if(consultationLink)openConsultation();else open();
  }else void load();
 },dispose(){
  disposed=true;life.abort();previsitShortcut?.remove();dialog.remove();summary.remove();style.remove();
 }};
}

let directCopyNode,directCopyStatus,directCopyMenu,directCopyRequest,directCopyBusy=false,directCopyTimer;
const directCopyChoices=[['all','전체'],['guardian','보호자 글만'],['owner','원장 답변만']];
function formatDirectConversationText(lines,filter='all'){
 if(!Array.isArray(lines)||!directCopyChoices.some(([key])=>key===filter))throw Error('COPY_TEXT');
 return lines.filter(x=>x&&['owner','guardian'].includes(x.role)&&(filter==='all'||x.role===filter)&&typeof x.text==='string'&&x.text.trim()).map(({role,text})=>'['+(role==='owner'?'원장':'보호자')+'] '+text).join('\n\n');
}
function mountDirectConversationCopy(role,request){
 directCopyRequest=request;
 const tools=document.getElementById(role+'-top-tools');if(!tools)return;
 if(!directCopyNode){
  const wrapper=document.createElement('span');wrapper.className='dp-chat-copy-wrap';
  const button=document.createElement('button');button.type='button';button.className='dp-chat-text-copy';button.textContent='대화 복사 ▾';
  button.setAttribute('aria-expanded','false');button.setAttribute('aria-controls','dp-chat-copy-choices');
  const menu=document.createElement('span');menu.id='dp-chat-copy-choices';menu.className='dp-chat-copy-choices';menu.setAttribute('aria-label','복사 범위');menu.setAttribute('role','group');menu.hidden=true;
  const status=document.createElement('span');status.className='dp-chat-copy-status';status.setAttribute('role','status');
  const closeMenu=()=>{menu.hidden=true;button.setAttribute('aria-expanded','false');};
  wrapper.closeCopyMenu=closeMenu;
  directCopyNode=wrapper;directCopyStatus=status;directCopyMenu=button;
  button.onclick=()=>{
   if(button.disabled)return;
   if(!menu.hidden){closeMenu();return;}
   menu.hidden=false;button.setAttribute('aria-expanded','true');menu.firstElementChild?.focus({preventScroll:true});
  };
  wrapper.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){e.preventDefault();e.stopPropagation();closeMenu();button.focus({preventScroll:true});}});
  async function copy(filter){
   if(!directCopyRequest||directCopyBusy)return;
   closeMenu();button.focus({preventScroll:true});
   directCopyBusy=true;clearTimeout(directCopyTimer);button.disabled=true;status.textContent='복사할 대화를 불러오는 중입니다.';
   const required=directCopyRequest;
   const text=required('/api/chat-text').then(async r=>{
    if(!r.ok||required!==directCopyRequest)throw Error('COPY_FETCH');
    const d=await r.json();const value=formatDirectConversationText(d.lines,filter);
    if(!value)throw Error('COPY_EMPTY');return value;
   });
   try{
    if(typeof ClipboardItem==='function'&&navigator.clipboard?.write){
     const item=text.then(t=>new Blob([t],{type:'text/plain'}));void item.catch(()=>{});
     await navigator.clipboard.write([new ClipboardItem({'text/plain':item})]);
    }else await navigator.clipboard.writeText(await text);
    status.textContent='대화 글을 복사했습니다.';
   }catch{
    try{
     const value=await text;if(required!==directCopyRequest)throw Error('COPY_FETCH');
     try{await navigator.clipboard.writeText(value);status.textContent='대화 글을 복사했습니다.';}
     catch{showDirectCopyManual(value);status.textContent='선택한 글을 Ctrl+C로 복사할 수 있습니다.';}
    }catch(e){status.textContent=e.message==='COPY_EMPTY'?'선택한 범위에 복사할 글이 없습니다.':'대화 글을 불러오지 못했습니다.';}
   }finally{directCopyBusy=false;button.disabled=!directCopyRequest;directCopyTimer=setTimeout(()=>{status.textContent='';},5000);}
  }
  for(const [filter,label] of directCopyChoices){
   const option=document.createElement('button');option.type='button';option.textContent=label;option.onclick=()=>copy(filter);menu.append(option);
  }
  wrapper.append(button,menu);document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!wrapper.contains(e.target))closeMenu();});
 }
 if(directCopyNode.parentElement!==tools)tools.prepend(directCopyNode);
 if(directCopyStatus.parentElement!==tools)tools.append(directCopyStatus);
 directCopyMenu.disabled=directCopyBusy;
}
function showDirectCopyManual(text){
 const dialog=document.createElement('dialog');dialog.className='dp-chat-copy-dialog';
 const label=document.createElement('label');label.textContent='아래 글을 선택해 복사하세요.';
 const field=document.createElement('textarea');field.value=text;field.readOnly=true;field.rows=11;label.append(field);
 const close=document.createElement('button');close.type='button';close.textContent='닫기';close.onclick=()=>dialog.close();
 dialog.append(label,close);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 dialog.showModal();field.select();
}
function resetDirectConversationCopy(){
 directCopyRequest=null;directCopyNode?.closeCopyMenu();if(directCopyMenu)directCopyMenu.disabled=true;
 if(directCopyStatus)directCopyStatus.textContent='';
 document.querySelector('.dp-chat-copy-dialog')?.close();
}

function registrationPetLines(p){
 if(!p||p.registrationOnly===true||typeof p.id!=='string'||typeof p.name!=='string'||!p.name.trim())return null;
 const species={dog:'강아지',cat:'고양이'}[p.species];
 if(!species||!['breed','age','sex','neuter','weight'].every(k=>typeof p[k]==='string'))return null;
 const sex={female:'암컷',male:'수컷',unknown:'성별 모름'}[p.sex];
 const neuter={yes:'중성화 함',no:'중성화 안 함',unknown:'중성화 여부 모름'}[p.neuter];
 return {id:p.id,at:Number.isSafeInteger(p.registeredAt)&&p.registeredAt>0&&p.registeredAt<=8640000000000000?p.registeredAt:0,name:p.name.trim(),details:[species,p.breed,p.age&&p.age+'살',sex,neuter,p.weight&&p.weight+'kg'].filter(Boolean).join(' · ')};
}
function installRegistrationPetCards({list,clock=Date.now,nearBottom,keepBottom}){
 const doc=list.ownerDocument,node=doc.createElement('section'),bar=doc.createElement('div'),details=doc.createElement('details');
 const title=doc.createElement('summary'),cardsContainer=doc.createElement('div'),jump=doc.createElement('button');
 node.id='registered-pets-in-chat';node.hidden=true;node.setAttribute('aria-label','상단 고정 · 등록된 아이 정보');
 title.textContent='상단 고정 · 등록된 아이';cardsContainer.className='dp-registered-pets';
 details.append(title,cardsContainer);jump.type='button';jump.textContent='대화의 등록글 보기';bar.className='dp-pet-pin-tools';bar.append(jump);node.append(details,bar);
 jump.onclick=()=>{
  const last=timelineNodes.at(-1);if(!last)return;
  last.focus({preventScroll:true});last.scrollIntoView({block:'center'});
 };
 list.before(node);
 const stampTime=new Intl.DateTimeFormat('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
 const koreanTime=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'2-digit'});
 const koreanDay=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'});
 let generation=0,next=0,pending=false,last='',again=false,visibleCards=[],timelineNodes=[];
 let showDays=false,dayMarkers=[];
 function syncTimeline(withDays=showDays){
  showDays=withDays;
  for(const item of dayMarkers)item.remove();dayMarkers=[];
  for(const item of timelineNodes)item.remove();timelineNodes=[];
  for(const card of [...visibleCards].sort((a,b)=>a.at-b.at)){
   const item=doc.createElement('article'),title=doc.createElement('strong'),text=doc.createElement('p');
   item.className='dp-pet-registration-event';item.tabIndex=-1;item.setAttribute('aria-label','아이 정보 등록 안내');
   title.textContent=card.name+' 정보가 등록됐어요';text.textContent=card.details;item.append(title,text);
   if(card.at){const time=doc.createElement('time');time.dateTime=new Date(card.at).toISOString();time.textContent=(showDays?koreanTime:stampTime).format(card.at);item.dataset.chatCreatedAt=String(card.at);item.append(time);}
   const next=[...list.children].find(entry=>entry.className?.split(' ').includes('message')&&(!card.at||Number(entry.dataset?.chatCreatedAt)>card.at));
   list.insertBefore(item,next??null);timelineNodes.push(item);
  }
  if(!showDays)return;
  let previousDay='';
  for(const entry of [...list.children]){
   const stamp=Number(entry.dataset?.chatCreatedAt);
   if(!Number.isSafeInteger(stamp)||stamp<=0||stamp>8640000000000000)continue;
   const {year,month,day}=Object.fromEntries(koreanDay.formatToParts(stamp).map(part=>[part.type,part.value]));
   const date=year+'-'+month+'-'+day;
   if(date===previousDay)continue;
   const marker=doc.createElement('time');marker.className='dp-chat-day';marker.dateTime=date;marker.textContent=year+'년 '+Number(month)+'월 '+Number(day)+'일';
   list.insertBefore(marker,entry);dayMarkers.push(marker);previousDay=date;
  }
 }
 function clear(){
  generation++;next=0;pending=false;again=false;last='';node.hidden=true;details.open=false;cardsContainer.replaceChildren();visibleCards=[];syncTimeline(false);
 }
 function draw(rows){
  if(!Array.isArray(rows)||rows.length>30)return;
  const byId=new Map();
  for(const p of rows){const card=registrationPetLines(p);if(card)byId.set(card.id,card);}
  const cards=[...byId.values()],key=JSON.stringify(cards);
  if(key===last)return;last=key;const follow=nearBottom?.()===true;
  title.textContent='상단 고정 · 등록된 아이 '+cards.length+'마리';
  cardsContainer.replaceChildren(...cards.map(card=>{
   const item=doc.createElement('article'),label=doc.createElement('span'),name=doc.createElement('strong'),summary=doc.createElement('p');
   label.textContent='등록 정보';name.textContent=card.name;summary.textContent=card.details;
   item.append(label,name,summary);return item;
  }));
  if(visibleCards.length<=1)details.open=cards.length===1;node.hidden=!cards.length;visibleCards=cards;syncTimeline();if(follow)keepBottom?.();
 }
 async function refresh(read,{immediate=false}={}){
  if(typeof read!=='function')return;
  if(pending){if(immediate)again=true;return;}
  if(!immediate&&clock()<next)return;
  const current=generation;pending=true;next=clock()+10000;
  try{const rows=await read();if(current===generation)draw(rows);}
  catch{if(current===generation){draw([]);next=clock()+4000;}}
  finally{if(current===generation){pending=false;if(again){again=false;void refresh(read,{immediate:true});}}}
 }
 return {clear,refresh,syncTimeline};
}

// Keep message inputs inside the visible viewport, not behind the on-screen keyboard.
function chatViewportGeometry(win) {
 const vv=win.visualViewport;
 if(vv&&Math.abs(Number(vv.scale??1)-1)>.025)return null;
 const top=Math.max(0,Math.round(Number(vv?.offsetTop)||0));
 const visibleHeight=Math.round(Number(vv?.height??win.innerHeight));
 const kb=win.navigator?.virtualKeyboard?.boundingRect;
 // Some app webviews overlay the keyboard while reporting a full VisualViewport.
 // Respect independently reported keyboard geometry only when it intersects it.
 const height=kb?.height>0&&kb.y>top?Math.min(visibleHeight,Math.round(kb.y-top)):visibleHeight;
 if(!Number.isFinite(height)||height<1)return null;
 return {height,top,width:Math.round(Number(vv?.width??win.innerWidth))};
}
function mountMobileChatViewport({win,root,field,form,petDialog=null,preserveInline=false,onBeforeLayout=()=>{},onLayout=()=>{},onKeyboardFocus=()=>{}}){
 let frameParent=null,mount=null;
 try{
  if(win.parent!==win&&win.parent.location.pathname==='/unified-1225/care/welcome/'&&win.frameElement?.parentElement?.id==='welcome-chat-frame'){
   frameParent=win.parent;mount=win.frameElement.parentElement;
  }
 }catch{}
 const screen=frameParent??win;
 const mobile=()=>screen.matchMedia('(max-width: 720px), (pointer: coarse)').matches;
 const rootStyle=root.style;
 const queue=win.requestAnimationFrame.bind(win);
 const cancel=win.cancelAnimationFrame.bind(win);
 let baseline=0,baseWidth=0,pinned=false,petPinned=false,raf=0,lastHeight=0,idleInlineHeight=0;
 const layout=()=>{
  raf=0;
  const own=chatViewportGeometry(win),visible=chatViewportGeometry(screen);
  if(!own||!visible)return;
  const selection=field.ownerDocument.activeElement;
  const petTyping=Boolean(petDialog?.open&&selection?.matches?.('textarea,input:not([type=checkbox]):not([type=radio]):not([type=file])')&&petDialog.contains(selection));
  const focused=(selection===field&&!field.disabled)||petTyping;
  if(!baseline||Math.abs(visible.width-baseWidth)>72){baseline=Math.max(visible.height,Number(screen.innerHeight)||0);baseWidth=visible.width;}
  const gap=Math.max(baseline,Number(screen.innerHeight)||0)-visible.height;
  pinned=mobile()&&gap>=Math.max(85,baseline*.12)&&(focused||pinned);
  if(!focused&&!pinned){baseline=Math.max(visible.height,Number(screen.innerHeight)||0);baseWidth=visible.width;}
  const inFlow=Boolean(mount&&preserveInline&&pinned&&!petTyping&&!petPinned);
  const useParent=pinned&&!!mount&&!inFlow;
  if(mount&&!pinned&&!mount.classList.contains('care-mobile-inline-flow'))idleInlineHeight=own.height;
  const effectiveHeight=inFlow?Math.min(idleInlineHeight||own.height,Math.max(1,visible.height-24)):useParent?visible.height:own.height;
  const heightChanged=effectiveHeight!==lastHeight;
  if(heightChanged)onBeforeLayout();
  lastHeight=effectiveHeight;
  rootStyle.setProperty('--chat-height',effectiveHeight+'px');
  rootStyle.setProperty('--chat-viewport-top',(pinned&&!mount&&win.parent===win?own.top:0)+'px');
  root.classList.toggle('chat-keyboard-open',pinned);
  petPinned=pinned&&Boolean(petDialog?.open)&&(petTyping||petPinned);
  root.classList.toggle('chat-pet-keyboard-open',petPinned);
  if(petTyping&&petPinned){
   const box=selection.getBoundingClientRect(), inside=petDialog.getBoundingClientRect();
   const end=useParent?visible.height:own.top+own.height;
   if(box.top<inside.top+4||box.bottom>Math.min(inside.bottom,end)-8)selection.scrollIntoView?.({block:'nearest'});
  }
  root.classList.toggle('chat-viewport-follows-offset',pinned&&!mount&&win.parent===win);
  if(mount){
   mount.classList.toggle('care-mobile-inline-keyboard',useParent);
   mount.classList.toggle('care-mobile-inline-flow',inFlow);
   if(inFlow){
    mount.style.setProperty('--care-inline-composer-height',effectiveHeight+'px');
    const rect=mount.getBoundingClientRect?.();
    if(focused&&heightChanged&&rect&&rect.bottom>visible.top+visible.height-8)mount.scrollIntoView?.({block:'end',inline:'nearest'});
   }else mount.style.removeProperty('--care-inline-composer-height');
   if(useParent){
    mount.style.setProperty('--care-keyboard-top',visible.top+'px');
    mount.style.setProperty('--care-keyboard-height',visible.height+'px');
   }else{
    mount.style.removeProperty('--care-keyboard-top');
    mount.style.removeProperty('--care-keyboard-height');
   }
  }
  onLayout({heightChanged});
 };
 const schedule=()=>{if(!raf)raf=queue(layout);};
 const bindings=[];
 const listen=(target,event)=>{if(!target?.addEventListener)return;target.addEventListener(event,schedule,{passive:true});bindings.push([target,event]);};
 for(const target of new Set([win,screen])){
  listen(target,'resize');
  listen(target.visualViewport,'resize');
  listen(target.visualViewport,'scroll');
  listen(target.navigator?.virtualKeyboard,'geometrychange');
 }
 listen(field,'focus');listen(field,'blur');listen(form,'focusin');listen(form,'focusout');listen(petDialog,'focusin');listen(petDialog,'focusout');listen(petDialog,'close');
 field.addEventListener('focus',()=>onKeyboardFocus(true));
 field.addEventListener('blur',()=>onKeyboardFocus(false));
 layout();
 return {update:schedule,destroy(){if(raf)cancel(raf);bindings.forEach(([t,e])=>t.removeEventListener(e,schedule));mount?.classList.remove('care-mobile-inline-keyboard');mount?.classList.remove('care-mobile-inline-flow');mount?.style.removeProperty('--care-inline-composer-height');}};
}

import {attachDictation as attachOpenAIDictation} from './openai-dictation.mjs';
import {attachDictation as attachBrowserDictation} from './dictation-v108.mjs';
import {mountLocalPets} from './pet-local-v6.mjs';
import {localSpeechBlock,canReadSpeechLocally,readSpeechLocally} from './local-transcript-v1.mjs';
import {startVoiceRecording} from './voice-recorder-v24.mjs';
const $=id=>document.getElementById(id);
const openAIVoiceEnabled=new URLSearchParams(location.search).get('voice')==='openai';
const attachDictation=openAIVoiceEnabled?attachOpenAIDictation:attachBrowserDictation;
$('openai-voice-notice').hidden=!openAIVoiceEnabled;
const scroll=$('chat-scroll'),form=$('form'),field=$('text'),send=$('send'),list=$('messages'),status=$('attachment-status');
let wantsBottom=true,settling=false,viewportSettle=0,viewportMoving=false;
function nearEnd(){return scroll.scrollHeight-scroll.clientHeight-scroll.scrollTop<32;}
function stickToBottom(){
 if(!wantsBottom)return;
 settling=true;scroll.scrollTop=scroll.scrollHeight;
 requestAnimationFrame(()=>{settling=false;});
}
scroll.addEventListener('scroll',()=>{if(!settling&&!viewportMoving)wantsBottom=nearEnd();},{passive:true});
const beginChatViewportResize=()=>{
 if(!wantsBottom)return;
 viewportMoving=true;
 const revision=++viewportSettle;
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  if(revision!==viewportSettle)return;
  // Layout-driven scroll events must not detach a conversation that was at the end.
  if(wantsBottom)scroll.scrollTop=scroll.scrollHeight;
  viewportMoving=false;
 }));
};
const mobileViewport=mountMobileChatViewport({win:window,root:document.documentElement,field,form,preserveInline:document.body.dataset.careChatStandard==='on',petDialog:$('guardian-pet-card'),onBeforeLayout:beginChatViewportResize,onLayout:({heightChanged})=>{if(!heightChanged&&!settling&&!viewportMoving)requestAnimationFrame(stickToBottom);}});
const viewportSize=()=>mobileViewport.update();
const chatFullscreen=$('chat-fullscreen'),chatShell=$('chat');
const clinicHeader=$('clinic-header'),clinicBrand=clinicHeader.querySelector('.chat-brand'),brandMeta=clinicBrand.querySelector('.brand-meta');
const roomGuideButtons=['owner','guardian'].map(who=>{const button=$(who+'-room-guide');return {who,button,home:button.parentElement};});
function placeClinicHeader(role){
 const brandTarget=role?$(role+'-brand-slot'):clinicHeader;
 const toolTarget=role?$(role+'-top-tools'):clinicHeader;
 if(clinicBrand.parentElement!==brandTarget)brandTarget.append(clinicBrand);
 for(const {who,button,home} of roomGuideButtons){
  const target=who===role?brandMeta:home;
  if(button.parentElement!==target)target.append(button);
 }
 if(chatFullscreen.parentElement!==toolTarget){
  if(role==='owner')toolTarget.insertBefore(chatFullscreen,$('owner-tools'));
  else toolTarget.append(chatFullscreen);
 }
 clinicHeader.hidden=!!role;
}

const screenTilt=window.screen?.orientation;
const portraitScreen=()=>typeof screenTilt?.type==='string'
 ?screenTilt.type.startsWith('portrait')
 :Number(window.screen?.height)>=Number(window.screen?.width);
let fullscreenOpening=false,preferPortrait=false,checkingOrientation=false,leavingTilt=false;
const fullscreenHint=message=>{
 status.classList.remove('connected');status.textContent=message;
 setTimeout(()=>{if(status.textContent===message)status.textContent='';},3500);
};
const exitIfTilted=async()=>{
 if(!preferPortrait||checkingOrientation||leavingTilt||document.fullscreenElement!==chatShell||portraitScreen())return;
 leavingTilt=true;
 try{
  await document.exitFullscreen();
  if(kakaoAndroid&&!kakaoWideToggle.hidden)setKakaoWide(true);
  fullscreenHint('이 브라우저에서 세로 전체 화면을 유지할 수 없어 기본 화면으로 돌아왔어요.');
 }catch{}finally{leavingTilt=false;}
};
const syncFullscreen=()=>{
 const on=document.fullscreenElement===chatShell;
 if(!on)preferPortrait=false;
 chatFullscreen.setAttribute('aria-label',on?'전체 화면 닫기':'화면 크게 보기');
 chatFullscreen.title=chatFullscreen.getAttribute('aria-label');
 chatFullscreen.setAttribute('aria-pressed',String(on));
 viewportSize();
};
document.addEventListener('fullscreenchange',syncFullscreen);
screenTilt?.addEventListener?.('change',exitIfTilted);
window.addEventListener('resize',exitIfTilted,{passive:true});
chatFullscreen.onclick=async()=>{
 if(fullscreenOpening||leavingTilt)return;
 if(document.fullscreenElement===chatShell){
  try{await document.exitFullscreen();}catch{}
  return;
 }
 if(kakaoAndroid){
  const guide=$('kakao-fullscreen-guide');
  if(!guide.open)guide.showModal();
  return;
 }
 fullscreenOpening=true;
 preferPortrait=window.matchMedia('(pointer:coarse), (max-width: 599px)').matches&&portraitScreen();
 checkingOrientation=preferPortrait;
 try{
  await chatShell.requestFullscreen();
  if(preferPortrait&&document.fullscreenElement===chatShell&&typeof screenTilt?.lock==='function'){
   try{await screenTilt.lock('portrait');}catch{}
  }
 }catch{
  preferPortrait=false;
  if(kakaoAndroid&&!kakaoWideToggle.hidden)setKakaoWide(true);
  fullscreenHint('이 브라우저에서는 채팅 전체 화면을 열 수 없습니다.');
 }finally{
  checkingOrientation=false;fullscreenOpening=false;
  await exitIfTilted();
 }
};
const ownerCard=$('owner-welcome'),insurance=$('insurance-info');
const kakaoWideToggle=$('kakao-wide-toggle'),kakaoWideHelp=$('kakao-wide-help');
const kakaoAndroid=/android/i.test(navigator.userAgent)&&/kakaotalk/i.test(navigator.userAgent);
$('kakao-fullscreen-close').onclick=()=>$('kakao-fullscreen-guide').close();
function setKakaoWide(open){
 ownerCard.dataset.kakaoWide=String(open);
 kakaoWideToggle.setAttribute('aria-expanded',String(open));
 kakaoWideToggle.textContent=open?'대화 기본':'대화 넓게';
 kakaoWideHelp.hidden=!open;
}
function syncKakaoWide(role){
 const available=role==='owner';
 kakaoWideToggle.hidden=!available;
 if(available)kakaoWideHelp.textContent=kakaoAndroid?'채팅 공간을 넓혔어요. 카톡에서 전체 보기가 풀리면 다른 브라우저로 열어주세요. · 응급 상담 미제공':'채팅 공간을 넓혔어요. · 응급 상담 미제공';
 if(!available)setKakaoWide(false);
}
kakaoWideToggle.onclick=()=>{
 if(kakaoWideToggle.hidden)return;
 setKakaoWide(ownerCard.dataset.kakaoWide!=='true');
};

const guardianWideToggle=$('guardian-wide-toggle'),guardianWideHelp=$('guardian-wide-help'),guardianCard=$('hello');
function setGuardianWide(open){
 guardianCard.dataset.chatWide=String(open);
 guardianWideToggle.textContent=open?'대화 기본':'대화 넓게';
 guardianWideToggle.setAttribute('aria-expanded',String(open));
 guardianWideHelp.hidden=!open;
}
function syncGuardianWide(role){
 guardianWideToggle.hidden=role!=='guardian';
 if(guardianWideToggle.hidden)setGuardianWide(false);
}
guardianWideToggle.onclick=()=>{
 if(!guardianWideToggle.hidden)setGuardianWide(guardianCard.dataset.chatWide!=='true');
};
$('kakao-fullscreen-wide').onclick=()=>{
 $('kakao-fullscreen-guide').close();
 if(!kakaoAndroid)return;
 if(!kakaoWideToggle.hidden){setKakaoWide(true);kakaoWideToggle.focus();}
 else if(!guardianWideToggle.hidden){setGuardianWide(true);guardianWideToggle.focus();}
};
function openInsurance(role){
 const isOwner=role==='owner';
 $('insurance-title').textContent=isOwner?'진료비 펫보험 적용 확인':'펫보험 상담';
 $('insurance-intro').textContent=isOwner?'보호자가 보험 적용 여부를 물어볼 때 아래 항목부터 확인해 주세요.':'이미 가입한 보험이 있다면 병원이나 보험사에 물어볼 내용을 확인해 보세요.';
 const items=isOwner?['보험사와 가입 상품을 보호자에게 확인','이번 진료 항목의 보장 여부는 보험사에 확인하도록 안내','요청받은 진료비 영수증·세부내역서의 발급 방법 안내']:['가입한 보험사와 상품 이름','이번 진료 항목의 보장 여부','보험사에서 요청하는 영수증·세부내역서'];
 $('insurance-list').replaceChildren(...items.map(t=>{const li=document.createElement('li');li.textContent=t;return li;}));
 insurance.showModal();
}
$('insurance-owner').onclick=()=>openInsurance('owner');
$('insurance-guardian').onclick=()=>openInsurance('guardian');
$('insurance-close').onclick=()=>insurance.close();
function senderIcon(role,clinicBadge=false){
 const badge=document.createElement('span');badge.className='sender-icon '+role;badge.setAttribute('aria-hidden','true');
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','2');svg.setAttribute('stroke-linecap','round');
 if(clinicBadge){
  badge.classList.add('dp-care-sender');svg.setAttribute('stroke-linejoin','round');
  if(role==='guardian'){
   for(const [cx,cy] of [[4.8,9],[9.3,5.7],[14.7,5.7],[19.2,9]]){
    const toe=document.createElementNS(ns,'circle');
    toe.setAttribute('cx',cx);toe.setAttribute('cy',cy);toe.setAttribute('r','1.65');toe.setAttribute('fill','currentColor');toe.setAttribute('stroke','none');svg.append(toe);
   }
   path.setAttribute('d','M7.5 19.5c-2.2 0-3.3-1.7-2.1-3.4l3.3-4.3a4 4 0 0 1 6.6 0l3.3 4.3c1.2 1.7.1 3.4-2.1 3.4-1.8 0-2.7-1-4.5-1s-2.7 1-4.5 1Z');path.setAttribute('fill','currentColor');path.setAttribute('stroke','none');
  }else{
   path.setAttribute('d','M8 21H4V8h4m8 0h4v13h-4M8 21V4h8v17M3 21h18M10 9h4m-2-2v4m-2 10v-5h4v5');svg.setAttribute('stroke-width','1.65');
  }
  svg.append(path);badge.append(svg);return badge;
 }
 path.setAttribute('d',role==='owner'?'M5 6h14v12H5zM9 12h6m-3-3v6':'M5 20v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z');
 svg.append(path);badge.append(svg);return badge;
}
const pick=$('pick'),files=$('files'),draft=$('draft'),sample=$('sample'),sampleVideo=$('sample-video'),viewer=$('fullscreen'),full=$('fullphoto'),voiceToggle=$('voice-toggle'),sampleAudio=$('sample-audio');
const photoStage=$('photo-stage'),savePhoto=$('save-photo'),fullVideo=$('fullvideo'),mediaLoading=$('media-loading'),dismiss=$('dismiss');
let mediaEpoch=0,photoSequence=null,swipeStart=null;
const prevPhoto=$('prev-photo'),nextPhoto=$('next-photo'),photoCount=$('photo-count');
const stillActions=$('still-actions'),stillMenu=$('still-menu'),stillSave=$('still-save'),stillShare=$('still-share'),shareNotice=$('still-share-notice');
const stillBlobs=new Map();let currentShareFile=null;
function setStillMenu(open){
 stillMenu.hidden=!open;stillActions.setAttribute('aria-expanded',String(open));shareNotice.textContent='';
}
stillActions.onclick=()=>setStillMenu(stillMenu.hidden);
stillSave.onclick=()=>setStillMenu(false);
stillShare.onclick=async()=>{
 if(!currentShareFile||stillShare.hidden)return;
 const data={files:[currentShareFile]};
 try{
  if(typeof navigator.share!=='function'||typeof navigator.canShare!=='function'||!navigator.canShare(data)){
   shareNotice.textContent='이 브라우저에서는 사진을 직접 공유할 수 없어요. 기기에 저장한 뒤 카톡이나 문자에 첨부해 주세요.';return;
  }
  await navigator.share(data);setStillMenu(false);
 }catch(e){if(e.name!=='AbortError')shareNotice.textContent='공유 창을 열지 못했어요. 기기에 저장한 뒤 보내 주세요.';}
};

function updatePhotoNav(){
 const group=photoSequence;const multiple=!!group&&group.items.length>1;
 prevPhoto.hidden=nextPhoto.hidden=photoCount.hidden=!multiple;
 if(multiple){prevPhoto.disabled=group.index===0;nextPhoto.disabled=group.index===group.items.length-1;photoCount.textContent=(group.index+1)+' / '+group.items.length;}
}
async function shiftPhoto(delta){
 const group=photoSequence;if(!group||!viewer.open||viewer.dataset.kind!=='photo')return;
 const index=group.index+delta;
 if(index<0||index>=group.items.length)return;
 group.index=index;updatePhotoNav();const item=group.items[index],epoch=++mediaEpoch;
 group.select(item.id);
 full.hidden=savePhoto.hidden=stillActions.hidden=true;currentShareFile=null;setStillMenu(false);mediaLoading.hidden=false;mediaLoading.textContent='사진을 불러오는 중…';
 try{const next=await group.load(item);if(viewer.open&&photoSequence===group&&mediaEpoch===epoch)showPhoto(next,item.type,group);}
 catch{if(viewer.open&&photoSequence===group&&mediaEpoch===epoch)mediaLoading.textContent='이 사진을 불러오지 못했어요.';}
}
prevPhoto.onclick=()=>void shiftPhoto(-1);nextPhoto.onclick=()=>void shiftPhoto(1);
viewer.addEventListener('keydown',e=>{if(viewer.dataset.kind==='photo'&&photoSequence?.items.length>1&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){e.preventDefault();void shiftPhoto(e.key==='ArrowLeft'?-1:1);}});
let lastPhotoSwipe=-Infinity;
function finishPhotoSwipe(start,end){
 if(!start||!end||performance.now()-lastPhotoSwipe<260)return;
 const x=end.clientX-start.x,y=end.clientY-start.y;
 if(Math.abs(x)>=42&&Math.abs(x)>Math.abs(y)*1.3){lastPhotoSwipe=performance.now();void shiftPhoto(x<0?1:-1);}
}
photoStage.addEventListener('touchstart',e=>{
 const t=e.touches[0];swipeStart=e.touches.length===1&&t&&photoSequence?.items.length>1?{id:t.identifier,x:t.clientX,y:t.clientY}:null;
},{passive:true});
photoStage.addEventListener('touchcancel',()=>{swipeStart=null;},{passive:true});
photoStage.addEventListener('touchend',e=>{
 const old=swipeStart;swipeStart=null;
 const end=old&&Array.from(e.changedTouches).find(t=>t.identifier===old.id);
 if(!e.touches.length)finishPhotoSwipe(old,end);
},{passive:true});
const PHOTO_MARK='dpClinicPairPhoto';
function showPhoto(url,type,group=null){
 photoSequence=group;updatePhotoNav();mediaEpoch++;viewer.dataset.kind='photo';viewer.setAttribute('aria-label','사진 전체 화면');
 dismiss.setAttribute('aria-label','사진 닫기');full.hidden=false;fullVideo.hidden=mediaLoading.hidden=savePhoto.hidden=true;
 if(!viewer.open&&window===window.top)history.pushState({...history.state,[PHOTO_MARK]:true},'');
 const filename='닥터펫-사진.'+({'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[type]||'jpg');
 full.src=url;stillSave.href=url;stillSave.download=filename;setStillMenu(false);stillActions.hidden=false;
 const blob=group?.mayShare?stillBlobs.get(url):null;
 currentShareFile=blob?new File([blob],filename,{type}):null;stillShare.hidden=!currentShareFile;$('still-actions-label').textContent=currentShareFile?'공유·저장':'저장';
 if(!viewer.open)viewer.showModal();
}
async function showVideo(load,type,filename){
 photoSequence=null;updatePhotoNav();currentShareFile=null;stillActions.hidden=true;setStillMenu(false);const epoch=++mediaEpoch;
 if(!viewer.open&&window===window.top)history.pushState({...history.state,[PHOTO_MARK]:true},'');
 viewer.dataset.kind='video';viewer.setAttribute('aria-label','동영상 전체 화면');dismiss.setAttribute('aria-label','동영상 닫기');
 full.hidden=savePhoto.hidden=fullVideo.hidden=true;
 mediaLoading.hidden=false;mediaLoading.textContent='동영상을 불러오는 중…';
 if(!viewer.open)viewer.showModal();
 try{
  const url=await load();
  if(epoch!==mediaEpoch||!viewer.open)return;
  savePhoto.href=url;savePhoto.textContent='영상 파일 저장';savePhoto.download=filename+'.'+extensionFor[type];
  fullVideo.onerror=()=>{
   if(!viewer.open||epoch!==mediaEpoch)return;
   fullVideo.hidden=true;mediaLoading.hidden=false;mediaLoading.textContent='이 기기에서 바로 재생할 수 없어요. 영상 파일을 저장해 기기의 플레이어로 열어 주세요.';savePhoto.hidden=false;
  };
  fullVideo.src=url;fullVideo.hidden=false;mediaLoading.hidden=true;
  fullVideo.play().catch(()=>{});
 }catch{if(epoch===mediaEpoch&&viewer.open)mediaLoading.textContent='동영상을 불러오지 못했습니다. 닫은 뒤 다시 눌러 주세요.';}
}
function dismissPhoto(){
 if(!viewer.open)return;
 viewer.close();
 if(history.state?.[PHOTO_MARK])history.back();
}
const videoType=new Set(['video/mp4','video/quicktime','video/webm','video/3gpp']);
const allowed=new Set(['image/jpeg','image/png','image/webp',...videoType,'audio/webm','audio/mp4','audio/ogg']);
const byExtension={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',mp4:'video/mp4',m4v:'video/mp4',mov:'video/quicktime',webm:'video/webm','3gp':'video/3gpp','3gpp':'video/3gpp'};
const extensionFor={'video/mp4':'mp4','video/quicktime':'mov','video/webm':'webm','video/3gpp':'3gp'};
let chosen=[],capture=null,micOpening=false,voiceFinishing=false,micEpoch=0,voiceStarted=0,voiceTimer=null;const voiceLengths=new WeakMap();const loadedMedia=new Map(),shown=new Set();
const audioPicker=$('file-audio');
let guardianVoiceIntake=false,ownerVoiceTranscript=false;
function setVoiceIntakeAccess(room){
 if(!room)syncCareExtras(null);
 const careRoom=['ezi','direct'].includes(room?.clinic);
 guardianVoiceIntake=careRoom&&room.role==='guardian'&&room.voiceIntakeEnabled===true;
 ownerVoiceTranscript=careRoom&&room.role==='owner'&&room.ownerVoiceTranscriptEnabled===true;
 $('choose-audio').hidden=!guardianVoiceIntake;
 $('voice-intake-guide').hidden=!guardianVoiceIntake;
 $('owner-voice-transcript-guide').hidden=!ownerVoiceTranscript;
 pick.setAttribute('aria-label',guardianVoiceIntake?'사진·동영상·녹음 파일 선택':'사진·동영상 선택');
}
function syncCareExtras(room,requestFor){
 if(typeof syncEziGuardianMenu==='function')syncEziGuardianMenu(room);
 if(typeof syncCareChatBookings==='function')syncCareChatBookings(room,requestFor);
 if(typeof syncGuardianCareNews==='function')syncGuardianCareNews(room,requestFor);
}
function clearMedia(){for(const url of shown)URL.revokeObjectURL(url);shown.clear();stillBlobs.clear();loadedMedia.clear();}
function media(url,type){
 const n=document.createElement(type.startsWith('audio/')?'audio':videoType.has(type)?'video':'img');n.src=url;if(n.tagName!=='IMG')n.style.cssText='display:block;width:100%;max-width:240px;max-height:200px;object-fit:contain';
 if(n.tagName!=='IMG'){n.controls=true;n.preload='metadata';if(n.tagName==='VIDEO')n.playsInline=true;return n;}
 n.alt='첨부 사진';const b=document.createElement('button');b.type='button';b.className='photo-tile';b.setAttribute('aria-label','사진 전체 화면');b.append(n);b.onclick=()=>showPhoto(url,type);return b;
}
$('dismiss').onclick=dismissPhoto;
photoStage.onclick=e=>{if(e.target===photoStage&&performance.now()-lastPhotoSwipe>320)dismissPhoto();};
viewer.addEventListener('cancel',e=>{e.preventDefault();dismissPhoto();});
viewer.addEventListener('close',()=>{if(viewer.open)return;photoSequence=null;updatePhotoNav();currentShareFile=null;stillActions.hidden=true;setStillMenu(false);stillSave.removeAttribute('href');mediaEpoch++;full.removeAttribute('src');fullVideo.onerror=null;fullVideo.pause();fullVideo.removeAttribute('src');fullVideo.load();savePhoto.removeAttribute('href');});
window.addEventListener('popstate',()=>{if(viewer.open&&!history.state?.[PHOTO_MARK])viewer.close();});
if(history.state?.[PHOTO_MARK]){const previous={...history.state};delete previous[PHOTO_MARK];history.replaceState(previous,'');}
const voiceTools=$('voice-tools'),voiceCaption=$('voice-caption'),voiceClock=$('voice-clock');
function clockLabel(seconds){const n=Math.max(0,Math.floor(seconds));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');}
const bars=[...voiceTools.querySelectorAll('.wave-bar')];
let meterContext=null,meterClose=null;
function prepareVoiceMeter(){
 try{
  const A=window.AudioContext||window.webkitAudioContext;
  if(!A)return;
  meterContext=new A();
  void meterContext.resume().catch(()=>{});
 }catch{}
}
function stopVoiceMeter(){
 if(meterClose){meterClose();meterClose=null;}
 if(meterContext){void meterContext.close().catch(()=>{});meterContext=null;}
 for(const b of bars)b.style.removeProperty('--wave');
}
function startVoiceMeter(stream){
 if(!meterContext||!stream)return;
 try{
  const ctx=meterContext,source=ctx.createMediaStreamSource(stream),analyser=ctx.createAnalyser();
  analyser.fftSize=256;source.connect(analyser);
  const samples=new Uint8Array(analyser.fftSize),factors=[.57,.78,1,.72,.88, .88,.72,1,.78,.57];
  let level=0,ticks=0;
  const quiet=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function paint(){
   if(ctx.state!=='running')return;
   analyser.getByteTimeDomainData(samples);
   let s=0;for(const x of samples)s+=((x-128)/128)**2;
   const strength=Math.min(1,Math.sqrt(s/samples.length)*6);
   level=level*.45+strength*.55;
   for(let i=0;i<bars.length;i++){
    const variation=.75+.25*Math.sin(ticks*.66+i*.71);
    bars[i].style.setProperty('--wave',String(.18+level*factors[i]*variation));
   }
   ticks++;
  }
  const id=setInterval(paint,quiet?230:62);
  meterClose=()=>{clearInterval(id);source.disconnect();analyser.disconnect();};
 }catch{stopVoiceMeter();}
}
function startVoiceClock(){
 voiceStarted=performance.now();voiceCaption.textContent='녹음 중';voiceClock.textContent='00:00';voiceTools.hidden=false;voiceTools.classList.remove('finishing');
 if(voiceTimer!==null)clearInterval(voiceTimer);
 voiceTimer=setInterval(()=>{voiceClock.textContent=clockLabel((performance.now()-voiceStarted)/1000);},250);
}
function redraw(){draft.hidden=!chosen.length;draft.replaceChildren(...chosen.map(x=>{const box=document.createElement('div');box.className='draft-card';const b=document.createElement('button');b.type='button';b.className='draft-remove';b.textContent='×';b.setAttribute('aria-label','첨부 제거');b.onclick=()=>{if(pick.disabled)return;URL.revokeObjectURL(x.url);chosen=chosen.filter(y=>y!==x);redraw();};const player=media(x.url,x.file.type);
 if(x.file.type.startsWith('audio/')){
  box.classList.add('voice-draft');const title=document.createElement('strong');const hint=document.createElement('span');
  const elapsed=voiceLengths.get(x.file);
  title.textContent='음성 첨부됨'+(elapsed===undefined?'':' · '+clockLabel(elapsed));hint.className='voice-draft-hint';hint.textContent='미리 듣고 보내기를 누르세요.';
  if(elapsed===undefined)player.addEventListener('loadedmetadata',()=>{if(Number.isFinite(player.duration))title.textContent='음성 첨부됨 · '+clockLabel(player.duration);},{once:true});
  box.append(title,hint);
 }
 box.append(player,b);return box;}));}
function add(list){
 if(pick.disabled)return;
 for(const source of list){
  const inferred=byExtension[source.name.split('.').at(-1)?.toLowerCase()];
  const type=allowed.has(source.type)?source.type:inferred;
  if(!allowed.has(type)||!source.size){status.classList.remove('connected');status.textContent='사진은 JPEG·PNG·WebP, 동영상은 MP4·MOV·WebM·3GP를 선택해 주세요.';continue;}
  const limit=type.startsWith('audio/')?12:videoType.has(type)?90:50;
  if(source.size>limit*1024*1024){status.classList.remove('connected');status.textContent='한 파일은 최대 '+limit+'MB까지 보낼 수 있습니다.';continue;}
  if(voiceReview?.active())return;if(reviewedDraft&&chosen.some(x=>x.id===reviewedDraft.reviewedVoiceMediaId)){status.textContent='보내지 않은 음성이 있어요. 먼저 보내거나 첨부에서 빼 주세요.';return;}if(chosen.length>=10){status.classList.remove('connected');status.textContent='한 번에 선택할 수 있는 첨부 수를 넘었습니다.';break;}
  const file=source.type===type?source:source.slice(0,source.size,type);
  chosen.push({file,id:crypto.randomUUID(),url:URL.createObjectURL(file)});
 }
 redraw();
}
const photoNotice=$('photo-notice');
let pickingPhotos=false;
function readGalleryFile(source){
 return source.arrayBuffer().catch(()=>new Promise((resolve,reject)=>{
  const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reader.onabort=()=>reject(Error('READ'));
  try{reader.readAsArrayBuffer(source);}catch{reject(Error('READ'));}
 }));
}
function decodeHeifHere(bytes){
 return new Promise((resolve,reject)=>{
  let worker,timer;
  const finish=(value,error)=>{clearTimeout(timer);worker?.terminate();error?reject(Error('HEIF')):resolve(value);};
  try{
   worker=new Worker('/unified-1225/assets/care25-r1/heif-worker-v1.js');timer=setTimeout(()=>finish(null,true),24000);
   worker.onerror=()=>finish(null,true);
   worker.onmessage=({data})=>finish(data,!data||!!data.error);
   worker.postMessage(bytes.buffer,[bytes.buffer]);
  }catch{finish(null,true);}
 }).then(async(data)=>{
  if(data.jpeg instanceof Blob&&data.jpeg.size&&data.jpeg.type==='image/jpeg')return new File([data.jpeg],'photo.jpg',{type:'image/jpeg'});
  if(!(data.pixels instanceof ArrayBuffer)||data.pixels.byteLength!==data.width*data.height*4)throw Error('HEIF');
  const from=document.createElement('canvas');from.width=data.width;from.height=data.height;
  const cc=from.getContext('2d');cc.putImageData(new ImageData(new Uint8ClampedArray(data.pixels),data.width,data.height),0,0);
  const out=document.createElement('canvas');out.width=data.w;out.height=data.h;
  const ctx=out.getContext('2d',{alpha:false});ctx.fillStyle='#fff';ctx.fillRect(0,0,out.width,out.height);ctx.drawImage(from,0,0,out.width,out.height);
  const jpeg=await new Promise(resolve=>out.toBlob(resolve,'image/jpeg',.93));
  if(!jpeg?.size||jpeg.type!=='image/jpeg')throw Error('HEIF');
  return new File([jpeg],'photo.jpg',{type:'image/jpeg'});
 });
}
function jpegEnd(bytes){
 let p=2,scan=false;
 while(p<bytes.length){
  if(bytes[p++]!==255){if(scan)continue;return 0;}
  while(bytes[p]===255)p++;
  const m=bytes[p++];
  if(scan&&(m===0||m===1||(m>=208&&m<=215)))continue;
  if(m===217)return p;
  if(m===0||m===216||p+2>bytes.length)return 0;
  const n=(bytes[p]<<8)|bytes[p+1];
  if(n<2||p+n>bytes.length)return 0;
  p+=n;scan=m===218;
 }
 return 0;
}
async function normalizePhoto(source){
 const name=source.name||'photo',ext=name.split('.').at(-1)?.toLowerCase();
 const mediaType=source.type||'', inferred=byExtension[ext]||'';
 const av=type=>type.startsWith('video/')||type.startsWith('audio/');
 if(av(mediaType)||(!mediaType.startsWith('image/')&&av(inferred)))return source;
 if(mediaType==='image/svg+xml'||ext==='svg'||ext==='svgz')throw Error('FORMAT');
 if(!source.size)throw Error('READ');
 if(source.size>50*1024*1024)throw Error('SIZE');
 // Snapshot once: Android gallery files can be backed by a temporary content-provider stream.
 const bytes=new Uint8Array(await readGalleryFile(source));
 if(bytes.length!==source.size)throw Error('READ');
 const head=bytes.subarray(0,32), tail=bytes.subarray(-12);
 const ascii=(data,offset,length)=>String.fromCharCode(...data.slice(offset,offset+length));
 const png=ascii(head,0,8)==='\x89PNG\r\n\x1a\n';
 const jpeg=head[0]===255&&head[1]===216&&head[2]===255;
 const webp=ascii(head,0,4)==='RIFF'&&ascii(head,8,4)==='WEBP';
 const type=jpeg?'image/jpeg':png?'image/png':webp?'image/webp':'';
 const safe=jpeg?tail.at(-2)===255&&tail.at(-1)===217:png?ascii(head,12,4)==='IHDR'&&ascii(tail,4,4)==='IEND':
  webp&&head.length>=20&&['VP8 ','VP8L','VP8X'].includes(ascii(head,12,4))&&new DataView(head.buffer).getUint32(4,true)===bytes.length-8;
 if(safe)return new File([bytes],name,{type});
 // Keep format restrictions on the server; use only the browser's image decoder.
 const hinted=ascii(head,4,4)==='ftyp'?({'avif':'image/avif','avis':'image/avif','heic':'image/heic','heix':'image/heic','mif1':'image/heif','msf1':'image/heif'}[ascii(head,8,4)]??''):'';
 const isHeif=hinted==='image/heic'||hinted==='image/heif'||['image/heic','image/heif','image/heic-sequence','image/heif-sequence'].includes(mediaType)||['heic','heif'].includes(ext)||
  (ascii(head,4,4)==='ftyp'&&Array.from({length:Math.max(0,Math.floor((Math.min(bytes.length,new DataView(head.buffer).getUint32(0),96)-16)/4))},(_,i)=>ascii(bytes,16+i*4,4)).some(v=>['heic','heix','hevc','hevx','heis','hevm','heim'].includes(v)));
 const file=new Blob([bytes],{type:type||hinted||mediaType});
 let url,bitmap;
 try{
  const img=new Image();
  const load=blob=>{
   if(url)URL.revokeObjectURL(url);
   url=URL.createObjectURL(blob);
   return new Promise(resolve=>{img.onload=()=>resolve(true);img.onerror=()=>resolve(false);img.src=url;});
  };
  let decoded=await load(file);
  if(!decoded&&!isHeif&&(type||mediaType.startsWith('image/')))decoded=await load(source);
  if(!decoded&&jpeg){
   const end=jpegEnd(bytes);
   if(end>10&&end<bytes.length){
    const still=new File([bytes.subarray(0,end)],name,{type:'image/jpeg'});
    if(await load(still))return still;
   }
  }
  if(!decoded&&typeof createImageBitmap==='function'){try{bitmap=await createImageBitmap(file);}catch{}}
  const width=bitmap?.width||img.naturalWidth,height=bitmap?.height||img.naturalHeight;
  if((!width||!height)&&isHeif)return await decodeHeifHere(bytes);
  if(!width||!height||width*height>100e6)throw Error('FORMAT');
  const scale=Math.min(1,4096/Math.max(width,height)), c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(width*scale));c.height=Math.max(1,Math.round(height*scale));
  const ctx=c.getContext('2d',{alpha:false});if(!ctx)throw Error('FORMAT');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(bitmap||img,0,0,c.width,c.height);
  const blob=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.93));
  if(!blob||blob.type!=='image/jpeg'||!blob.size||blob.size>50*1024*1024)throw Error('FORMAT');
  return new File([blob],'photo.jpg',{type:'image/jpeg'});
 }finally{bitmap?.close();if(url)URL.revokeObjectURL(url);}
}
const attachMenu=$('attach-menu'),camera=$('file-camera');
pick.onclick=()=>{if(!pickingPhotos){if(typeof attachMenu.showModal==='function')attachMenu.showModal();else files.click();}};
const openPicker=input=>{attachMenu.close();if(!pick.disabled&&!pickingPhotos)input.click();};
$('choose-camera').onclick=()=>openPicker(camera);
$('choose-files').onclick=()=>openPicker(files);
$('choose-audio').onclick=()=>{if(guardianVoiceIntake)openPicker(audioPicker);};
audioPicker.onchange=()=>{
 const selected=[...audioPicker.files];audioPicker.value='';
 if(!guardianVoiceIntake||pick.disabled)return;
 const types={m4a:'audio/mp4',ogg:'audio/ogg',oga:'audio/ogg',webm:'audio/webm'};
 const audioFiles=[];
 for(const source of selected){
  const mime=source.type.split(';')[0].toLowerCase();
  const type=allowed.has(mime)&&mime.startsWith('audio/')?mime:types[source.name.split('.').at(-1).toLowerCase()];
  if(type)audioFiles.push(new File([source],source.name,{type}));
 }
 add(audioFiles);
 if(selected.length!==audioFiles.length){status.classList.remove('connected');status.textContent='녹음 파일은 M4A·WebM·OGG 형식으로 선택해 주세요.';}
};
$('choose-cancel').onclick=()=>attachMenu.close();
for(const input of [files,camera])input.onchange=async()=>{
 const batch=[...input.files];input.value='';if(!batch.length||pick.disabled||pickingPhotos)return;
 pickingPhotos=true;photoNotice.hidden=false;photoNotice.textContent='사진·파일을 확인하고 있어요.';
 let rejected=0,heifFailed=0,unreadable=0,tooLarge=0,full=false;
 try{
  for(const source of batch){
   if(chosen.length>=10){full=true;break;}
   try{
    const file=await normalizePhoto(source);
    if(pick.disabled)break;
    const before=chosen.length;add([file]);if(chosen.length===before)rejected++;
   }catch(e){if(e.message==='SIZE')tooLarge++;else if(e.message==='HEIF')heifFailed++;else if(e.message==='READ'||e.name==='NotReadableError'||e.name==='NotFoundError')unreadable++;else rejected++;}
  }
 }finally{
  pickingPhotos=false;
  const notices=[heifFailed&&('고효율 사진 '+heifFailed+'장을 변환하지 못했어요. 갤러리에서 JPG로 복사해 다시 골라 주세요.'),unreadable&&('갤러리에서 원본을 읽지 못한 사진 '+unreadable+'장이 있어요. 휴대폰에 다운로드한 뒤 ‘내 파일’에서 열어 주세요.'),rejected&&('이 브라우저에서 열 수 없는 파일 '+rejected+'개는 제외했어요. 같은 사진을 ‘내 파일’에서 다시 골라 보세요.'),tooLarge&&('50MB를 넘는 사진 '+tooLarge+'장은 제외했어요.'),full&&'한 번에 첨부할 수 있는 수를 넘었어요.'].filter(Boolean);
  photoNotice.textContent=notices.join(' ');photoNotice.hidden=!notices.length;
 }
};
sample.onclick=()=>{const c=document.createElement('canvas');c.width=160;c.height=90;const ctx=c.getContext('2d');ctx.fillStyle='#5369a7';ctx.fillRect(0,0,160,90);ctx.fillStyle='#fff';ctx.fillText('SAMPLE - TEST',38,47);c.toBlob(b=>{if(b)add([new File([b],'sample.png',{type:'image/png'})]);},'image/png');};
sampleVideo.onclick=async()=>{if(location.search!=='?sample=1'||pick.disabled)return;try{const r=await fetch('/unified-1225/assets/care25-r1/sample.mp4',{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});if(!r.ok)throw Error();const b=await r.blob();if(b.type!=='video/mp4')throw Error();add([new File([b],'sample.mp4',{type:'video/mp4'})]);}catch{status.classList.remove('connected');status.textContent='시험용 동영상을 불러오지 못했습니다.';}};
sampleAudio.onclick=async()=>{if(location.search!=='?sample=1'||pick.disabled)return;try{const r=await fetch('/unified-1225/assets/care25-r1/sample.ogg',{redirect:'error',credentials:'omit'});if(!r.ok)throw Error();const b=await r.blob();add([new File([b],'sample.ogg',{type:'audio/ogg'})]);}catch{status.classList.remove('connected');status.textContent='음성 샘플을 열지 못했습니다.';}};
let voiceReview=null,voiceReviewEnabled=false,reviewedDraft=null;async function endVoice(cancel=false){
 const t=++micEpoch,rec=capture;capture=null;micOpening=false;
 if(voiceTimer!==null){clearInterval(voiceTimer);voiceTimer=null;}stopVoiceMeter();
 if(!rec||cancel){voiceFinishing=false;voiceTools.hidden=true;updateRecordingButton();rec?.cancel();return false;}
 voiceFinishing=true;updateRecordingButton();voiceTools.classList.add('finishing');voiceCaption.textContent='음성 첨부 준비 중';$('voice-stop').disabled=$('voice-cancel').disabled=true;
 const elapsed=Math.max(0,(performance.now()-voiceStarted)/1000);
 try{const file=await rec.stop();if(t!==micEpoch)return false;voiceLengths.set(file,elapsed);if(voiceReview&&voiceReviewEnabled){voiceReview.start(file);return false;}const before=chosen.length;add([file]);return chosen.length>before;}
 catch{if(t===micEpoch){status.classList.remove('connected');status.textContent='녹음이 저장되지 않았습니다.';}return false;}
 finally{$('voice-stop').disabled=$('voice-cancel').disabled=false;if(t===micEpoch){voiceFinishing=false;voiceTools.hidden=true;updateRecordingButton();}}
}
voiceToggle.onclick=async()=>{
 if(micOpening||voiceFinishing||pick.disabled)return;
 if(capture){await endVoice();return;}
 if(chosen.length>=10){status.classList.remove('connected');status.textContent='한 번에 선택할 수 있는 첨부 수를 넘었습니다.';return;}
 const t=++micEpoch;micOpening=true;updateRecordingButton();prepareVoiceMeter();
 try{const a=await startVoiceRecording({maxDurationMs:nowonCapacity?120000:60000});if(t!==micEpoch){a.cancel();return;}capture=a;startVoiceClock();startVoiceMeter(a.stream);a.finished.then(()=>{if(capture===a)void endVoice();},()=>{if(capture===a)void endVoice();});}
 catch(e){if(t===micEpoch){stopVoiceMeter();status.classList.remove('connected');status.textContent=e?.message||'마이크 권한을 확인해 주세요.';}}
 finally{if(t===micEpoch){micOpening=false;updateRecordingButton();}}
};
for(const id of ['guardian-voice-shortcut','owner-voice-shortcut']){
 $(id).onclick=()=>{
  if(voiceToggle.disabled)return;
  if(capture){$('voice-stop').focus();return;}
  voiceToggle.click();
 };
}
$('voice-stop').onclick=()=>void endVoice();
$('voice-cancel').onclick=()=>void endVoice(true);
window.addEventListener('pagehide',()=>void endVoice(true));
let token=guardianPopupToken(window)||location.hash.slice(1);
const incoming=new URL(location.href),pathTicket=/^\/enter\/([A-Za-z0-9_-]{24})\/?$/.exec(incoming.pathname),join=pathTicket?.[1]??incoming.searchParams.get('join');
if(join!==null){
 token='';
 incoming.searchParams.delete('join');
 incoming.hash='';
 try{
  if(/^[A-Za-z0-9_-]{24}$/.test(join)){
   const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('doctorpet-direct-v1:'+join));
   token=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
   incoming.hash=token;
  }
 }catch{}
 if(!pathTicket)history.replaceState(null,'',incoming.pathname+incoming.search+incoming.hash);
}
const eziBase='/'+encodeURIComponent('이지동물의료센터'), thisPath=incoming.pathname.replace(/\/$/,'');
const eziEntry=thisPath===eziBase+'/'+encodeURIComponent('대화')?'ezi-guardian':thisPath===eziBase+'/'+encodeURIComponent('원장')+'/'+encodeURIComponent('대화')?'ezi-owner':'';
const roomHome=$('room-home'); const gfQuery=guardianDesktopQuery(location),gfView=gfQuery?.get('view'),gfDesktopQuery='(hover: hover) and (pointer: fine)'; let gfDesktop=window.matchMedia(gfDesktopQuery); if(gfView==='inline'){try{if(['/unified-1225/care/welcome/','/25시동물병원/건강관리실','/25시동물병원/건강관리실/'].includes(decodeURI(window.parent.location.pathname)))gfDesktop=window.parent.matchMedia(gfDesktopQuery);}catch{}} const gfTools=$('guardian-top-tools'); const guardianResize=gfQuery&&gfView!=='popup'?(gfView==='inline'?connectGuardianInlineFloat({win:window,tools:gfTools,trigger:chatFullscreen,desktop:gfDesktop}):mountGuardianResize({win:window,shell:chatShell,trigger:chatFullscreen,desktop:gfDesktop})):null; mountEziGuardianDesktopTools({win:window,tools:gfTools,token,notify:fullscreenHint,desktop:gfDesktop,openChat:guardianResize?.open});
function updateRoomHome(role,clinic){
  if(['ezi','direct'].includes(clinic)&&role==='guardian'){
   const q=new URLSearchParams(location.search);
   const overview=new URLSearchParams({clinic:q.get('clinic')});
   overview.set('from','chat');
   if(window.top!==window){try{if(new URLSearchParams(window.parent.location.search).get('from')==='chat')overview.delete('from');}catch{}}
   roomHome.href='/unified-1225/care/welcome/?'+overview;
   const brandCareHome=$('iji-chat-care-home');if(brandCareHome)brandCareHome.href=roomHome.href;
   if(window.top!==window){roomHome.target='_top';}
   roomHome.hidden=false;
   return;
  }
 roomHome.hidden=true;roomHome.removeAttribute('href');
 if(clinic!=='ezi'||!['owner','guardian'].includes(role)||!codePattern.test(token))return;
 const home=eziBase+'/'+encodeURIComponent(role==='owner'?'원장':'보호자');
 roomHome.href=home+'#'+token;
 roomHome.hidden=false;
}
const label={owner:'닥터펫 동물병원',guardian:'보호자님'};
for(const [role,card] of [['guardian',$('hello')],['owner',ownerCard]]){
 const toggle=$(role+'-fold');
 toggle.onclick=()=>{
  const folded=card.dataset.folded!=='true';card.dataset.folded=String(folded);
  toggle.setAttribute('aria-expanded',String(!folded));toggle.textContent=folded?'펼치기':'접기';
 };
}
function applyClinic(clinic,clinicName){
 const management=new URLSearchParams(location.search).get('clinic');
 if(/^\d{18}$/.test(management||''))$('ezi-map').href='/unified-1225/clinic-homepage/?clinic='+management+'#contact';
 const ezi=clinic==='ezi';const name=ezi?'이지동물의료센터':typeof clinicName==='string'&&clinicName?clinicName:'닥터펫 동물병원';
 clinicBrand.dataset.clinic=ezi?'ezi':clinic==='direct'?'direct':'default';
 if(['ezi','direct'].includes(clinic)){const petButton=$('guardian-pet-card-open');petButton.textContent=petButton.dataset.chatLabel||'아이 정보 등록';}if(label.owner!==name){label.owner=name;$('chatTitle').textContent=name;if(!document.querySelector('title[data-shortcut-title]'))document.title=name+' | 24시 건강관리실';}
 $('ezi-visit').hidden=$('ezi-intake').hidden=!ezi;
}
$('ezi-intake').onclick=()=>{if(!field.disabled){field.placeholder='언제부터 어떤 증상이 있는지 적어주세요';field.focus({preventScroll:true});}};
const codePattern=/^[a-f0-9]{64}$/;
const petCard=$('guardian-pet-card'),petCardButton=$('guardian-pet-card-open');const firstPetGate=makeFirstPetGate({button:$('iji-first-pet-open'),prompt:$('iji-first-pet-prompt'),dialog:petCard,guide:$('guardian-pet-first-guide'),title:$('pet-reg-title'),openCard:()=>petCardButton.onclick()});
let showLocalPets=null,canOpenPetCard=false,sendPetToRoom=null,mirrorPetToOwner=null,getRoomPets=null,getSharedGuardianPets=null;
function setGuardianPetAccess(isGuardian){if(!isGuardian)firstPetGate.reset();
 const activated=isGuardian===true&&!canOpenPetCard;
 canOpenPetCard=isGuardian===true;petCardButton.hidden=!canOpenPetCard;
 if(activated){makeLocalPets();void showLocalPets?.();}
 if(canOpenPetCard)void showLocalPets?.flush();
 if(!canOpenPetCard){showLocalPets?.suspend();if(petCard.open)petCard.close();}
}
function makeLocalPets(){
 showLocalPets??=mountLocalPets({getFragment:()=>canOpenPetCard?'#'+token:'!',
  compact:true,autoChat:false,readShared:()=>getSharedGuardianPets?.(),onMirror:card=>mirrorPetToOwner?.(card)});
}
$('guardian-pet-card-close').onclick=()=>petCard.close();
petCardButton.onclick=()=>{
 if(!canOpenPetCard||!codePattern.test(token))return;
 makeLocalPets();
 if(!petCard.open)petCard.showModal();
 void showLocalPets?.refreshShared();
 void showLocalPets?.flush(true);
};

function guardianDisplayName(name){
 const pet=typeof name==='string'?name.trim():'';
 if(!pet)return '보호자님';
 return pet.endsWith('보호자님')?pet:pet+' 보호자님';
}
function chatSenderName(room,senderRole){
 if(!['ezi','direct'].includes(room.clinic))return label[senderRole];
 return senderRole==='guardian'?guardianDisplayName(room.registeredPetName):label.owner+' 원장님';
}
function syncEziGuardianGreeting(name){
 const greeting=$('guardian-welcome-address'),text=guardianDisplayName(name)+', 안녕하세요';
 if(greeting.textContent!==text)greeting.textContent=text;
}
function showEziChatAddress(role,clinic){
 const guardianRoom=role==='guardian'&&['ezi','direct'].includes(clinic);
 $('hello').toggleAttribute('data-ezi-guardian-room',guardianRoom);
 const title=$('chatTitle'),text=guardianRoom?label.owner+' 원장님':label.owner;
 if(title.textContent!==text)title.textContent=text;
 if(!guardianRoom)syncEziGuardianGreeting('');
}
function guardianClinicGreeting(){
 return '안녕하세요, '+label.owner+'입니다. 아이가 언제부터 어떤 모습인지 알려주세요.\n야간에는 바로 답변드리기 어려워요. 문의를 확인하는 대로 답변드릴게요.';
}
const petPreview=$('owner-pet-preview'),petPreviewOpen=$('owner-pet-preview-open');
const petSearch=$('pet-preview-search'),petResults=$('pet-preview-results'),petEmpty=$('pet-preview-empty');
const directRegistrationCards=installRegistrationPetCards({list,nearBottom:nearEnd,keepBottom:stickToBottom});const roomPetSpecies={dog:'강아지',cat:'고양이'},roomPetSex={male:'수컷',female:'암컷',unknown:'잘 모름'};
const roomPetNeuter={yes:'했어요',no:'안 했어요',unknown:'잘 모름'};
let ownerPetLoading=false,ownerPetStamp=0,lastOwnerPets=null;
function filterPetPreview(){
 const q=petSearch.value.toLocaleLowerCase('ko-KR').replace(/[\s-]+/g,'');
 const cards=[...petResults.children];let any=false;
 for(const card of cards){card.hidden=!card.dataset.search.includes(q);any||=!card.hidden;}
 if(!ownerPetLoading&&lastOwnerPets!==null){petEmpty.textContent=q?'일치하는 아이가 없어요.':'이 방에 저장된 아이 정보가 아직 없어요.';petEmpty.hidden=any;}
}
function renderRoomPets(rows){
 petResults.replaceChildren(...rows.map(p=>{
  const card=document.createElement('li'),heading=document.createElement('strong'),detail=document.createElement('p');
  const species=roomPetSpecies[p.species]??'';
  heading.textContent=[p.name,species].filter(Boolean).join(' · ');
  card.dataset.search=[p.name,species,p.breed].join(' ').toLocaleLowerCase('ko-KR').replace(/[\s-]+/g,'');
  detail.textContent=[p.breed,p.age!==''?p.age+'살':'',roomPetSex[p.sex],roomPetNeuter[p.neuter]?'중성화 '+roomPetNeuter[p.neuter]:'',p.weight!==''?p.weight+'kg':''].filter(Boolean).join(' · ');
  card.append(heading);if(detail.textContent)card.append(detail);return card;
 }));
}
async function refreshRoomPets(){
 if(ownerPetLoading||!petPreview.open||petPreviewOpen.hidden||!getRoomPets)return;
 const stamp=++ownerPetStamp;ownerPetLoading=true;
 if(lastOwnerPets===null){petEmpty.textContent='아이 정보를 불러오는 중이에요.';petEmpty.hidden=false;}
 try{
  const rows=await getRoomPets();if(stamp!==ownerPetStamp||!petPreview.open||petPreviewOpen.hidden)return;
  if(!Array.isArray(rows)||rows.length>30||rows.some(p=>!p||!['id','name','species','breed','age','sex','neuter','weight'].every(k=>typeof p[k]==='string')))throw Error();
  const key=JSON.stringify(rows);if(lastOwnerPets!==key){renderRoomPets(rows);lastOwnerPets=key;}
  ownerPetLoading=false;filterPetPreview();
 }catch{if(stamp===ownerPetStamp){lastOwnerPets=null;petResults.replaceChildren();petEmpty.textContent='아이 정보를 불러오지 못했어요. 잠시 뒤 다시 확인해 주세요.';petEmpty.hidden=false;}}
 finally{if(stamp===ownerPetStamp)ownerPetLoading=false;}
}
petSearch.oninput=filterPetPreview;
petPreviewOpen.onclick=()=>{
 if(petPreviewOpen.hidden||petPreview.open)return;
 petSearch.value='';petPreview.showModal();
 void refreshRoomPets();
};
$('owner-pet-preview-close').onclick=()=>petPreview.close();
petPreview.addEventListener('close',()=>{ownerPetStamp++;ownerPetLoading=false;lastOwnerPets=null;petResults.replaceChildren();});
function showRoomGreeting(role,clinic){
 showEziChatAddress(role,clinic);
 setDictationRole(role,clinic);
 updateRoomHome(role,clinic);
 const guide=$('room-greeting');
 guide.dataset.roomRole=role==='owner'||role==='guardian'?role:'';
 dict.dataset.guardian=String(role==='guardian');
 if(role==='owner'&&field.placeholder==='메시지 입력')field.placeholder='보호자에게 답변을 남겨 주세요';
 if(role==='guardian'&&field.placeholder==='메시지 입력')field.placeholder='동물병원에 문의를 남겨 주세요';
 guide.hidden=role!=='owner'&&role!=='guardian';
 $('room-greeting-guardian').hidden=role!=='guardian';
 $('guardian-greeting-emergency').hidden=role!=='guardian';
 $('room-greeting-owner').hidden=role!=='owner';
 petPreviewOpen.hidden=role!=='owner'||clinic!=='ezi';
 if(petPreviewOpen.hidden&&petPreview.open)petPreview.close();
 if(guide.hidden)return;
 const wording=role==='guardian'?(['ezi','direct'].includes(clinic)&&$('guardian-pet-card-open').dataset.firstReady!=='1'?'병원에서 아이 상태를 파악할 수 있도록, 문의 전에 아이 정보를 먼저 등록해 주세요.':'편하게 문의를 남겨 주세요.'):'보호자 문의와 답변을 여기서 확인하세요.';
 if($('room-greeting-text').textContent!==wording)$('room-greeting-text').textContent=wording;
}
function requestInvite(message){clearGuardianPcCode();syncVerifiedGuardianSession({allowed:false});voiceReview?.clear();voiceReviewEnabled=false;reviewedDraft=null;resetDirectConversationCopy();directRegistrationCards.clear();
 setVoiceIntakeAccess(null);
 setGuardianPetAccess(false);
 placeClinicHeader(null);
 syncKakaoWide(null);syncGuardianWide(null);showRoomGreeting(null);
 const assist=$('owner-assist');
 if(assist){assist.open=false;for(const entry of assist.querySelectorAll('input,textarea'))entry.value='';$('owner-assist-status').textContent='';}
 status.classList.remove('connected');status.textContent=message;list.replaceChildren();if(viewer.open)dismissPhoto();clearMedia();form.hidden=true;chatFullscreen.hidden=true;$('hello').hidden=true;ownerCard.hidden=true;
}
const dict=$('review-dictate'),roll=$('review-roll'),listen=$('review-listening'),warning=$('review-warning'),rollLabel=$('review-label');
const ownerReplyRecord=$('owner-reply-record');
ownerReplyRecord.onclick=()=>{if(!ownerReplyRecord.hidden)voiceToggle.click();};
const speechFrame=$('review-edit-frame'),speechActions=$('review-edit-actions'),speechClose=$('review-close');
let retained=false,speechLocked=false,fieldSeed=null,editingSpeech=false;
async function transcribeVoiceFile(file,{signal}={}){
 const response=await fetch('/api/voice/transcribe',{method:'POST',body:file,signal,
  headers:{'Content-Type':file.type||'application/octet-stream',Authorization:'Bearer '+token,...(eziEntry?{'X-DP-Entry':eziEntry}:{})},
  credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
 let result;try{result=await response.json();}catch{throw Error('글로 바꾸는 응답을 확인하지 못했어요. 같은 음성으로 다시 시도해 주세요.');}
 if(!response.ok)throw Error(result.message||'음성을 글로 바꾸지 못했어요. 같은 음성으로 다시 시도해 주세요.');
 if(typeof result.text!=='string'||!result.text.trim())throw Error('말소리를 찾지 못했어요. 다시 말씀해 주세요.');
 return result.text;
}
const speechLimit=()=>600-(300-field.maxLength);
function setDictationRole(role,clinic){
 const careRoom=['ezi','direct'].includes(clinic);
 const guardianRecording=careRoom&&role==='guardian',ownerRecording=careRoom&&role==='owner';
 dict.disabled=!role||guardianRecording||ownerRecording;
 rollLabel.textContent=role==='guardian'?'원장님께 아이 상태를 말해 주세요':'보호자에게 보낼 답변을 말해 주세요';
 const classes=document.body.classList,wasGuardian=classes.contains('ezi-recording-composer');
 if(guardianRecording===wasGuardian&&ownerRecording===classes.contains('ezi-owner-recording-composer'))return;
 classes.toggle('ezi-recording-composer',guardianRecording);
 classes.toggle('ezi-owner-recording-composer',ownerRecording);
 ownerReplyRecord.hidden=!ownerRecording;
 $('review-speech').setAttribute('aria-label',ownerRecording?'음성 답변':guardianRecording?'음성 문의':'말로 쓰기');
 if(guardianRecording){
  dict.before(voiceToggle);
  voiceToggle.setAttribute('aria-controls','voice-tools');
 }else if(wasGuardian){
  send.before(voiceToggle);
  voiceToggle.removeAttribute('aria-controls');
  voiceToggle.setAttribute('aria-label','음성 녹음');
 }
 updateRecordingButton();
}
function updateRecordingButton(){
 const owner=document.body.classList.contains('ezi-owner-recording-composer');
 if(!owner&&!document.body.classList.contains('ezi-recording-composer'))return;
 const text=voiceFinishing?'녹음 준비 중…':capture?'녹음 완료':micOpening?'마이크 연결 중…':owner?'보호자님께 음성으로 답하기':'원장님께 음성으로 묻기';
 if(owner){
  $('owner-reply-label').textContent=text;
  ownerReplyRecord.disabled=voiceToggle.disabled||micOpening||voiceFinishing;
 }else{
  $('voice-toggle-label').textContent=text;
  voiceToggle.setAttribute('aria-label',text);
 }
}
const showRoll=on=>{roll.hidden=rollLabel.hidden=speechFrame.hidden=speechActions.hidden=!on;};
const tooLong=()=>roll.value.length>speechLimit();
const limitWarning=()=>{warning.hidden=false;warning.textContent='보낼 수 있는 글자 수('+speechLimit().toLocaleString('ko-KR')+'자)를 넘었어요. 전체 초안은 남아 있습니다. 줄인 뒤 보내 주세요.';};
function updateSpeechActions(listening=false){
 roll.readOnly=listening||speechLocked;
 speechClose.disabled=speechLocked;
 updateRecordingButton();
}
const dictation=attachDictation({button:dict,draft:roll,transcribe:transcribeVoiceFile,kakaoSingleSession:kakaoAndroid,onProblem:text=>{warning.hidden=false;warning.textContent=text;},hint:text=>{status.textContent=text+(!openAIVoiceEnabled&&dictation.active()?' · 브라우저 음성 제공자가 처리할 수 있습니다.':'');},
 isRecording:()=>Boolean(capture||micOpening||voiceFinishing||field.disabled||field.readOnly||speechLocked),
 setBusy:on=>{
  field.readOnly=on;
  if(!on){
   retained=true;showRoll(true);
   if(tooLong()&&!roll.hidden)limitWarning();
  }
  updateSpeechActions(on);
 },
 onText:()=>{if(!editingSpeech)roll.scrollTop=roll.scrollHeight;},
 onActivity:s=>{
  listen.hidden=s==='off'||s==='opening';
  $('review-listening-label').textContent=s==='transcribing'?'글로 바꾸는 중…':'듣고 있어요';
  if(s!=='off'){showRoll(true);roll.scrollTop=roll.scrollHeight;}
  if(!openAIVoiceEnabled){
   if(s!=='off')dict.textContent=s==='opening'?'연결 중…':'멈추기';
   else queueMicrotask(()=>{if(!dictation.active())dict.textContent=roll.hidden?'말로 쓰기':'이어서 말하기';});
  }
 }
});
dict.addEventListener('click',e=>{
 if(dictation.active())return;
 if(speechLocked){e.stopImmediatePropagation();return;}
 warning.hidden=true;
 if(!retained){fieldSeed=field.value;roll.value=field.value;}
},true);
speechClose.onclick=()=>{
 if(speechLocked)return;
 resetSpeechAfterSend();
 dict.focus();
};
function beginSpeechEditing(){
 if(speechLocked||roll.hidden||!dictation.active())return;
 // Complete the current speech before editing; do not discard its pending transcript.
 if(openAIVoiceEnabled)dictation.stop();
 else{editingSpeech=true;try{dictation.dispose();}finally{editingSpeech=false;}}
}
roll.addEventListener('pointerdown',beginSpeechEditing);
roll.addEventListener('focus',beginSpeechEditing);
roll.addEventListener('input',()=>{if(tooLong())limitWarning();else warning.hidden=true;updateSpeechActions();});
$('form').addEventListener('submit',e=>{if(dictation.active()||!roll.hidden&&!capture&&tooLong()){if(!dictation.active())limitWarning();e.preventDefault();e.stopImmediatePropagation();}},true);
function resetSpeechAfterSend(){
 dictation.cancel();
 retained=false;fieldSeed=null;roll.value='';showRoll(false);warning.hidden=true;listen.hidden=true;
 dict.textContent='말로 쓰기';dict.setAttribute('aria-pressed','false');updateSpeechActions();
}
window.addEventListener('pagehide',()=>dictation.dispose());

if(!codePattern.test(token))requestInvite('받은 대화 링크 전체를 열어 주세요. 주소가 잘렸다면 링크를 복사해 브라우저 주소창에 붙여넣어 주세요.');
else{
 let petReady=false,firstDirectCard=false,refreshAfterPetSave=false;let role=null,busy=false,polling=false,pending=null,last=null,epoch=0,selectedTopic='',selectedPet='';
 let readingVoice=false;const voiceText=new Map();
 const topicBar=$('symptom-topics'), topicStatus=$('composer-topic'), topicStatusLabel=$('composer-topic-label'), topicMore=$('topic-more');
 const topicButtons=[...topicBar.querySelectorAll('[data-topic]')],petButtons=[...topicBar.querySelectorAll('[data-pet]')];
 const guardianExamples=new Map(Object.entries({
  '피부·귀':'아이 피부나 귀 상태가 걱정돼요. 사진을 남기면 확인해 주실 수 있을까요?',
  '다리·관절':'아이의 걸음걸이가 평소와 달라요. 어떤 모습을 찍어서 보내면 될까요?',
  '구토·설사':'아이 상태를 문의드려요. 언제부터인지와 횟수 외에 어떤 점을 알려드리면 될까요?',
  '노령견 상담':'나이 든 아이의 건강 관리를 상담하고 싶어요. 상담 전에 어떤 정보를 준비하면 될까요?',
  '눈':'아이 눈 상태가 평소와 달라 보여요. 사진을 남기면 확인해 주실 수 있을까요?',
  '기침·호흡':'아이의 평소와 다른 모습을 문의드려요. 상담할 때 어떤 내용을 알려드리면 될까요?',
  '식욕·체중':'아이의 식사량이나 체중 변화에 대해 문의드려요. 어떤 기록을 보내면 될까요?',
  '배뇨':'아이의 소변 상태에 대해 문의드려요. 어떤 변화부터 알려드리면 될까요?',
  '치아·입':'아이의 치아와 입 상태가 걱정돼요. 진료 상담을 받을 수 있을까요?',
  '상처':'아이의 상처에 대해 문의드려요. 병원에 연락할 때 어떤 내용을 먼저 말씀드리면 될까요?',
  '예방접종':'예방접종 일정을 문의드려요. 기존 접종 기록을 보내드리면 될까요?',
  '그 외 문의':'아이에 대해 문의드리고 싶어요. 어떤 정보를 함께 남기면 도움이 될까요?'
 }));
 const questionHelp=$('guardian-question-help'),questionTitle=$('guardian-question-title'),
 questionPreview=$('guardian-question-preview'),questionStatus=$('guardian-question-status'),questionInsert=$('guardian-question-insert');
 function refreshGuardianExample(topic,label){
  const example=guardianExamples.get(topic)||'';
  questionHelp.hidden=!example;
  questionTitle.textContent=label?'빠른 문의 · '+label:'빠른 문의';
  questionPreview.textContent=example;
  questionStatus.textContent='';
 }
 let appliedPreset=null,composingPresetDraft=false;
 field.addEventListener('compositionstart',()=>{composingPresetDraft=true;});
 field.addEventListener('compositionend',()=>{composingPresetDraft=false;});
 field.addEventListener('input',event=>{
  appliedPreset=null;
  delete field.dataset.presetReady;
  if(role==='guardian'&&!event.isComposing&&!composingPresetDraft&&!field.value.trim()&&composedTopic())setTopic('','');
 });
 function hasUntouchedPreset(){return appliedPreset!==null&&field.value===appliedPreset;}
 function putPreset(content){
  if(composingPresetDraft||busy||send.disabled||field.disabled||field.readOnly||capture||micOpening||voiceFinishing)return 'busy';
  const next=content?.trim();
  if(!next)return 'empty';
  if(field.value.trim()&&!hasUntouchedPreset())return 'edited';
  if(next.length>field.maxLength)return 'long';
  if(field.value!==next)field.value=next;
  appliedPreset=next;
  field.dataset.presetReady='true';
  // Position the caret for when the user taps to edit; do not focus or summon the mobile keyboard.
  field.setSelectionRange(next.length,next.length);
  return 'ok';
 }
 function presetHint(result){
  return ({edited:'직접 쓰거나 고친 글은 그대로 뒀어요.',long:'이 예시가 입력칸에 들어가기에는 길어요.',busy:'입력이나 녹음이 끝난 뒤 다시 눌러 주세요.'})[result]||'';
 }
 function keepComposingOnTap(button){
  button.addEventListener('pointerdown',event=>{if(composingPresetDraft)event.preventDefault();});
 }
 const insertGuardianExample=()=>{
  if(role!=='guardian'||questionHelp.hidden)return;
  const result=putPreset(guardianExamples.get(selectedTopic));
  questionStatus.textContent=result==='ok'?'입력칸에 넣었어요. 고치려면 아래 입력칸을 눌러 주세요.':presetHint(result);
 };
 for(const b of [questionInsert,questionPreview]){
  b.onclick=insertGuardianExample;
  keepComposingOnTap(b);
 }
 const composedTopic=()=>[selectedPet,selectedTopic].filter(Boolean).join(' / ');
 const reviewDialog=$('nowon-voice-review');
 if(reviewDialog)voiceReview=makeGuardianRecordingReview({dialog:reviewDialog,
  transcribe:async(file,signal)=>{
   const r=await fetch(carePath('/api/voice-preview'),{method:'POST',body:file,signal,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',headers:{authorization:'Bearer '+token,'content-type':file.type}});
   if(!r.ok)throw Error('VOICE_PREVIEW');
   return (await r.json()).text;
  },
  limit:()=>1000,
  onSend:(file,value)=>{
   if(!voiceReviewEnabled||!role||busy||send.disabled||!roll.hidden||pickingPhotos||chosen.length>=10)return false;
   const before=chosen.length;add([file]);if(chosen.length===before)return false;
   reviewedDraft=value?{reviewedVoiceText:value,reviewedVoiceMediaId:chosen[before].id}:null;
   form.requestSubmit();return true;
  }});
 window.addEventListener('pagehide',()=>voiceReview?.clear());
 const topicPrefix=topic=>topic?'[문의 주제: '+topic+']':'';
 function setTopic(topic,pet=selectedPet){
  selectedPet=pet;selectedTopic=topic;
  const label=composedTopic();
  refreshGuardianExample(topic,label);
  topicStatus.hidden=!label;topicStatusLabel.textContent=label;topicStatus.title=label?'문의 태그 지우기: '+label:'';topicStatus.setAttribute('aria-label',topicStatus.title);
  field.placeholder=label?'이어서 입력':role==='owner'?'보호자에게 답변을 남겨 주세요':role==='guardian'?'동물병원에 문의를 남겨 주세요':'메시지 입력';
  field.maxLength=(nowonCapacity?1000:300)-(label?topicPrefix(label).length+1:0);
  for(const b of topicButtons)b.setAttribute('aria-pressed',String(b.dataset.topic===topic));
  for(const b of petButtons)b.setAttribute('aria-pressed',String(b.dataset.pet===pet));
 }
 topicStatus.onclick=()=>{
  if(role==='guardian'&&!busy&&!composingPresetDraft)setTopic('','');
 };
 keepComposingOnTap(topicStatus);
 for(const b of petButtons)b.onclick=()=>{
  if(role==='guardian'&&!busy&&!send.disabled&&!composingPresetDraft)setTopic(selectedTopic,selectedPet===b.dataset.pet?'':b.dataset.pet);
 };
 for(const b of [...topicButtons,...petButtons])keepComposingOnTap(b);
 for(const b of topicButtons)b.onclick=()=>{
  if(role!=='guardian'||busy||send.disabled||composingPresetDraft)return;
  const picked=selectedTopic===b.dataset.topic?'':b.dataset.topic;
  setTopic(picked);
  if(picked)insertGuardianExample();
 };
 topicMore.onclick=()=>{const extra=$('extra-topics');extra.hidden=!extra.hidden;topicMore.setAttribute('aria-expanded',String(!extra.hidden));topicMore.textContent=extra.hidden?'더 보기':'접기';};
 function writeOwnerReply(content){
  if(role!=='owner'||busy||field.disabled||field.readOnly||capture||micOpening||voiceFinishing||typeof content!=='string')return;
  const clean=content.replace(/\s+/g,' ').trim();
  if(!clean)return;
  const joined=[field.value.trim(),clean].filter(Boolean).join(' ');
  if(joined.length>field.maxLength)return false;
  field.value=joined;field.focus({preventScroll:true});field.setSelectionRange(joined.length,joined.length);
  return true;
 }
 const quickMore=$('quick-more-toggle'),quickOptions=$('quick-more-options');
 function setQuickMore(open){
  quickMore.setAttribute('aria-expanded',String(open));
  quickOptions.hidden=!open;
  quickMore.textContent=open?'접기':'더 보기';
 }
 quickMore.onclick=()=>setQuickMore(quickOptions.hidden);
 const quickPreview=$('owner-reply-preview'),quickExample=$('owner-reply-example'),quickFeedback=$('owner-reply-feedback');
 const quickButtons=[...$('owner-quick').querySelectorAll('[data-reply]')];
 let pickedReply=null;
 function selectReply(button){
  pickedReply=button;
  quickPreview.hidden=!button;
  quickExample.textContent=button?.dataset.reply||'';
  quickFeedback.textContent='';
  for(const b of quickButtons)b.setAttribute('aria-pressed',String(b===button));
 }
 for(const b of quickButtons){
  b.setAttribute('aria-pressed','false');
  b.setAttribute('aria-controls','owner-reply-preview');
  keepComposingOnTap(b);
  b.onclick=()=>{
   if(role!=='owner'||ownerCard.hidden||composingPresetDraft)return;
   selectReply(b);
   if(!quickOptions.hidden)setQuickMore(false);
   insertOwnerExample();
   if(quickOptions.contains(b))quickExample.focus({preventScroll:true});
  };
 }
 $('owner-reply-cancel').onclick=()=>{
  const previous=pickedReply;
  selectReply(null);
  (previous&&(!quickOptions.hidden||!quickOptions.contains(previous))?previous:quickMore).focus({preventScroll:true});
 };
 const insertOwnerExample=()=>{
  if(role!=='owner'||!pickedReply||ownerCard.hidden||quickPreview.hidden)return;
  const result=putPreset(pickedReply.dataset.reply);
  quickFeedback.textContent=result==='ok'?'입력칸에 넣었어요. 아직 보내지 않았어요.':presetHint(result);
 };
 const startGuide=$('room-guide');
 function openRoomGuide(who){
  if(role!==who||startGuide.open)return;
  for(const section of startGuide.querySelectorAll('[data-guide-role]'))section.hidden=section.dataset.guideRole!==who;
  $('room-guide-heading').textContent=who==='owner'?'원장님 이용 안내':'보호자 문의 방법';
  if(who==='guardian')$('guardian-clinic-greeting').textContent=guardianClinicGreeting();
  startGuide.showModal();
 }
 for(const who of ['owner','guardian'])$(who+'-room-guide').onclick=()=>openRoomGuide(who);
 $('room-guide-close').onclick=()=>startGuide.close();
 for(const b of [$('owner-reply-insert'),quickExample]){
  b.onclick=insertOwnerExample;
  keepComposingOnTap(b);
 }

 const assist=$('owner-assist'),assistDraft=$('owner-assist-draft'),assistInsert=$('owner-assist-insert'),assistHint=$('owner-assist-status');
 let sampleDraftStarted=false;
 assist.addEventListener('toggle',()=>{
  if(role!=='owner'||ownerCard.hidden||!assist.open||sampleDraftStarted)return;
  sampleDraftStarted=true;
  assistDraft.value='어제부터 식욕이 줄었군요. 마지막으로 밥을 먹은 시간과 오늘 방문을 원하시는 시간대를 알려주시면, 진료가 가능한지 확인해 드릴게요.';
 });
 assistInsert.onclick=()=>{
  if(role!=='owner'||busy||field.disabled||ownerCard.hidden)return;
  const text=assistDraft.value.trim();
  if(!text){assistHint.textContent='답장 초안을 먼저 적어주세요.';return;}
  if(field.value.trim()){assistHint.textContent='채팅 입력칸에 이미 글이 있어요. 초안은 그대로예요.';return;}
  if(text.length>field.maxLength){assistHint.textContent='초안을 조금 줄인 뒤 적용해 주세요.';return;}
  field.value=text;
  status.textContent='초안을 입력칸에 넣었어요. 아직 보내지 않았어요.';
  assist.open=false;
  field.focus({preventScroll:true});field.setSelectionRange(text.length,text.length);
 };

 const menu=$('withdraw-menu'),wdCancel=$('withdraw-cancel'),wdConfirm=$('withdraw-confirm'),wdStatus=$('withdraw-status');
 let withdrawId=null,viewedId=null,currentMedia=new Set();
 wdCancel.onclick=()=>menu.close();
 wdConfirm.onclick=async()=>{
  const id=withdrawId;if(!id||wdConfirm.disabled)return;
  wdConfirm.disabled=wdCancel.disabled=true;wdStatus.textContent='삭제 중…';
  try{
   const r=await requestFor('/api/messages?id='+encodeURIComponent(id),{method:'DELETE'});if(!r.ok)throw Error();
   menu.close();epoch++;void poll();
  }catch{wdStatus.textContent='삭제를 확인하지 못했습니다. 다시 시도해 주세요.';}
  finally{wdConfirm.disabled=wdCancel.disabled=false;}
 };
 function addWithdrawal(article,id,hasMedia){
  let press=null,x=0,y=0,suppressUntil=0;
  const cancel=()=>{if(press!==null)clearTimeout(press);press=null;};
  const open=()=>{if(!article.isConnected||viewer.open||menu.open)return;suppressUntil=Date.now()+850;withdrawId=id;wdStatus.textContent='';$('withdraw-title').textContent=hasMedia?'이 메시지와 첨부를 양쪽 대화에서 삭제할까요?':'이 메시지를 양쪽 대화에서 삭제할까요?';menu.showModal();};
  article.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button!==0||e.target.closest?.('.media-remove'))return;x=e.clientX;y=e.clientY;cancel();press=setTimeout(open,550);});
  article.addEventListener('pointermove',e=>{if(Math.hypot(e.clientX-x,e.clientY-y)>10)cancel();});
  for(const event of ['pointerup','pointercancel','pointerleave'])article.addEventListener(event,cancel);
  article.addEventListener('contextmenu',e=>{e.preventDefault();cancel();open();});
  article.addEventListener('click',e=>{if(Date.now()<suppressUntil&&!e.target.closest?.('.media-remove')){e.preventDefault();e.stopImmediatePropagation();}},true);
  article.tabIndex=0;article.setAttribute('aria-label','내 메시지 · 삭제 메뉴는 길게 누르거나 Shift+F10');
  article.addEventListener('keydown',e=>{if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){e.preventDefault();open();}});return open;
 }
 const requestFor=(path,options={})=>fetch(carePath(path),{...options,headers:{...options.headers,...(eziEntry?{'X-DP-Entry':eziEntry}:{}),Authorization:'Bearer '+token},credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
 const request=options=>requestFor('/api/messages',options);
 mirrorPetToOwner=async card=>{
  if(!canOpenPetCard||!['ezi','direct'].includes(clinicBrand.dataset.clinic))return false;
  const remove=card.remove===true;
  const response=await requestFor('/api/pet-cards',{method:remove?'DELETE':'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(remove?{id:card.id}:card)});
  if(!response.ok)return false;
  const d=await response.json();const saved=d?.ok===true&&d.id===card.id&&(remove||d.revision===card.revision);if(saved)void directRegistrationCards.refresh(getSharedGuardianPets,{immediate:true});if(saved&&!petReady){if(polling)refreshAfterPetSave=true;else void poll();}return saved;
 };
 getSharedGuardianPets=async()=>{
  if(!canOpenPetCard||!['ezi','direct'].includes(clinicBrand.dataset.clinic))throw Error();
  const r=await requestFor('/api/pet-cards');if(!r.ok)throw Error();
  const data=await r.json();return Array.isArray(data.pets)?data.pets.map(p=>({...p,registeredAt:data.registeredAt?.[p.id]||0})):data.pets;
 };
 getRoomPets=async()=>{
  if(role!=='owner'||petPreviewOpen.hidden)throw Error();
  const r=await requestFor('/api/pet-cards');if(!r.ok)throw Error();
  const data=await r.json();return Array.isArray(data.pets)?data.pets.map(p=>({...p,registeredAt:data.registeredAt?.[p.id]||0})):data.pets;
 };
 const sentPetCards=new Set();
 sendPetToRoom=async({id,text})=>{
  if(role!=='guardian'||!canOpenPetCard||!['ezi','direct'].includes(clinicBrand.dataset.clinic))return false;
  if(sentPetCards.has(id))return true;
  const response=await request({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,text})});
  if(!response.ok)return false;
  const d=await response.json();
  if(d?.message?.id!==id||d.message.role!=='guardian'||d.message.text!==text)return false;
  sentPetCards.add(id);void poll();return true;
 };
 function confirmSent(attempt){
  if(pending!==attempt)return;
  const sent=new Set(attempt.attachments||[]);
  for(const x of chosen)if(sent.has(x.id))URL.revokeObjectURL(x.url);
  chosen=chosen.filter(x=>!sent.has(x.id));if(reviewedDraft&&sent.has(reviewedDraft.reviewedVoiceMediaId))reviewedDraft=null;
  if(attempt.fromSpeech){
   if(roll.value.trim()===attempt.sourceText){
    if(field.value===fieldSeed){field.value='';appliedPreset=null;delete field.dataset.presetReady;}
    resetSpeechAfterSend();
   }
  }else if(field.value.trim()===attempt.sourceText){field.value='';appliedPreset=null;delete field.dataset.presetReady;}
  if(composedTopic()===attempt.topic)setTopic('','');
  files.value='';photoNotice.hidden=true;photoNotice.textContent='';redraw();pending=null;wantsBottom=true;stickToBottom();
  status.classList.add('connected');status.textContent='보냈습니다.';
 }
 function uploadMedia(x,index,total){
  return new Promise((resolve,reject)=>{
   const req=new XMLHttpRequest();req.open('POST',carePath('/api/media'));req.timeout=300000;
   req.setRequestHeader('Authorization','Bearer '+token);
   req.setRequestHeader('Content-Type',x.file.type);req.setRequestHeader('X-Media-Bytes',String(x.file.size));req.setRequestHeader('X-Media-Id',x.id);
   const prefix='첨부 '+index+'/'+total+' · ';
   req.upload.onprogress=e=>{if(e.lengthComputable)status.textContent=prefix+Math.min(99,Math.floor(100*e.loaded/e.total))+'% 전송 중';};
   req.upload.onload=()=>{status.textContent=prefix+'서버에 저장 중…';};
   req.onload=()=>{
    if(req.status>=200&&req.status<300){resolve();return;}
    let error='';try{error=JSON.parse(req.responseText).error;}catch{}
    const explanations={MEDIA_LIMIT:'대화방 저장 한도에 도달했습니다.',MEDIA_BUSY:'서버가 다른 첨부를 처리 중입니다. 잠시 뒤 다시 보내 주세요.',BODY_TOO_LARGE:'파일 크기 한도를 넘었습니다.',MEDIA_TYPE_MISMATCH:prefix+'형식을 확인할 수 없어요. 이 첨부를 빼고 다시 보내거나, 사진이면 JPG·PNG로 저장해서 골라 주세요.'};
    reject(new Error(explanations[error]||''));
   };
   req.onerror=req.ontimeout=req.onabort=()=>reject(new Error(''));req.send(x.file);
  });
 }
 function getMedia(a,guardAudioLoad=false){
  if(loadedMedia.has(a.id))return loadedMedia.get(a.id);
  const result=(async()=>{
   const r=await requestFor('/api/media/'+encodeURIComponent(a.id),(guardAudioLoad||a.type.startsWith('image/'))&&typeof AbortSignal.timeout==='function'?{signal:AbortSignal.timeout(45000)}:{});
   if(!r.ok)throw Error();
   const blob=await r.blob();if(blob.type!==a.type||!loadedMedia.has(a.id))throw Error();
   const url=URL.createObjectURL(blob);shown.add(url);if(a.type.startsWith('image/'))stillBlobs.set(url,blob);return url;
  })().catch(e=>{if(loadedMedia.get(a.id)===result)loadedMedia.delete(a.id);throw e;});
  loadedMedia.set(a.id,result);return result;
 }
 function attachmentCard(kind,role,action){
  const isOwner=role==='owner',isVideo=kind==='video';
  const name=isVideo?(isOwner?'동물병원 안내 영상':'보호자 영상'):(isOwner?'원장님 말씀':'보호자 음성');
  const sender=isOwner?'동물병원 답변':'반려동물 상태 문의';
  const head=document.createElement('span');head.className='attachment-card-head';
  const glyph=document.createElement('span');glyph.className='attachment-glyph';glyph.setAttribute('aria-hidden','true');glyph.textContent=kind==='video'?'▶':'♪';
  const copy=document.createElement('span');copy.className='attachment-copy';
  const title=document.createElement('strong');title.textContent=name;
  const line=document.createElement('small');line.textContent=sender;
  copy.append(title);if(kind!=='audio')copy.append(line);
  const cta=document.createElement('span');cta.className='attachment-cta';cta.textContent=action;
  head.append(glyph,copy,cta);return {head,cta,name};
 }
 function renderPhoto(slot,a,images){
  if(!slot.isConnected)return;
  slot.className='attachment-photo photo-loading';
  const note=document.createElement('span');note.textContent='사진 불러오는 중…';slot.replaceChildren(note);
  void (async()=>{
   const request=getMedia(a);
   let url;
   try{
    url=await request;if(!slot.isConnected)return;
    const tile=media(url,a.type),img=tile.querySelector('img');
    if(typeof img.decode==='function')await img.decode();
    else if(!img.complete)await new Promise((ok,fail)=>{img.onload=ok;img.onerror=fail;});
    if(!img.naturalWidth)throw Error('Image unavailable');
    if(!slot.isConnected)return;
    tile.onclick=()=>{
     viewedId=a.id;
     showPhoto(url,a.type,{items:images,index:images.findIndex(p=>p.id===a.id),load:getMedia,mayShare:role==='owner',select:id=>{viewedId=id;}});
    };
    slot.className='attachment-photo';slot.replaceChildren(tile);
    if(wantsBottom)requestAnimationFrame(stickToBottom);
   }catch{
    if(!slot.isConnected)return;
    if(loadedMedia.get(a.id)===request){loadedMedia.delete(a.id);if(url){URL.revokeObjectURL(url);shown.delete(url);stillBlobs.delete(url);}}
    const retry=document.createElement('button');
    retry.type='button';retry.className='photo-retry';retry.textContent='사진 다시 불러오기';
    retry.onclick=()=>renderPhoto(slot,a,images);
    slot.className='attachment-photo photo-unavailable';slot.replaceChildren(retry);
    if(wantsBottom)requestAnimationFrame(stickToBottom);
   }
  })();
 }
 // The recording and its download remain available even when speech recognition has no result.
 function configureOriginalPlayback(audio,toggle,name){
  audio.controls=true;audio.hidden=false;
  audio.setAttribute('aria-label',name+' 원본 재생');
  const note=document.createElement('p');note.hidden=true;note.setAttribute('role','status');
  function report(){
   const code=audio.error?.code;
   note.textContent=code===3||code===4?'이 브라우저에서 재생이 어려워요. 음성 파일을 저장해 들어 주세요.':'아래 재생 버튼을 다시 눌러 주세요.';
   note.hidden=false;
  }
  toggle.onclick=()=>{
   if(!audio.paused){audio.pause();return;}
   if(audio.error)audio.load();
   audio.play().catch(error=>{if(error?.name!=='AbortError')report();});
  };
  audio.addEventListener('error',report);
  audio.addEventListener('playing',()=>{note.hidden=true;});
  return note;
 }
 function loadOriginalAudio(load,slot){
  async function attempt(){
   try{await load();}
   catch{
    if(!slot.isConnected)return;
    const retry=document.createElement('button');retry.type='button';retry.className='voice-source-retry';
    retry.textContent='원본 음성 다시 불러오기';
    retry.onclick=()=>{retry.disabled=true;void attempt();};
    slot.replaceChildren(retry);
   }
  }
  void attempt();
 }
 const renderedVoiceIntakes=new WeakMap();
 const recordingToolsByPanel=new WeakMap();
 async function readLocalRecording(attachment,slot,show){
  if(voiceText.has(attachment.id))return voiceText.get(attachment.id);
  if(localSpeechBlock()==='SAMSUNG'){show('삼성 인터넷에서 화면이 멈추는 문제가 있어 글로 보기를 잠시 껐어요. 음성은 듣기로 확인해 주세요.');return;}
  if(!canReadSpeechLocally()){show('이 브라우저에서는 기기 안에서 글로 바꾸기를 지원하지 않아요. 음성은 듣기로 확인해 주세요.');return;}
  if(readingVoice){show('다른 녹음을 글로 바꾸는 중이에요. 잠시 뒤 다시 눌러 주세요.');return;}
  readingVoice=true;
  try{
   const text=await readSpeechLocally(async()=>{
    const audio=await requestFor('/api/media/'+encodeURIComponent(attachment.id));
    if(!audio.ok||audio.headers.get('content-type')!==attachment.type)throw Error('AUDIO');
    return audio.arrayBuffer();
   },show);
   if(slot.isConnected&&currentMedia.has(attachment.id)){voiceText.set(attachment.id,text);return text;}
  }catch(e){
   if(slot.isConnected)show(({EMPTY:'말소리를 글로 옮기지 못했어요. 음성은 듣기로 확인해 주세요.',MODEL:'이 브라우저에서 한국어 음성 인식 기능을 준비할 수 없어요.'})[e.message]||'이 기기에서 녹음을 글로 바꾸지 못했어요. 음성은 듣기로 확인해 주세요.');
  }finally{readingVoice=false;}
 }
 function createRecordingTools(wrapper,panel,attachment,view,speaker,hiddenCaption=''){
  const tools=document.createElement('div');tools.className='ezi-recording-tools';
  const actions=document.createElement('div');actions.className='ezi-recording-actions';
  const save=document.createElement('a');save.className='voice-file-save';save.textContent='음성 파일 저장';save.setAttribute('aria-disabled','true');
  const toggle=document.createElement('button');toggle.type='button';toggle.className='ezi-read-transcript';
  toggle.textContent=view==='owner'&&speaker==='guardian'?'녹음 원문 보기':'글로 보기';
  const body=document.createElement('div');body.className='ezi-recording-text';body.id='recording-text-'+attachment.id;body.hidden=true;
  toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls',body.id);
  const words=document.createElement('p');words.setAttribute('aria-live','polite');
  const copy=document.createElement('button');copy.type='button';copy.className='ezi-transcript-copy';copy.textContent='원문 복사';copy.hidden=true;
  const status=document.createElement('span');status.className='ezi-copy-status';status.setAttribute('role','status');
  const paste=document.createElement('button');paste.type='button';paste.className='use-transcript';paste.textContent='답장에 넣기';paste.hidden=true;
  let stored=null,localText='',localNote='',reading=false;
  function original(){
   if(hiddenCaption)return hiddenCaption;
   if(!stored)return localText;
   return stored.status==='ready'&&typeof stored.text==='string'&&stored.text.trim()?stored.text:'';
  }
  function paint(){
   const text=original();
   let note=localNote;
   if(stored)note=stored.status==='pending'||stored.status==='processing'?'녹음을 글로 옮기는 중이에요.':'표시할 원문이 아직 없어요.';
   words.textContent=text||note;copy.hidden=!text;
   paste.hidden=!text||view!=='owner'||speaker!=='owner';
  }
  copy.onclick=async()=>{
   const text=original();if(!text)return;
   try{await navigator.clipboard.writeText(text);status.textContent='복사했어요.';}
   catch{
    const range=document.createRange();range.selectNodeContents(words);
    const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
    status.textContent='선택한 원문을 복사해 주세요.';
    try{if(document.execCommand('copy'))status.textContent='복사했어요.';}catch{}
   }
  };
  paste.onclick=()=>{const text=original();if(text)writeOwnerReply(text);};
  toggle.onclick=async()=>{
   body.hidden=!body.hidden;toggle.setAttribute('aria-expanded',String(!body.hidden));status.textContent='';
   if(body.hidden)return;
   paint();
   if(hiddenCaption||stored||localText||reading)return;
   reading=true;
   try{
    localText=await readLocalRecording(attachment,wrapper,note=>{localNote=note;paint();})||'';
    paint();
   }finally{reading=false;}
  };
  actions.append(save,toggle);body.append(words,copy,paste,status);tools.append(actions,body);wrapper.append(tools);
  const controller={
   setSource(url,filename){save.href=url;save.download=filename;save.setAttribute('aria-disabled','false');},
   setStored(result){stored=result||null;status.textContent='';paint();}
  };
  recordingToolsByPanel.set(panel,controller);
  return controller;
 }
 function appendInquirySummary(panel,summary){
  if(typeof summary!=='string'||!summary.trim())return;
  const heading=document.createElement('strong');heading.textContent='보호자 문의';
  const line=document.createElement('p');line.className='inquiry-summary-line';line.textContent=summary;
  panel.append(heading,line);
 }
 function appendOwnerTextIntake(article,room,message){
  if(room.role!=='owner'||!['ezi','direct'].includes(room.clinic)||message.role!=='guardian'||!message.textIntake?.summary)return;
  const panel=document.createElement('section');panel.className='voice-intake-result';
  panel.setAttribute('aria-label','보호자 문의');
  appendInquirySummary(panel,message.textIntake.summary);article.append(panel);
 }
 function syncVoiceIntakeResults(messages){
  const results=new Map();
  for(const message of messages)for(const attachment of Array.isArray(message.attachments)?message.attachments:[]){
   if(attachment?.voiceIntake)results.set(attachment.id,attachment.voiceIntake);
  }
  for(const panel of list.querySelectorAll('[data-voice-attachment]')){
   const result=results.get(panel.dataset.voiceAttachment);
   const signature=JSON.stringify(result);
   if(renderedVoiceIntakes.get(panel)===signature)continue;
   renderedVoiceIntakes.set(panel,signature);panel.replaceChildren();
   const state=result?.status,tools=recordingToolsByPanel.get(panel);
   if(tools)tools.setStored(result);
   const showSummary=panel.dataset.view==='owner'&&panel.dataset.speaker==='guardian';
   panel.closest('.voice-intake-attachment').dataset.conversion=state||'';
   panel.hidden=true;
   if(!showSummary||!result)continue;
   if(state==='ready'&&result.summary){appendInquirySummary(panel,result.summary);panel.hidden=false;}
   if(state==='pending'||state==='processing'){panel.textContent='보호자 문의 정리 중';panel.hidden=false;}
  }
 }
 const eziMessageStamp=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'2-digit'});
 async function poll(){
  if(polling||document.hidden)return;polling=true;const started=epoch;
  try{
   const r=await request();if(r.status===401||r.status===410){requestInvite(r.status===410?'대화 링크가 만료됐어요. 병원에 새 링크를 요청해 주세요.':'받은 대화 링크를 다시 열어 주세요.');return;}if(!r.ok)throw Error();const d=await r.json();
   if(!Object.hasOwn(label,d.role)||!Array.isArray(d.messages))throw Error();
   if(started!==epoch)return;
   if(role&&role!==d.role)throw Error();syncVerifiedGuardianSession({allowed:d.role==='guardian'&&((d.clinic==='ezi'&&gfQuery?.get('clinic')==='386000001020110005')||(d.clinic==='direct'&&d.guardianPcCode===true)),clinic:gfQuery?.get('clinic'),room:gfQuery?.get('room'),token});voiceReviewEnabled=d.voiceReviewEnabled===true;if(!voiceReviewEnabled)voiceReview?.clear();if(voiceReviewEnabled&&reviewDialog){const title=$('nowon-voice-review-title');const pet=typeof d.registeredPetName==='string'?d.registeredPetName:'';const clinic=typeof d.clinicName==='string'&&d.clinicName?d.clinicName:d.clinic==='ezi'?'이지동물의료센터':'';title.textContent=d.role==='owner'?(pet?pet+' 보호자님께 보낼 음성':'보호자님께 보낼 음성'):(clinic?clinic+' 원장님께 보낼 음성':'원장님께 보낼 음성');}if(['ezi','direct'].includes(d.clinic)&&(window.matchMedia('(pointer:fine) and (hover:hover)').matches)&&typeof mountDirectConversationCopy==='function')mountDirectConversationCopy(d.role,requestFor);
   const finishFirstCard=firstDirectCard&&!petReady&&d.petReady===true;applyClinic(d.clinic,d.clinicName);if(d.role==='guardian'&&['direct','ezi'].includes(d.clinic))prepareGuardianServiceNavigation(document);petReady=d.petReady===true;if(d.clinic==='direct'){const id=gfQuery?.get('clinic');if(/^[0-9]{18}$/.test(id||'')){const home='/unified-1225/public-clinic/?'+new URLSearchParams({clinic:id});const contact=$('ezi-visit').querySelector('a:last-child');contact.href=home+'#contact';contact.target='_top';contact.rel='noopener noreferrer';contact.setAttribute('aria-label',label.owner+' 대표 전화 안내');$('ezi-visit').hidden=$('ezi-intake').hidden=false;}}const nextCapacity=d.extendedVoiceComposer===true;if(nextCapacity!==nowonCapacity){field.maxLength+=nextCapacity?700:-700;nowonCapacity=nextCapacity;}
   setVoiceIntakeAccess(d);syncGuardianPcCode({enabled:d.guardianPcCode===true&&d.role==='guardian',clinic:gfQuery?.get('clinic'),room:gfQuery?.get('room'),token,host:scroll,autoCheck:gfQuery?.get('action')==='pc-code'});
   if(['ezi','direct'].includes(d.clinic)&&d.role==='guardian')syncEziGuardianGreeting(d.registeredPetName);
   for(const m of d.messages)if(typeof m.id!=='string'||!Object.hasOwn(label,m.role)||typeof m.text!=='string')throw Error();
   syncCareExtras(d,requestFor);
   setGuardianPetAccess(d.role==='guardian'&&['ezi','direct'].includes(d.clinic));
   if(!busy&&pending&&d.messages.some(m=>m.id===pending.id&&m.role===d.role))confirmSent(pending);
   const nextMedia=new Set(d.messages.flatMap(m=>(Array.isArray(m.attachments)?m.attachments:[]).map(a=>a?.id)));
   for(const id of currentMedia)if(!nextMedia.has(id)){
    const cached=loadedMedia.get(id);loadedMedia.delete(id);voiceText.delete(id);
    if(cached)void cached.then(u=>{URL.revokeObjectURL(u);shown.delete(u);stillBlobs.delete(u);},()=>{});
    if(viewer.open&&viewedId===id)dismissPhoto();
   }
   currentMedia=nextMedia;
   $('guardian-pet-card-open').dataset.firstReady=petReady?'1':'0'; showRoomGreeting(d.role,d.clinic);
   if(d.role==='owner'&&['ezi','direct'].includes(d.clinic))void refreshRoomPets();
   // A transcript update should not replace a recording that is playing.
   const key=JSON.stringify(d.messages,(name,value)=>name==='voiceIntake'?undefined:value);
   if(last!==key){wantsBottom=last===null?false:nearEnd();list.replaceChildren(...d.messages.map(m=>{
    const article=document.createElement('article');article.className='message'+(m.role===d.role?' mine':'')+(m.role==='guardian'?' from-guardian':'');const hasMedia=Array.isArray(m.attachments)&&m.attachments.length>0;const withdraw=m.role===d.role?addWithdrawal(article,m.id,hasMedia):null;
    const who=document.createElement('div'),bubble=document.createElement('div'),time=document.createElement('time');
    const clinicBadge=['ezi','direct'].includes(d.clinic);
    who.className='who';const sender=document.createElement('span');sender.textContent=chatSenderName(d,m.role);who.append(senderIcon(m.role,clinicBadge),sender);
    if(withdraw){const del=document.createElement('button');del.type='button';del.className='media-remove';
     if(clinicBadge){
      del.classList.add('dp-care-message-delete');
      const symbol=document.createElement('span');symbol.setAttribute('aria-hidden','true');symbol.textContent='×';del.append(symbol);
     }else del.textContent='×';const action=hasMedia?'보낸 첨부 삭제':'보낸 글 삭제';del.setAttribute('aria-label',action);del.title=action;del.onclick=withdraw;who.append(del);}
    bubble.className='bubble';bubble.textContent=m.text;time.className='time';
    const date=new Date(m.createdAt);if(Number.isFinite(+date))article.dataset.chatCreatedAt=String(+date);
    const attachments=(Array.isArray(m.attachments)?m.attachments:[]).filter(a=>a&&allowed.has(a.type)&&/^[0-9a-f-]{36}$/.test(a.id));
    const hiddenCaption=!m.reviewedVoiceText&&d.extendedVoiceComposer===true&&d.role==='guardian'&&m.role==='guardian'&&attachments.some(a=>a.type.startsWith('audio/'))?m.text:'';
    article.append(who);if(m.text&&!hiddenCaption)article.append(bubble);
    appendOwnerTextIntake(article,d,m);
    if(m.createdAt!=null&&Number.isFinite(+date)){
     time.dateTime=date.toISOString();
     if(['ezi','direct'].includes(d.clinic)){
      time.className='time ezi-message-stamp';
      time.textContent=eziMessageStamp.format(date);
     }else time.textContent=date.toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'});
    }
    const images=attachments.filter(a=>a.type.startsWith('image/'));
    let photoGroup=null;
    for(const [index,a] of attachments.entries()){
     const slot=document.createElement('div');slot.textContent='첨부 불러오는 중';
     let recordingTools=null;
     if(a.type.startsWith('image/')){
      if(!photoGroup&&attachments[index+1]?.type.startsWith('image/')){
       let count=2;while(attachments[index+count]?.type.startsWith('image/'))count++;
       photoGroup=document.createElement('div');photoGroup.className='photo-grid';photoGroup.dataset.columns=count===2?'2':'3';
       article.append(photoGroup);
      }
      (photoGroup??article).append(slot);
      slot.className='attachment-photo photo-loading';
      requestAnimationFrame(()=>renderPhoto(slot,a,images));continue;
     }
     photoGroup=null;
     if(a.type.startsWith('audio/')){
      const wrapper=document.createElement('div');wrapper.className='voice-intake-attachment';
      const result=document.createElement('section');result.className='voice-intake-result';result.hidden=true;
      result.dataset.voiceAttachment=a.id;result.dataset.view=d.role;result.dataset.speaker=m.role;
      result.setAttribute('aria-label','보호자 문의');result.setAttribute('aria-live','polite');
      wrapper.append(slot);
      if(['ezi','direct'].includes(d.clinic))recordingTools=createRecordingTools(wrapper,result,a,d.role,m.role,a.id===m.reviewedVoiceMediaId?m.reviewedVoiceText:hiddenCaption);
      wrapper.append(result);article.append(wrapper);
     }else article.append(slot);
     if(videoType.has(a.type)){
      const open=document.createElement('button');open.type='button';open.className='video-open attachment-card';const {head,name}=attachmentCard('video',m.role,'재생하기');open.setAttribute('aria-label',name+' 재생하기');open.append(head);
      open.onclick=()=>{viewedId=a.id;void showVideo(()=>getMedia(a),a.type,name);};slot.replaceChildren(open);continue;
     }
     const eziAudio=Boolean(recordingTools);
     const loadAttachment=async()=>{const url=await getMedia(a,eziAudio);if(!slot.isConnected)return;const element=media(url,a.type);
      if(a.type.startsWith('audio/')){
       const voiceCard=document.createElement('div');voiceCard.className='attachment-card attachment-voice';
       element.controls=false;element.hidden=true;
       const control=document.createElement('button');control.type='button';control.className='voice-card-toggle';
       const {head,cta,name}=attachmentCard('audio',m.role,'듣기');
       control.setAttribute('aria-label',name+' 듣기');control.append(head);
       let playbackNote=null;
       if(eziAudio)playbackNote=configureOriginalPlayback(element,control,name);
       else control.onclick=()=>{if(element.paused)element.play().catch(()=>{});else element.pause();};
       const sync=()=>{const playing=!element.paused&&!element.ended;cta.textContent=playing?'일시정지':'듣기';control.setAttribute('aria-label',name+' '+cta.textContent);};
       element.addEventListener('play',sync);element.addEventListener('pause',sync);element.addEventListener('ended',sync);
       const meter=document.createElement('span');meter.className='voice-card-meter';
       const track=document.createElement('progress');track.max=1;track.value=0;track.setAttribute('aria-label','음성 재생 진행률');
       const duration=document.createElement('small');duration.textContent='–:–';
       const time=()=>{const d=element.duration;if(Number.isFinite(d)&&d>0){track.value=Math.min(1,element.currentTime/d);duration.textContent=clockLabel(element.currentTime)+' / '+clockLabel(d);}};
       for(const event of ['loadedmetadata','durationchange','timeupdate','ended'])element.addEventListener(event,time);
       time();meter.append(track,duration);head.insertBefore(meter,cta);
       if(!eziAudio)element.setAttribute('aria-label','음성 재생 위치와 음량');
       const filename=name+'.'+({'audio/webm':'webm','audio/mp4':'m4a','audio/ogg':'ogg'}[a.type]||'ogg');
       voiceCard.append(control,element);
       if(recordingTools){
        recordingTools.setSource(url,filename);voiceCard.append(playbackNote);
       }else{
        const down=document.createElement('a');down.className='voice-file-save';down.href=url;down.download=filename;down.textContent='음성 파일 저장';
        const transcript=document.createElement('div');transcript.className='voice-transcript-status';
        const readVoice=document.createElement('button');readVoice.type='button';readVoice.textContent='글로 보기';readVoice.className='read-voice';
        const words=document.createElement('p');words.hidden=true;words.setAttribute('role','status');
        const paste=document.createElement('button');paste.type='button';paste.className='use-transcript';paste.textContent='답장에 넣기';paste.hidden=true;
        paste.onclick=()=>{const read=voiceText.get(a.id);if(read&&m.role==='owner')writeOwnerReply(read);};
        readVoice.setAttribute('aria-expanded','false');
        const show=content=>{words.hidden=false;words.textContent=content;readVoice.setAttribute('aria-expanded','true');};
        readVoice.onclick=async()=>{
         if(!words.hidden){words.hidden=true;paste.hidden=true;readVoice.setAttribute('aria-expanded','false');return;}
         readVoice.disabled=true;
         try{
          const text=await readLocalRecording(a,slot,show);
          if(text){show(text);paste.hidden=!(d.role==='owner'&&m.role==='owner');}
         }finally{readVoice.disabled=false;}
        };
        const actions=document.createElement('div');actions.className='voice-card-actions';
        actions.append(readVoice,down,paste);transcript.append(actions,words);voiceCard.append(transcript);
       }
       slot.replaceChildren(voiceCard);
      }else slot.replaceChildren(element);
      element.addEventListener('click',()=>{viewedId=a.id;});if(wantsBottom)requestAnimationFrame(stickToBottom);const playable=element.querySelector?.('img')??element;playable.addEventListener('load',stickToBottom,{once:true});playable.addEventListener('loadedmetadata',stickToBottom,{once:true});};
     if(eziAudio)loadOriginalAudio(loadAttachment,slot);
     else void loadAttachment().catch(()=>{if(slot.isConnected)slot.textContent='첨부를 불러오지 못했습니다.';});
    }article.append(time);return article;
   }));directRegistrationCards.syncTimeline(['ezi','direct'].includes(d.clinic));stickToBottom();last=key;}
   syncVoiceIntakeResults(d.messages);
   role=d.role;if(['ezi','direct'].includes(d.clinic))void directRegistrationCards.refresh(role==='owner'?getRoomPets:getSharedGuardianPets);else directRegistrationCards.clear();placeClinicHeader(role);ownerCard.hidden=role!=='owner';syncKakaoWide(role);syncGuardianWide(role);chatFullscreen.hidden=!kakaoAndroid&&!(document.fullscreenEnabled&&typeof chatShell.requestFullscreen==='function');
   const purgeButton=$('purge-trial');
   purgeButton.hidden=role!=='owner'||location.search!=='?reset=1';
   purgeButton.onclick=async()=>{
    purgeButton.disabled=true;
    try{
     const p=await requestFor('/api/purge-trial',{method:'POST',headers:{'X-Confirm-Trial-Purge':'photo-video-before-reset'}});
     if(!p.ok)throw Error('정리 요청이 거부되었습니다.');
     const v=await p.json();$('purge-result').textContent='원본 삭제 '+v.removed+'건 · 남음 '+v.remaining+'건 · 대기 '+v.waiting+'건 · 실패 '+v.failed+'건';
    }catch(e){$('purge-result').textContent=e.message;}
    finally{purgeButton.disabled=false;}
   }; $('hello').hidden=role!=='guardian';form.hidden=false;if(!busy){if(!pending&&!dictation.active()&&!dictation.retryAvailable?.()){status.textContent=label[role]+' · 연결됨';status.classList.add('connected');}field.disabled=send.disabled=pick.disabled=voiceToggle.disabled=!petReady;if(!petReady){status.textContent='아이 정보를 등록하면 채팅과 녹음을 바로 쓸 수 있어요.';status.classList.remove('connected');if(['direct','ezi'].includes(d.clinic)&&document.body.dataset.careChatStandard==='on'){firstPetGate.update({allowed:d.role==='guardian',ready:false});}else if(d.clinic==='direct'&&!firstDirectCard){$('guardian-pet-first-guide').hidden=false;petCardButton.click();firstDirectCard=petCard.open;}}else if(['direct','ezi'].includes(d.clinic)&&document.body.dataset.careChatStandard==='on'){firstPetGate.update({allowed:d.role==='guardian',ready:true});}else if(finishFirstCard&&petCard.open){$('guardian-pet-first-guide').hidden=true;petCard.close();if(gfView!=='inline')field.focus({preventScroll:true});}sample.hidden=sampleVideo.hidden=sampleAudio.hidden=location.search!=='?sample=1';updateRecordingButton();}
  }catch{if(started===epoch&&!busy){directRegistrationCards.clear();resetDirectConversationCopy();voiceReview?.clear();voiceReviewEnabled=false;reviewedDraft=null;clearGuardianPcCode();setGuardianPetAccess(false);showRoomGreeting(null);setVoiceIntakeAccess(null);status.classList.remove('connected');status.textContent='대화를 확인할 수 없습니다. 초대 링크와 연결 상태를 확인해 주세요.';field.disabled=send.disabled=pick.disabled=voiceToggle.disabled=true;void endVoice(true);if(viewer.open)dismissPhoto();clearMedia();list.replaceChildren();last=null;}}
  finally{polling=false;const refresh=refreshAfterPetSave;refreshAfterPetSave=false;if(refresh||started!==epoch&&!busy)void poll();}
 }
 form.addEventListener('submit',async e=>{
  e.preventDefault();
  if(pickingPhotos||voiceReview?.active())return;
  if(capture){
   if(!role||busy||send.disabled||voiceFinishing)return;
   if(await endVoice())form.requestSubmit();
   return;
  }
  const fromSpeech=!roll.hidden;const sourceText=(fromSpeech?roll.value:field.value).trim();if(!role||busy||capture||micOpening||voiceFinishing||send.disabled||(!sourceText&&!chosen.length))return;
  const topic=role==='guardian'?composedTopic():'';
  const text=topic?[topicPrefix(topic),sourceText].filter(Boolean).join('\n'):sourceText;
  const max=nowonCapacity?1000:fromSpeech?600:300;
  if(text.length>max){status.textContent='문의 주제를 포함해 '+max+'자까지 보낼 수 있습니다. 글을 조금 줄여 주세요.';return;}
  const ids=chosen.map(x=>x.id);const reviewed=reviewedDraft&&ids.includes(reviewedDraft.reviewedVoiceMediaId)?reviewedDraft:null;
  const transcribeAudio=(guardianVoiceIntake||ownerVoiceTranscript)&&chosen.some(x=>x.file.type.startsWith('audio/'));
  if(!pending||pending.text!==text||pending.reviewed?.reviewedVoiceMediaId!==reviewed?.reviewedVoiceMediaId||String(pending.attachments||[])!==String(ids)){
   pending={id:crypto.randomUUID(),text,topic,sourceText,fromSpeech,reviewed,...(ids.length?{attachments:ids}:{})};
  }
  pending.transcribeAudio=transcribeAudio;
  const attempt=pending;attempt.fromSpeech=fromSpeech;busy=true;epoch++;send.disabled=pick.disabled=voiceToggle.disabled=true;field.readOnly=true;speechLocked=true;updateSpeechActions();status.classList.remove('connected');status.textContent='보내는 중입니다.';
  try{for(const [i,x] of chosen.entries()){if(x.uploaded)continue;await uploadMedia(x,i+1,chosen.length);x.uploaded=true;}if(chosen.length)status.textContent='메시지 저장 중…';const r=await request({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:attempt.id,text:attempt.text,...(attempt.reviewed||{}),...(attempt.transcribeAudio?{transcribeAudio:true}:{}),...(attempt.attachments?{attachments:attempt.attachments}:{})})});if(!r.ok){const e=await r.json().catch(()=>({}));throw Error(e.error==='PET_PROFILE_REQUIRED'?'문의 전에 아이 정보를 먼저 등록해 주세요.':'');}confirmSent(attempt);}
  catch(error){status.textContent=error?.message||'전송을 확인하지 못했습니다. 같은 내용으로 다시 시도해 주세요.';}
  finally{busy=false;send.disabled=pick.disabled=voiceToggle.disabled=false;field.readOnly=false;speechLocked=false;updateSpeechActions();void poll();}
 });
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void poll();});void poll();setInterval(poll,3500);
}
