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

function bindMobileFullView(doc,button,hint,surface=doc.body){
 const win=doc.defaultView,root=doc.documentElement;
 if(!button||!hint||!surface||!win?.matchMedia)return ()=>{};
 const mobile=win.matchMedia('(max-width: 760px), (pointer: coarse)');
 let waiting=false;
 const active=()=>doc.fullscreenElement===root;
 const sync=()=>{
  surface.setAttribute('data-mobile-expanded','true');
  button.hidden=!mobile.matches;
  button.textContent=active()?'화면 작게':'전체 화면';
  button.setAttribute('aria-pressed',String(active()));
  if(active())hint.hidden=true;
 };
 const click=async()=>{
  if(waiting||!mobile.matches)return;
  waiting=true;hint.hidden=true;
  try{
   if(active())await doc.exitFullscreen();
   else if(doc.fullscreenEnabled!==false&&typeof root.requestFullscreen==='function')await root.requestFullscreen({navigationUI:'hide'});
   else throw Error('fullscreen not supported');
  }catch{
   hint.textContent='이 앱에서는 위아래 막대를 숨길 수 없어요. 앱 메뉴에서 다른 브라우저로 열어 주세요.';
   hint.hidden=false;
  }finally{waiting=false;sync();}
 };
 button.addEventListener('click',click);
 mobile.addEventListener?.('change',sync);
 doc.addEventListener('fullscreenchange',sync);
 sync();
 return ()=>{button.removeEventListener('click',click);mobile.removeEventListener?.('change',sync);doc.removeEventListener('fullscreenchange',sync);};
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

function mountGuardianDeviceLink({clinic,token,showRoom,fetchIntake,form}){
 const pair=document.getElementById('welcome-device-pair');
 if(!pair||document.body.dataset.devicePair!=='on')return false;
 const hex=/^[a-f0-9]{64}$/;
 if(hex.test(token||'')){pair.hidden=true;return false;}
 const start=document.getElementById('welcome-pair-start'),signup=document.getElementById('welcome-pair-signup');
 const cancel=document.getElementById('welcome-pair-cancel'),choice=document.getElementById('welcome-pair-choice');
 const note=document.getElementById('welcome-pair-status');
 pair.hidden=false;
 let generation=0;
 const pendingKey='dp-care:pair:pending:'+clinic, userKey='dp-care:guest:v1:'+clinic;
 const post=(action,bearer,body)=>
  fetch('/api/branded-care/api/direct-care/pair/'+action+'?'+new URLSearchParams({clinic}),{
   method:'POST',cache:'no-store',redirect:'error',headers:{authorization:'Bearer '+bearer,'content-type':'application/json'},
   body:JSON.stringify(body)});
 const field=id=>document.getElementById('welcome-code-'+id);
 const identity=field('identity'),verify=field('verify'),name=field('name'),phone=field('phone'),digits=field('input');
 const send=field('send'),confirm=field('confirm'),again=field('again');
 let pending=null,expiryTimer,manualBearer='';
 function changeView(view){
  generation++;clearTimeout(expiryTimer);pending=null;
  try{sessionStorage.removeItem(pendingKey);}catch{}
  form.hidden=view!=='signup';choice.hidden=view!=='home'&&view!=='signup';
  identity.hidden=view!=='identity';verify.hidden=view!=='verify';
  cancel.hidden=!choice.hidden;
  name.disabled=phone.disabled=send.disabled=digits.disabled=confirm.disabled=again.disabled=false;
  digits.value='';note.textContent='';
 }
 function beginIdentity(){
  changeView('identity');name.focus();
 }
 function rememberCode(attempt){
  try{sessionStorage.setItem(pendingKey,JSON.stringify([attempt.bearer,attempt.challenge,attempt.expiresAt,'manual',attempt.submitted]));}catch{}
 }
 function showCode(attempt){
  changeView('verify');pending=attempt;manualBearer=attempt.bearer;rememberCode(attempt);
  const expired=()=>{
   if(pending!==attempt)return;
   note.textContent='연결번호가 만료됐어요. 새 번호를 요청해 주세요.';
   confirm.disabled=digits.disabled=true;
  };
  if(attempt.expiresAt<=Date.now())expired();
  else {expiryTimer=setTimeout(expired,attempt.expiresAt-Date.now());digits.focus();}
 }
 async function openLinked(attempt,id){
  const data=await fetchIntake(attempt.bearer);
  if(generation!==id||pending!==attempt)return false;
  if(data?.stage!=='ready'||!/^pair-[a-f0-9]{32}$/.test(data.room?.id||''))return false;
  try{localStorage.setItem(userKey,attempt.bearer);}catch{}
  changeView('home');pair.hidden=true;showRoom(attempt.bearer,data);return true;
 }
 signup.onclick=()=>{changeView('signup');document.getElementById('welcome-name').focus();};
 cancel.onclick=()=>{changeView('home');start.focus();};
 start.onclick=beginIdentity;
 again.onclick=beginIdentity;
 identity.onsubmit=async event=>{
  event.preventDefault();if(send.disabled||identity.hidden)return;
  const submittedName=name.value.trim(),submittedPhone=phone.value.replace(/[\s()-]/g,'');
  if(!submittedName){note.textContent='보호자 이름을 입력해 주세요.';name.focus();return;}
  if(!/^010[0-9]{8}$/.test(submittedPhone)){note.textContent='휴대전화 번호 11자리를 확인해 주세요.';phone.focus();return;}
  const id=generation;
  send.disabled=name.disabled=phone.disabled=true;
  note.textContent='연결번호를 요청하고 있어요.';
  if(!manualBearer)manualBearer=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
  const bearer=manualBearer;
  try{
   const res=await post('code-start',bearer,{name:submittedName,phone:submittedPhone});
   if(!res.ok)throw Error(res.status===429?'연결 요청이 많아요. 잠시 뒤 다시 시도해 주세요.':'연결번호를 요청하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
   const data=await res.json();
   if(id!==generation)return;
   if(data.stage!=='waiting'||!/^[a-f0-9]{32}$/.test(data.challenge)||!Number.isSafeInteger(data.expiresAt))throw Error('연결 요청을 다시 시도해 주세요.');
   showCode({bearer,challenge:data.challenge,expiresAt:data.expiresAt,submitted:false});
  }catch(e){
   if(id===generation){send.disabled=name.disabled=phone.disabled=false;note.textContent=e instanceof TypeError?'인터넷 연결을 확인하고 다시 시도해 주세요.':e.message;}
  }
 };
 verify.onsubmit=async event=>{
  event.preventDefault();
  const id=generation,attempt=pending;
  if(!attempt||confirm.disabled||verify.hidden)return;
  const code=digits.value.trim().replace(/^([0-9]{4})\s([0-9]{4})$/,'$1$2');
  if(!/^[0-9]{8}$/.test(code)){note.textContent='기존 기기의 채팅방에 표시된 연결번호 8자리를 입력해 주세요.';digits.focus();return;}
  confirm.disabled=digits.disabled=again.disabled=true;
  note.textContent='연결번호를 확인하고 있어요.';
  attempt.submitted=true;rememberCode(attempt);
  let failure='연결 결과를 확인하지 못했어요. 같은 번호로 다시 시도해 주세요.';
  try{
   const res=await post('code-confirm',attempt.bearer,{challenge:attempt.challenge,code});
   if(id!==generation)return;
   if(!res.ok){
    if(res.status===429)failure='시도 횟수를 초과했어요. 잠시 뒤 새 번호를 요청해 주세요.';
    else if(res.status<500)failure='연결번호를 확인해 주세요. 5분이 지났다면 새 번호를 요청해 주세요.';
   }
  }catch{ /* A response can be lost after the server links this PC. Check its own session below. */ }
  if(id!==generation)return;
  try{if(await openLinked(attempt,id))return;}catch{}
  if(id!==generation)return;
  confirm.disabled=digits.disabled=attempt.expiresAt<=Date.now();again.disabled=false;
  note.textContent=confirm.disabled?'연결번호가 만료됐어요. 새 번호를 요청해 주세요.':failure;
  if(!digits.disabled){digits.focus();digits.select();}
 };
 try{
  const p=JSON.parse(sessionStorage.getItem(pendingKey)||'null');
  if(p&&hex.test(p[0])&&/^[a-f0-9]{32}$/.test(p[1])&&Number.isSafeInteger(p[2])){
   if(p[3]==='manual'&&(p[2]>Date.now()||p[4]===true)){
    const attempt={bearer:p[0],challenge:p[1],expiresAt:p[2],submitted:p[4]===true};
    showCode(attempt);if(attempt.submitted)void openLinked(attempt,generation).catch(()=>{});
   }else{
    sessionStorage.removeItem(pendingKey);
   }
  }
 }catch{}
 return true;
}

const query=new URLSearchParams(location.search);
const clinic=location.pathname==='/unified-1225/care/welcome/'?query.get('clinic'):'310000001019980001',key='dp-care:guest:v1:'+clinic,hex=/^[a-f0-9]{64}$/;
const feature=query.getAll('action').length===1?query.get('action'):'';
const previsitId=query.getAll('appointment').length===1?query.get('appointment'):'';
const previsitVersion=query.getAll('revision').length===1?query.get('revision'):'';
const requestedAction=['booking','news'].includes(feature)?feature:feature==='previsit'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(previsitId)&&/^[1-9][0-9]{0,14}$/.test(previsitVersion)?feature:'';
let noticeVersion=0;
let guardianFrontRender=0,guardianFrontSession=null;
window.addEventListener?.('pageshow',event=>{
 if(event.persisted&&guardianFrontSession)void showFrontBooking(guardianFrontSession.token,guardianFrontSession.room);
});
const $=id=>document.getElementById(id),form=$('welcome-form'),state=$('welcome-status'),open=$('welcome-open'),profile=$('welcome-profile');
bindMobileFullView(document,$('welcome-fullview'),$('welcome-fullview-hint'));
let busy=false;
function getToken(create=false){
 try{
  const old=localStorage.getItem(key);if(hex.test(old||''))return old;
  if(!create)return '';
  const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
  localStorage.setItem(key,token);return localStorage.getItem(key)===token?token:'';
 }catch{return '';}
}
async function api(token,data){
 const route='/api/branded-care/api/guardian/intake'+(data?'/complete':'')+'?'+new URLSearchParams({clinic});
 const r=await fetch(route,{method:data?'POST':'GET',headers:{authorization:'Bearer '+token,...(data?{'content-type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{}),cache:'no-store',redirect:'error'});
 if(!r.ok)throw Error(r.status===400?'입력 정보를 다시 확인해 주세요.':'정보를 불러오지 못했어요. 다시 시도해 주세요.');
 return r.json();
}
function roomChatPath(token,room,embedded=false,action=requestedAction){
 if(!hex.test(token)||!/^pair-[a-f0-9]{32}$/.test(room||''))return '';
 const q=new URLSearchParams({clinic,room});if(embedded)q.set('view','inline');
 if(action)q.set('action',action);
 if(action==='previsit'){q.set('appointment',previsitId);q.set('revision',previsitVersion);}
 return '/unified-1225/assets/care25-r1/chat.html?'+q+'#'+token;
}
function chat(token,room,action=requestedAction){const url=roomChatPath(token,room,false,action);if(url)location.assign(url);}
function enableWelcomePcCheck(current){
 const panel=$('welcome-pc-check');
 if(!panel||location.hash||document.body.dataset.devicePair!=='on'||!/^[0-9]{18}$/.test(clinic||''))return;
 const candidates=current?[]:verifiedQrSessions(clinic);
 if(!current&&!candidates.length)return;
 const button=$('welcome-pc-check-open'),status=$('welcome-pc-check-state'),rooms=$('welcome-pc-check-rooms');
 const openCheck=(token,room)=>location.assign(roomChatPath(token,room,false,'pc-code'));
 panel.hidden=false;
 button.onclick=async()=>{
  if(current){openCheck(current.token,current.room);return;}
  button.disabled=true;rooms.replaceChildren();status.hidden=false;
  status.textContent='이 브라우저에서 쓰던 이 병원 대화방을 확인하고 있어요.';
  try{
   const matches=[];
   let failed=false;
   for(const candidate of candidates){
    let result;
    try{result=await api(candidate.token);}catch{failed=true;continue;}
    if(result.stage==='ready'&&result.room?.id===candidate.room)
     matches.push({...candidate,pet:result.room.pet});
   }
   if(matches.length===1&&!failed){openCheck(matches[0].token,matches[0].room);return;}
   if(matches.length)status.textContent='연결할 아이의 대화를 선택해 주세요.';
   else if(failed)status.textContent='대화방을 확인하지 못했어요. 다시 눌러 주세요.';
   else status.textContent='기존 대화를 사용하던 브라우저에서 그 채팅방을 열어 주세요.';
   for(const match of matches){
    const choice=document.createElement('button');choice.type='button';
    choice.textContent=match.pet+'의 대화';choice.onclick=()=>openCheck(match.token,match.room);rooms.append(choice);
   }
  }catch{status.textContent='대화방을 확인하지 못했어요. 다시 눌러 주세요.';}
  finally{button.disabled=false;}
 };
}
const bookingLabels={confirmed:'예약 확정',pending:'확인 대기',proposed:'시간 제안'};
const bookingDate=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',weekday:'short',hour:'numeric',minute:'2-digit'});
async function showFrontBooking(token,room){
 const stamp=++guardianFrontRender,status=$('guardian-front-booking-status'),actions=$('guardian-front-actions');
 actions.hidden=true;status.textContent='예약 상태를 확인하고 있어요.';
 let cursor='',selected=null;
 const seen=new Set();
 try{
  for(let page=0;page<20;++page){
   if(seen.has(cursor))throw Error('BOOKINGS_CURSOR');
   seen.add(cursor);
   const args=new URLSearchParams({clinic,room,side:'guardian'});if(cursor)args.set('cursor',cursor);
   const response=await fetch('/api/branded-care/api/direct-care/chat/bookings?'+args,
    {headers:{authorization:'Bearer '+token},mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(5000)});
   if(stamp!==guardianFrontRender)return;
   if(response.status===401||response.status===403||response.status===404){actions.hidden=true;status.textContent='이 대화에서는 예약 상태를 표시할 수 없어요.';return;}
   if(!response.ok)throw Error('BOOKINGS_READ');
   const data=await response.json();if(!Array.isArray(data.bookings))throw Error('BOOKINGS_DATA');
   if(stamp!==guardianFrontRender)return;
   for(const row of data.bookings){
    const date=row.status==='confirmed'?(row.confirmedAt||row.slotAt):(row.slotAt||row.requestedAt);
    const at=typeof date==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(date)?Date.parse(date+':00+09:00'):NaN;
    const rank=row.status==='confirmed'?0:1;
    if(!Object.hasOwn(bookingLabels,row.status)||!(at>Date.now()))continue;
    if(!selected||rank<selected.rank||rank===selected.rank&&at<selected.at)selected={rank,at,status:row.status};
   }
   cursor=data.nextCursor||'';
   if(!cursor)break;
   if(typeof cursor!=='string'||page===19)throw Error('BOOKINGS_CURSOR');
  }
  if(stamp!==guardianFrontRender)return;
  actions.hidden=false;
  status.textContent=selected?bookingLabels[selected.status]+' · '+bookingDate.format(selected.at):'예정된 진료예약이 없어요. 예약 전에도 병원에 상담할 수 있어요.';
 }catch{if(stamp===guardianFrontRender)status.textContent='예약 상태를 불러오지 못했어요. 필요하면 채팅방에서 병원에 문의해 주세요.';}
}

// Only a deliberate press in this tab and clinic may carry the onboarding intent.
const previsitIntentKey='dp-care:front-previsit:v1:'+clinic;
const publicPrevisit=$('welcome-public-previsit'),publicPrevisitButton=$('welcome-public-previsit-open');
let pendingPrevisitUntil=0;
function rememberPrevisit(){
 pendingPrevisitUntil=Date.now()+30*60*1000;
 try{window.sessionStorage.setItem(previsitIntentKey,String(pendingPrevisitUntil));}catch{}
}
function hasPrevisitIntent(){
 let until=pendingPrevisitUntil;
 try{until=Math.max(until,Number(window.sessionStorage.getItem(previsitIntentKey)||0));}catch{}
 return Number.isSafeInteger(until)&&until>Date.now()&&until<=Date.now()+30*60*1000;
}
function clearPrevisitIntent(){
 pendingPrevisitUntil=0;
 try{window.sessionStorage.removeItem(previsitIntentKey);}catch{}
}
function afterVerifiedOnboarding(token,data){
 if(hasPrevisitIntent()&&!requestedAction){
  const url=roomChatPath(token,data.room?.id,false,'previsit-start');
  if(url){clearPrevisitIntent();location.assign(url);return;}
 }
 showExisting(token,data);
}
function enablePublicPrevisit(gated){
 if(!publicPrevisit||!publicPrevisitButton||!/^[0-9]{18}$/.test(clinic||'')||query.getAll('clinic').length>1||(query.has('clinic')&&query.get('clinic')!==clinic)||requestedAction==='previsit')return;
 publicPrevisit.hidden=false;
 publicPrevisitButton.onclick=()=>{
  rememberPrevisit();
  const chooseDevice=gated&&form.hidden&&!$('welcome-pair-choice')?.hidden;
  if(chooseDevice){
   state.textContent='예약 전 문진을 쓰려면 가입하거나 기존 대화를 연결해 주세요.';
   $('welcome-pair-signup')?.focus();
  }else if(gated&&form.hidden){
   state.textContent='기기 연결을 마치면 예약 전 문진이 열려요.';
   const verify=$('welcome-code-verify'),identity=$('welcome-code-identity');
   if(verify&&!verify.hidden)$('welcome-code-input')?.focus();
   else if(identity&&!identity.hidden)$('welcome-code-name')?.focus();
  }else{
   state.textContent='보호자와 아이 정보를 등록하면 예약 전 문진이 열려요.';
   $('welcome-name')?.focus();
  }
 };
 if(gated)$('welcome-pair-cancel')?.addEventListener?.('click',clearPrevisitIntent);
}
function showExisting(token,data){
 if(!/^pair-[a-f0-9]{32}$/.test(data.room?.id||''))throw Error('등록한 대화방을 확인할 수 없어요.');
 if(publicPrevisit)publicPrevisit.hidden=true;
 $('welcome-pet-label').textContent=typeof data.room.pet==='string'&&data.room.pet.trim()?data.room.pet.trim():'우리 아이';
 if(requestedAction){chat(token,data.room.id);return;}
 form.hidden=true;profile.hidden=false;state.textContent='';
 open.onclick=()=>chat(token,data.room.id,'');
 for(const b of $('guardian-front-actions').querySelectorAll('button[data-front-care]')){
  const action=b.dataset.frontCare;
  if(['booking','previsit-start','consultation'].includes(action))b.onclick=()=>{if(!$('guardian-front-actions').hidden)chat(token,data.room.id,action);};
 }
 guardianFrontSession={token,room:data.room.id};
 void showFrontBooking(token,data.room.id);
}
function bad(input,message){input.setAttribute('aria-invalid','true');state.textContent=message;input.focus();}
function text(id){return $(id).value.trim();}
for(const input of form.querySelectorAll('input,select'))input.addEventListener('input',()=>input.removeAttribute('aria-invalid'));
form.onsubmit=async e=>{
 e.preventDefault();if(busy||requestedAction==='previsit')return;
 const data={name:text('welcome-name'),phone:text('welcome-phone').replace(/[ -]/g,''),pet:text('welcome-pet'),species:text('welcome-species')};
 if(!data.name)return bad($('welcome-name'),'보호자 이름을 입력해 주세요.');
 if(!/^010[0-9]{8}$/.test(data.phone))return bad($('welcome-phone'),'휴대전화 번호를 확인해 주세요.');
 if(!data.pet)return bad($('welcome-pet'),'아이 이름을 입력해 주세요.');
 if(!['dog','cat'].includes(data.species))return bad($('welcome-species'),'아이 종류를 선택해 주세요.');
 if(!$('welcome-consent').checked||!noticeVersion)return bad($('welcome-consent'),'개인정보 수집과 이용 안내에 동의해 주세요.');
 data.noticeVersion=noticeVersion;data.consent=true;
 const submit=$('welcome-submit');busy=true;submit.disabled=true;state.textContent='보호자 등록을 진행하고 있어요.';
 try{
  const token=typeof navigator.locks?.request==='function'?await navigator.locks.request(key,()=>getToken(true)):getToken(true);
  if(!token)throw Error('브라우저 저장을 허용한 뒤 다시 시도해 주세요.');
  const dataSaved=await api(token,data);if(dataSaved.stage!=='ready')throw Error('등록을 마치지 못했어요.');
  afterVerifiedOnboarding(token,dataSaved);
 }catch(e){state.textContent=e.message;}finally{busy=false;submit.disabled=false;}
};
async function boot(){
 try{const response=await fetch('/api/branded-care/api/direct-care/notice?'+new URLSearchParams({clinic}),{cache:'no-store',redirect:'error'});
 if(!response.ok)throw Error('아직 보호자 등록을 이용할 수 없어요.');
 const n=await response.json();if(!Number.isSafeInteger(n.version)||typeof n.text!=='string'||!n.text.trim())throw Error('등록 안내를 불러오지 못했어요.');
 noticeVersion=n.version;$('welcome-collection-notice').textContent=n.text;
 if(n.clinicName){$('welcome-clinic').textContent=n.clinicName;document.title=n.clinicName+' · 24시 보호자 건강관리실';}
 const home=new URL('/unified-1225/clinic-homepage/',location.origin);
 home.searchParams.set('clinic',clinic);$('welcome-home').href=home.href;
 const token=getToken();let current='';
 const pairing=document.body?.dataset.devicePair==='on';
 const linkOptions={clinic,showRoom:(bearer,data)=>{if(!requestedAction&&hasPrevisitIntent())afterVerifiedOnboarding(bearer,data);else chat(bearer,data.room.id);},fetchIntake:api,form};
 if(pairing&&/^#(?:connect|receive)=[a-f0-9]{32}$/.test(location.hash)){
  history.replaceState(null,'',location.pathname+location.search);
 }
 if(token){const d=await api(token);if(d.stage==='ready'){current=token;showExisting(token,d);if(!requestedAction)enableWelcomePcCheck({token,room:d.room.id});}else if(d.stage==='pet'&&d.name)$('welcome-name').value=d.name;}
 if(pairing&&!current&&!location.hash)enableWelcomePcCheck(null);
 const gated=pairing&&mountGuardianDeviceLink({...linkOptions,token:current});
 if(!current&&requestedAction==='previsit'){form.hidden=true;state.textContent='기존 병원 대화가 있는 기기에서 링크를 열거나 기존 대화를 연결해 주세요.';}else if(!current&&!gated)form.hidden=false;
 if(!current)enablePublicPrevisit(gated);}
 catch(e){state.textContent=e.message;$('welcome-retry').hidden=false;}
}
$('welcome-retry').onclick=()=>{$('welcome-retry').hidden=true;state.textContent='';void boot();};void boot();
