import {createGuardianRequestClient} from './request-contract.mjs';

const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x);
const labels={RECEIVED:'접수됨',REVIEWING:'병원 확인 중',REPLIED:'답변 등록됨',CANCELLED:'취소됨'};
const kind=x=>x==='BOOKING'?'예약 요청':'문의';
const stamp=x=>{const n=new Date(x);return Number.isFinite(n.getTime())?new Intl.DateTimeFormat('ko-KR',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Seoul'}).format(n):'';};
const sha=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('');
const errorText=e=>(e?.status===401 && e.authRequired !== false)?'로그인이 만료됐습니다. 다시 로그인해 주세요.':e?.status===403?'현재 계정 또는 병원의 접근 권한을 확인해 주세요.':e?.status===409?'내용이나 동의 안내가 변경되었습니다. 목록을 다시 확인해 주세요.':'서버 처리 결과를 확인하지 못했습니다. 같은 요청으로 다시 확인하거나 새로고침해 주세요.';

export function mountGuardianRequests({host,client,role='guardian',scope=null,isCurrent=()=>true,onExpired=()=>{},onCounts=()=>{}}) {
  if(!host?.ownerDocument||!['guardian','owner'].includes(role)||role==='owner'&&(!uuid(scope?.hospitalId)||!uuid(scope?.roomId)))throw new TypeError('GUARDIAN_REQUEST_SCOPE_INVALID');
  const doc=host.ownerDocument,controller=new AbortController(),api=createGuardianRequestClient(client),root=doc.createElement('section');
  root.className='gcare-requests';host.append(root);
  let alive=true,epoch=0,context=null,selected=null,activeDetail=null,pendingAction=null;
  const current=()=>alive&&!controller.signal.aborted&&client.signedIn&&isCurrent();
  function el(tag,text,parent=root){const v=doc.createElement(tag);if(text!==undefined)v.textContent=text;parent.append(v);return v;}
  function button(parent,text,action){const v=el('button',text,parent);v.type='button';v.addEventListener('click',()=>void action());return v;}
  function field(parent,label,tag='input'){const l=el('label',label,parent),v=el(tag,undefined,l);return v;}
  const title=el('h2',role==='owner'?'보호자 문의·예약 요청':'병원에 문의·예약 요청');
  el('p','예약 요청은 예약 확정이 아닙니다. 병원의 답변을 확인해 주세요.');
  const status=el('p','서버 연결과 현재 권한을 확인하고 있습니다.');status.setAttribute('role','status');
  const refresh=button(root,'새로고침',()=>load());
  const composer=el('div'),list=el('ul'),more=button(root,'더 보기',()=>loadList(nextCursor)),detail=el('section');
  more.hidden=true;let nextCursor=null,listBusy=false;
  const ownerScope=()=>({hospitalId:scope.hospitalId,roomId:scope.roomId});
  function closeDetail(){activeDetail?.abort();activeDetail=null;selected=null;detail.replaceChildren();pendingAction=null;}
  function fail(e){if(!current())return;if((e?.status===401 && e.authRequired !== false)){dispose();onExpired();}else status.textContent=errorText(e);}
  async function call(op,payload={},signal=controller.signal){const n=epoch,r=await api(op,payload,signal);if(!current()||n!==epoch||signal.aborted)throw new DOMException('화면 변경','AbortError');return r;}
  function checkedRecord(r,requestId){
    if(!uuid(r?.id)||!uuid(r.hospitalId)||typeof r.hospitalName!=='string'||!['INQUIRY','BOOKING'].includes(r.kind)||!Object.hasOwn(labels,r.status)||!Number.isSafeInteger(r.revision)||r.revision<1||
       requestId&&r.id!==requestId||role==='owner'&&r.hospitalId!==scope.hospitalId)throw new TypeError('GUARDIAN_REQUEST_RESPONSE_INVALID');
    return r;
  }
  function summary(r){return kind(r.kind)+' · '+labels[r.status]+' · '+r.hospitalName+' · '+stamp(r.createdAt);}
  async function loadList(beforeId){
    if(!current()||listBusy)return;listBusy=true;more.disabled=refresh.disabled=true;
    try{
      const r=await call(role==='owner'?'inbox':'own_list',{...(role==='owner'?ownerScope():{}),...(beforeId?{beforeId}:{})});
      if(!Array.isArray(r.entries)||r.entries.length>50)throw new TypeError('GUARDIAN_REQUEST_RESPONSE_INVALID');
      const rows=r.entries.map(x=>checkedRecord(x));if(!beforeId){list.replaceChildren();closeDetail();}
      for(const row of rows){const li=el('li',undefined,list);button(li,summary(row),()=>open(row.id));}
      nextCursor=r.hasMore===true&&uuid(r.nextCursor)?r.nextCursor:null;more.hidden=!nextCursor;
      status.textContent=list.children.length?'조회한 요청 '+list.children.length+'건'+(nextCursor?' · 다음 목록이 있습니다.':''):'현재 조회할 수 있는 요청이 없습니다.';
      // This is a page count, not an invented total across health/chat sources.
      if(!beforeId)onCounts({inquiry:rows.filter(r=>r.kind==='INQUIRY').length,booking:rows.filter(r=>r.kind==='BOOKING').length,limited:true,hasMore:!!nextCursor,available:context?.available===true});
    }catch(e){if(e.name!=='AbortError')fail(e);}finally{listBusy=false;if(current())more.disabled=refresh.disabled=false;}
  }
  async function open(id){
    if(!current()||!uuid(id))return;closeDetail();selected=id;activeDetail=new AbortController();const signal=AbortSignal.any([controller.signal,activeDetail.signal]);
    try{const r=await call(role==='owner'?'owner_record':'own_record',{...(role==='owner'?ownerScope():{}),requestId:id},signal);renderRecord(checkedRecord(r.record,id),signal);}catch(e){if(e.name!=='AbortError'){closeDetail();fail(e);}}
  }
  function renderRecord(r,signal){
    detail.replaceChildren();const heading=el('h3',kind(r.kind)+' 상세',detail);heading.tabIndex=-1;el('p',summary(r),detail);
    if(typeof r.text!=='string'||r.text.length>3000||!Array.isArray(r.replies))throw new TypeError('GUARDIAN_REQUEST_RESPONSE_INVALID');
    el('p',r.text,detail).className='gc-prewrap';
    if(r.kind==='BOOKING')el('p','희망 일시: '+r.desiredDate+' '+r.desiredTime+' (한국 시간) · 예약 요청',detail);
    for(const reply of r.replies){if(!uuid(reply?.id)||typeof reply.text!=='string'||reply.text.length>3000)throw new TypeError('GUARDIAN_REQUEST_RESPONSE_INVALID');const box=el('article',undefined,detail);el('h4','병원 답변 · '+stamp(reply.createdAt),box);el('p',reply.text,box).className='gc-prewrap';}
    const feedback=el('p','',detail);feedback.setAttribute('role','status');const controls=el('fieldset',undefined,detail);
    const write=async(op,payload)=>{
      if(!current()||signal.aborted||controls.disabled)return;
      const fingerprint=JSON.stringify({op,payload});
      if(pendingAction&&pendingAction.fingerprint!==fingerprint){feedback.textContent='이전 요청의 결과를 먼저 확인해 주세요. 목록을 새로고침할 수 있습니다.';return;}
      pendingAction??={fingerprint,key:crypto.randomUUID()};controls.disabled=true;feedback.textContent='서버 처리 결과를 확인하고 있습니다.';
      try{const answer=await call(op,{...payload,requestKey:pendingAction.key},signal);pendingAction=null;
        if(op==='withdraw'){if(answer.withdrawn!==true||answer.requestId!==r.id)throw new TypeError('GUARDIAN_REQUEST_RESPONSE_INVALID');closeDetail();status.textContent='이 요청의 동의를 철회했습니다.';await loadList();}
        else{const record=checkedRecord(answer.record,r.id);renderRecord(record,signal);status.textContent='서버 처리 내용을 확인했습니다.';}
      }catch(e){if(e.name!=='AbortError'){feedback.textContent=errorText(e);if([401,403,404].includes(e.status)){closeDetail();fail(e);}}}finally{if(current()&&!signal.aborted)controls.disabled=false;}
    };
    if(role==='owner'&&r.status!=='CANCELLED'){
      if(r.status==='RECEIVED')button(controls,'접수 확인',()=>write('acknowledge',{...ownerScope(),requestId:r.id,revision:r.revision}));
      const form=el('form',undefined,controls),reply=field(form,'보호자에게 보일 답변','textarea');reply.required=true;reply.maxLength=3000;reply.rows=4;
      const submit=el('button','답변 등록',form);submit.type='submit';form.addEventListener('submit',event=>{event.preventDefault();if(form.reportValidity())void write('reply',{...ownerScope(),requestId:r.id,revision:r.revision,text:reply.value.trim(),confirmed:true});});
    }
    if(role==='guardian'){
      if(r.status!=='CANCELLED')button(controls,'요청 취소',()=>write('cancel',{requestId:r.id,revision:r.revision}));
      const disclosure=el('details',undefined,controls);el('summary','이 요청의 동의 철회',disclosure);el('p','동의를 철회하면 이 요청의 일반 열람과 병원 처리가 중단됩니다. 회원 계정과 다른 요청은 유지됩니다.',disclosure);button(disclosure,'동의 철회',()=>write('withdraw',{requestId:r.id}));
    }
    heading.focus();
  }
  async function buildForm(hospitals){
    composer.replaceChildren();
    const valid=[];
    for(const h of hospitals){const p=h?.policy;if(!uuid(h?.hospitalId)||typeof h.hospitalName!=='string'||!uuid(p?.policyVersionId)||typeof p.noticeText!=='string'||!p.noticeText.trim()||p.noticeText.length>20000||await sha(p.noticeText)!==p.noticeSha256||!(Date.parse(p.expiresAt)>Date.now()))continue;valid.push(h);}
    if(!current())return;
    if(!valid.length){el('p','문의·예약 요청을 받을 준비가 확인된 병원이 없습니다. 기존 병원 문의방은 그대로 이용할 수 있습니다.',composer);return;}
    const form=el('form',undefined,composer),fields=el('fieldset',undefined,form);el('legend','새 문의·예약 요청',fields);
    const hospital=field(fields,'보낼 병원','select');el('option','병원을 선택해 주세요',hospital).value='';for(const h of valid)el('option',h.hospitalName,hospital).value=h.hospitalId;
    if(scope?.hospitalId&&valid.some(h=>h.hospitalId===scope.hospitalId))hospital.value=scope.hospitalId;
    const type=field(fields,'요청 종류','select');for(const [value,label]of[['INQUIRY','문의'],['BOOKING','예약 요청']])el('option',label,type).value=value;
    const desired=el('div',undefined,fields),day=field(desired,'예약 희망일'),hour=field(desired,'예약 희망 시간');day.type='date';hour.type='time';
    const text=field(fields,'문의 내용','textarea');text.required=true;text.maxLength=3000;text.rows=5;
    const notice=el('div',undefined,fields),allow=field(fields,'선택한 병원에 이 요청 내용을 제공하는 데 동의합니다.'),disclose=field(fields,'병원 답변을 이 요청 내역에서 확인하는 데 동의합니다.');allow.type=disclose.type='checkbox';allow.required=disclose.required=true;
    const feedback=el('p','',form);feedback.setAttribute('role','status');const submit=el('button','동의하고 요청',form);submit.type='submit';let attempt=null,busy=false;
    const update=()=>{desired.hidden=type.value!=='BOOKING';day.required=hour.required=type.value==='BOOKING';};
    const updateNotice=()=>{allow.checked=disclose.checked=false;notice.replaceChildren();const h=valid.find(h=>h.hospitalId===hospital.value);if(h){el('h3',h.hospitalName+'에 제공할 내용',notice);el('p',h.policy.noticeText,notice).className='gc-prewrap';}};
    type.addEventListener('change',update);hospital.addEventListener('change',updateNotice);update();updateNotice();
    form.addEventListener('submit',async event=>{
      event.preventDefault();if(busy||!current()||!form.reportValidity())return;
      if(!attempt){const h=valid.find(h=>h.hospitalId===hospital.value);if(!h||!allow.checked||!disclose.checked)return;attempt={hospitalId:h.hospitalId,kind:type.value,text:text.value.trim(),...(type.value==='BOOKING'?{desiredDate:day.value,desiredTime:hour.value}:{}),requestKey:crypto.randomUUID(),consent:{accepted:true,replyDisclosure:true,policyVersionId:h.policy.policyVersionId,noticeSha256:h.policy.noticeSha256}};}
      busy=true;fields.disabled=submit.disabled=true;feedback.textContent='서버에 요청을 저장하고 있습니다.';
      try{const answer=await call('submit',attempt),record=checkedRecord(answer.record);if(record.hospitalId!==attempt.hospitalId||record.kind!==attempt.kind)throw new TypeError('GUARDIAN_REQUEST_RESPONSE_INVALID');attempt=null;form.reset();update();updateNotice();fields.disabled=false;feedback.textContent='요청을 저장했습니다. 예약은 병원 답변을 확인해 주세요.';await loadList();await open(record.id);}
      catch(e){if(e.name!=='AbortError'){feedback.textContent=errorText(e);submit.textContent='같은 요청 다시 확인';if([401,403].includes(e.status))fail(e);}}
      finally{busy=false;if(current()){submit.disabled=false;if(!attempt)fields.disabled=false;}}
    });
  }
  async function load(){
    if(!current()||refresh.disabled)return;epoch++;const run=epoch;refresh.disabled=true;context=null;closeDetail();composer.replaceChildren();list.replaceChildren();more.hidden=true;status.textContent='현재 계정과 병원의 연결 상태를 확인하고 있습니다.';
    try{context=await call('context');
      if(role==='owner'){
        if(!Array.isArray(context.ownerHospitals)||!context.ownerHospitals.some(h=>h.hospitalId===scope.hospitalId&&h.roomId===scope.roomId)){status.textContent='현재 병원 원장 권한 또는 문의·예약 연결 상태를 확인할 수 없습니다.';return;}
      }else if(context.guardianEligible!==true){status.textContent='현재 계정의 보호자 회원 상태를 확인할 수 없습니다.';return;}
      if(role==='guardian')await buildForm(context.available===true&&Array.isArray(context.hospitals)?context.hospitals:[]);
      if(!current()||run!==epoch)return;
      await loadList();
    }catch(e){if(e.name!=='AbortError')fail(e);}finally{if(current()&&run===epoch)refresh.disabled=false;}
  }
  function dispose(){alive=false;epoch++;controller.abort();closeDetail();context=null;root.replaceChildren();root.remove();}
  void load();return {dispose,refresh:load};
}
