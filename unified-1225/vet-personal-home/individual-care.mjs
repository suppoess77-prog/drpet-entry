import {OPERATING_ORIGIN} from '../config.mjs';
const clinicLabels={question:'건강 문의',intake:'상태·문진',visit:'방문 상담 문의'};
const speciesLabels={dog:'강아지',cat:'고양이',other:'기타'};
const newKey=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
const timestamp=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
const create=(doc,tag,text='',props={})=>{const e=doc.createElement(tag);e.textContent=text;for(const [k,v] of Object.entries(props))if(k.startsWith('aria-'))e.setAttribute(k,v);else e[k]=v;return e;};
function field(doc,name,input){const label=create(doc,'label',name,{className:'vcare-field'});label.append(input);return label;}
function select(doc,options){const e=create(doc,'select');for(const [value,label] of Object.entries(options))e.append(create(doc,'option',label,{value}));return e;}
function ui(doc,type,label,attributes){return create(doc,type,label,attributes);}
function btn(doc,label,type='button'){return ui(doc,'button',label,{className:'vcare-button',type});}
function status(doc){return ui(doc,'p','',{className:'vcare-muted','aria-live':'polite'});}
const mediaTypes=new Set(['image/jpeg','image/png','image/webp','audio/webm','audio/ogg','audio/mp4','audio/mpeg']);
function addMedia(doc,form){
 const file=ui(doc,'input','',{type:'file',accept:[...mediaTypes].join(',')});
 const controls=ui(doc,'div','',{className:'vcare-actions'}),record=btn(doc,'음성 녹음'),stop=btn(doc,'녹음 완료'),note=status(doc);stop.hidden=true;
 let captured=null,recorder=null;
 file.onchange=()=>{captured=null;note.textContent=file.files[0]?'첨부: '+file.files[0].name:'';};
 record.onclick=async()=>{
  if(recorder||!globalThis.MediaRecorder||!navigator.mediaDevices?.getUserMedia){note.textContent='녹음 대신 음성 파일을 첨부해 주세요.';return;}
  let stream;try{
   stream=await navigator.mediaDevices.getUserMedia({audio:true});
   if(!form.isConnected){stream.getTracks().forEach(t=>t.stop());return;}
   const type=[...mediaTypes].filter(x=>x.startsWith('audio/')).find(x=>MediaRecorder.isTypeSupported(x));
   if(!type)throw Error('unsupported');
   const next=new MediaRecorder(stream,{mimeType:type,audioBitsPerSecond:32000}),parts=[];
   recorder=next;record.disabled=true;stop.hidden=false;
   let elapsed=0;const timer=setInterval(()=>{elapsed++;if(elapsed>=90||!form.isConnected){clearInterval(timer);if(next.state==='recording')next.stop();}},1000);
   next.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};
   next.onstop=()=>{clearInterval(timer);stream.getTracks().forEach(t=>t.stop());captured=new Blob(parts,{type});file.value='';recorder=null;record.disabled=false;stop.hidden=true;note.textContent=captured.size?'녹음이 첨부됐어요.':'녹음이 비었어요. 다시 녹음해 주세요.';};
   next.start();
  }catch{stream?.getTracks().forEach(t=>t.stop());note.textContent='마이크를 열지 못했어요. 음성 파일을 첨부할 수 있어요.';}
 };
 stop.onclick=()=>{if(recorder?.state==='recording')recorder.stop();};
 controls.append(record,stop);form.append(field(doc,'사진·음성 첨부 (선택, 1MB 이하)',file),controls,note);
 return{async read(){
  if(recorder)throw Error('녹음을 완료한 뒤 보내 주세요.');
  const blob=file.files[0]||captured;if(!blob||!blob.size)return undefined;
  const type=blob.type.split(';')[0];if(!mediaTypes.has(type)||blob.size>1048576)throw Error('지원되는 사진·음성 파일을 1MB 이하로 첨부해 주세요.');
  const bytes=new Uint8Array(await blob.arrayBuffer());let raw='';
  for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return{type,data:btoa(raw)};
 },clear(){captured=null;file.value='';note.textContent='';}};
}
function chat(doc,rows,getMedia){const list=ui(doc,'ol','',{className:'vcare-log','aria-label':'상담 내용'});
 for(const m of rows||[]){const item=ui(doc,'li','',{className:m.actor==='vet'?'vcare-vet':''});item.append(ui(doc,'strong',m.actor==='vet'?'수의사':'보호자'),ui(doc,'time',Number.isFinite(Date.parse(m.time))?timestamp.format(new Date(m.time)):''),ui(doc,'p',m.body));
  if(getMedia&&mediaTypes.has(m.mediaType)){const photo=m.mediaType.startsWith('image/'),show=btn(doc,photo?'첨부 사진 보기':'첨부 음성 듣기');item.append(show);
   show.onclick=async()=>{show.disabled=true;
    try{const x=await getMedia(m.id);if(!show.isConnected)return;if(x.type!==m.mediaType)throw Error('bad type');
     const bytes=Uint8Array.from(atob(x.data),c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([bytes],{type:x.type})),view=ui(doc,photo?'img':'audio','',photo?{alt:'상담에 첨부된 사진',className:'vcare-photo'}:{controls:true});view.src=url;setTimeout(()=>URL.revokeObjectURL(url),120000);show.replaceWith(view);
    }catch{if(show.isConnected){show.textContent='첨부 다시 열기';show.disabled=false;}}
   };
  }
  list.append(item);
 }
 return list;
}
async function guestCall(payload){
 const r=await fetch(OPERATING_ORIGIN+'/functions/v1/doctorpet-vet-care',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...payload,mode:'guardian'}),credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(18000)});
 let x;try{x=await r.json();}catch{throw Error('일시적으로 접속하지 못했어요. 다시 시도해 주세요.');}
 if(!r.ok)throw Error(x.error||'건강관리실을 열지 못했어요.');
 return x;
}
export function mountPersonalGuardian(host,slug){
 const doc=host.ownerDocument,root=ui(doc,'section','',{className:'vcare',id:'personal-inquiry'}),note=status(doc),body=ui(doc,'div',''),nav=ui(doc,'div','',{className:'vcare-actions'});
 const first=btn(doc,'처음 이용하기'),again=btn(doc,'내 대화 이어가기');nav.append(first,again);
 root.append(ui(doc,'h2','보호자 문의'),nav,note,body);host.replaceChildren(root);
 const cacheKey='dp-vet-care-v1:'+slug;
 const save=pair=>{try{sessionStorage.setItem(cacheKey,JSON.stringify(pair));}catch{}};
 const saved=()=>{try{return JSON.parse(sessionStorage.getItem(cacheKey));}catch{return null;}};
 let version=0,inFlight=false,draftPair=null;
 async function run(ticket,fn,success){
  if(inFlight||ticket!==version)return;
  inFlight=true;note.textContent='확인하고 있어요.';
  try{const x=await fn();if(ticket===version){note.textContent='';success(x);}}
  catch(e){if(ticket===version)note.textContent=e.message||'다시 시도해 주세요.';}
  finally{inFlight=false;}
 }
 const help='펫스니즈(닥터펫)는 상담을 연결하기 위해 반려동물 이름·종류, 문의 내용, 첨부와 답변을 보관해요. 문의는 이 페이지의 수의사에게만 전달되며 접수 후 90일 동안 열 수 있어요. 보호자 연락처나 사람의 건강정보는 적지 마세요.';
 function showStart(){
  const round=++version;note.textContent='';
  const form=ui(doc,'form','',{className:'vcare-form'});
  const pet=ui(doc,'input','',{required:true,maxLength:60,autocomplete:'off'}),animal=select(doc,speciesLabels),category=select(doc,clinicLabels);
  const message=ui(doc,'textarea','',{required:true,maxLength:4000,rows:4,placeholder:'언제부터 어떤 변화가 있었는지 적어 주세요.'});
  const consent=ui(doc,'input','',{type:'checkbox',required:true});const label=ui(doc,'label',' 이용 안내를 확인했어요.',{className:'vcare-consent'});label.prepend(consent);
  form.append(field(doc,'반려동물 이름',pet),field(doc,'종류',animal),field(doc,'문의 유형',category),field(doc,'문의 내용',message));const attach=addMedia(doc,form);form.append(ui(doc,'p',help,{className:'vcare-muted'}),label,btn(doc,'문의 보내기','submit'));body.replaceChildren(form);
  form.onsubmit=e=>{e.preventDefault();if(!consent.checked||inFlight)return;
   if(!draftPair)draftPair={id:crypto.randomUUID(),key:newKey(),message:crypto.randomUUID()};
   const pair={id:draftPair.id,key:draftPair.key};
   void run(round,async()=>guestCall({...pair,slug,message:draftPair.message,op:'start',pet:pet.value,species:animal.value,category:category.value,body:message.value,notice:1,media:await attach.read()}),x=>{draftPair=null;save(pair);showChat(pair,x);});
  };
 }
 function showResume(){
  const round=++version;note.textContent='';
  const pair=saved(),form=ui(doc,'form','',{className:'vcare-form'}),input=ui(doc,'input','',{required:true,autocomplete:'off',maxLength:110,value:pair?.id&&pair?.key?pair.id+'.'+pair.key:'',spellcheck:false});
  form.append(field(doc,'이어보기 코드',input),ui(doc,'p','다른 기기에서는 처음 접수했을 때 복사한 코드를 붙여 넣어 주세요. 코드는 다른 사람에게 보내지 마세요.',{className:'vcare-muted'}),btn(doc,'대화 열기','submit'));body.replaceChildren(form);
  form.onsubmit=e=>{e.preventDefault();const match=/^([a-f0-9-]{36})\.([a-f0-9]{64})$/i.exec(input.value.trim());if(!match){note.textContent='이어보기 코드 형식을 확인해 주세요.';return;}
   const credentials={id:match[1],key:match[2].toLowerCase()};
   void run(round,()=>guestCall({...credentials,slug,op:'open'}),x=>{save(credentials);showChat(credentials,x);});
  };
 }
 function showChat(pair,x){
  const round=++version,form=ui(doc,'form','',{className:'vcare-form'}),message=ui(doc,'textarea','',{required:true,maxLength:4000,rows:3}),code=ui(doc,'input','',{readOnly:true,value:pair.id+'.'+pair.key}),details=ui(doc,'details',''),tools=ui(doc,'div','',{className:'vcare-actions'}),copy=btn(doc,'이어보기 코드 복사'),refresh=btn(doc,'답변 새로고침');
  details.append(ui(doc,'summary','다른 기기에서 이어보기'),field(doc,'이어보기 코드',code),copy);
  copy.onclick=async()=>{try{await navigator.clipboard.writeText(code.value);note.textContent='이어보기 코드를 복사했어요.';}catch{code.select();note.textContent='코드를 직접 복사해 주세요.';}};
  const getMedia=message=>guestCall({...pair,slug,op:'media',message});
  refresh.onclick=()=>void run(round,()=>guestCall({...pair,slug,op:'open'}),next=>{const old=body.querySelector('.vcare-log');if(old)old.replaceWith(chat(doc,next.messages,getMedia));});
  tools.append(refresh);form.append(field(doc,'메시지 남기기',message));const attach=addMedia(doc,form);form.append(btn(doc,'보내기','submit'));
  body.replaceChildren(ui(doc,'h3',x.pet+' · '+(clinicLabels[x.category]||'보호자 문의')),chat(doc,x.messages,getMedia),tools,form,details);
  let messageId;
  form.onsubmit=e=>{e.preventDefault();messageId??=crypto.randomUUID();
   void run(round,async()=>guestCall({...pair,slug,op:'send',message:messageId,body:message.value,media:await attach.read()}),next=>{messageId=null;message.value='';attach.clear();body.querySelector('.vcare-log').replaceWith(chat(doc,next.messages,getMedia));});
  };
 }
 first.onclick=showStart;again.onclick=showResume;
 return{start:()=>{showStart();root.scrollIntoView({block:'start',behavior:'smooth'});}};
}
export function mountVetInbox(host,{request,isCurrent}){
 const doc=host.ownerDocument,root=ui(doc,'section','',{className:'vcare'}),note=status(doc),layout=ui(doc,'div','',{className:'vcare-layout'}),list=ui(doc,'section','',{className:'vcare-inbox','aria-label':'상담 목록'}),room=ui(doc,'section','',{className:'vcare-room','aria-label':'선택한 상담'}),tools=ui(doc,'div','',{className:'vcare-actions'}),refresh=btn(doc,'새로고침'),query=ui(doc,'input','',{type:'search',placeholder:'반려동물 이름으로 찾기'});
 tools.append(refresh);layout.append(list,room);root.append(ui(doc,'h2','내 상담함'),tools,note,layout);host.replaceChildren(root);
 let chosen=null, revoked=false,rows=[], mode='all';
 const current=()=>!revoked&&isCurrent()&&host.isConnected;
 function draw(){
  const filters=ui(doc,'div','',{className:'vcare-actions'});for(const [k,label] of [['all','전체'],['unread','새 문의']]){const b=btn(doc,label);b.setAttribute('aria-pressed',String(mode===k));b.onclick=()=>{mode=k;draw();};filters.append(b);}
  list.replaceChildren(ui(doc,'h3','보호자·반려동물 목록'),filters,query);
  const shown=rows.filter(x=>(mode!=='unread'||x.unread)&&x.pet.toLowerCase().includes(query.value.trim().toLowerCase()));
  if(!shown.length){list.append(ui(doc,'p','표시할 문의가 없어요.',{className:'vcare-muted'}));return;}
  for(const x of shown){const b=btn(doc,x.pet+' · '+(clinicLabels[x.category]||'문의')+(x.unread?' · 새 문의':''));b.className='vcare-row';b.setAttribute('aria-pressed',String(chosen===x.id));b.onclick=()=>void open(x.id);list.append(b);}
 }
 query.oninput=draw;
 async function load(){
  try{const res=await request({op:'inbox'});if(!current())return;rows=res.threads;draw();}
  catch(e){if(current())note.textContent=e.message;}
 }
 async function open(id){
  chosen=id;draw();room.replaceChildren(ui(doc,'p','문의 내용을 불러오고 있어요.'));
  try{const x=await request({op:'open',id});if(!current()||chosen!==id)return;
   const form=ui(doc,'form','',{className:'vcare-form'}),message=ui(doc,'textarea','',{required:true,maxLength:4000,rows:3}),state=status(doc),send=btn(doc,'답변 보내기','submit');
   const getMedia=message=>request({op:'media',id,message});
   form.append(field(doc,'답변',message));const attach=addMedia(doc,form);form.append(send,state);room.replaceChildren(ui(doc,'h3',x.pet+' · '+(clinicLabels[x.category]||'문의')),chat(doc,x.messages,getMedia),form);
   let key=null;
   form.onsubmit=async e=>{e.preventDefault();if(!current()||chosen!==id||send.disabled)return;
    key??=crypto.randomUUID();send.disabled=true;
    try{const next=await request({op:'send',id,message:key,body:message.value,media:await attach.read()});if(!current()||chosen!==id)return;key=null;message.value='';attach.clear();room.querySelector('.vcare-log').replaceWith(chat(doc,next.messages,getMedia));state.textContent='답변을 보냈어요.';void load();}
    catch(err){if(current()&&chosen===id)state.textContent=err.message;}
    finally{send.disabled=false;}
   };
   void load();
  }catch(e){if(current()&&chosen===id)room.replaceChildren(ui(doc,'p',e.message));}
 }
 refresh.onclick=()=>{if(chosen)void open(chosen);else void load();};room.append(ui(doc,'p','왼쪽 목록에서 문의를 선택해 주세요.',{className:'vcare-muted'}));void load();
 return{dispose(){revoked=true;root.remove();}};
}
