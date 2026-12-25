const idPattern=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const speciesNames={dog:'강아지',cat:'고양이',other:'기타'};
const statusNames={empty:'미작성',received:'문진 도착',reviewed:'확인 완료'};
const visitFormat=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
export function guardianPhoneHref(phone){
 if(typeof phone!=='string'||!/^[0-9+ ()-]+$/.test(phone))return null;
 const display=phone.replace(/[ ()-]/g,'');
 return /^\+?[0-9]{8,15}$/.test(display)?'tel:'+display:null;
}
export function visitDisplay(value,desired=false){
 if(typeof value!=='string')return '';
 if(desired&&/^\d{4}-\d{2}-\d{2}$/.test(value))return value;
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))return '';
 const d=new Date(value+':00+09:00');return Number.isFinite(+d)?visitFormat.format(d):'';
}
export const ownerIntakeLabel=state=>Object.hasOwn(statusNames,state)?statusNames[state]:'';
export const ownerIntakeArrivalLabel=kind=>kind==='confirmed'?'새 문진 도착':kind==='consultation'?'새 예약 상담 도착':'';
export function mountOwnerIntakeSummary(host,{fallback,request,active,onReviewed,caseId=null}){
 const doc=host.ownerDocument;
 let snapshot=null,action=false,run=0,expanded=false;
 const make=(tag,text,parent=host)=>{const node=doc.createElement(tag);node.textContent=text;parent.append(node);return node;};
 const valid=()=>active()&&host.isConnected;
 function paint(error=''){
  host.replaceChildren();host.setAttribute('data-expanded',String(expanded));
  const record=snapshot?.intake,desired=record?.kind==='consultation'||snapshot?.visitDateKind==='desired',pet=record?.pet;
  const when=visitDisplay(record?.visitAt||snapshot?.visitAt,desired);
  const visitType=snapshot?.bookingStatus==='cancelled'?'취소 ':snapshot?.bookingStatus==='pending'||snapshot?.bookingStatus==='proposed'?'조율 ':desired?'희망 ':'확정 ';
  const animal=pet&&idPattern.test(pet.id||'')&&typeof pet.name==='string'
   ?pet.name+' · '+(Object.hasOwn(speciesNames,pet.species)?speciesNames[pet.species]:'종 미기재'):'반려동물 연결 없음';
  const lead=make('div','');lead.className='gc-intake-line';
  const date=make('strong',(when?visitType+when:desired?'희망일 없음':'확정 일시 없음')+' / '+animal,lead);
  date.title=date.textContent;
  const contact=make('div','');contact.className='gc-intake-line';
  const guardian=snapshot?.guardian||fallback;
  const name=make('span',guardian.name||'보호자',contact);name.title=name.textContent;
  const phone=guardianPhoneHref(guardian.phone);
  if(phone){const a=make('a',guardian.phone,contact);a.href=phone;a.setAttribute('aria-label','보호자에게 전화');}
  const arrival=snapshot?.state==='received'?ownerIntakeArrivalLabel(record?.kind):'';
  const label=arrival||ownerIntakeLabel(snapshot?.state);
  if(label){const status=make('strong',label,contact);status.className='gc-intake-state'+(arrival?' gc-intake-arrival':'');}
  const toggle=make('button',expanded?'문진 접기':'문진 펼치기',lead);toggle.type='button';toggle.className='gc-intake-toggle';
  toggle.setAttribute('aria-expanded',String(expanded));toggle.onclick=()=>{expanded=!expanded;paint(error);host.querySelector?.('.gc-intake-toggle')?.focus();};
  if(error||!snapshot){const notice=make('p',error||'예약 문진을 불러오는 중입니다.');notice.style.margin='4px 0';notice.setAttribute('role','status');}
  if(!snapshot||!expanded)return;
  const heading=make('h3',caseId?'선택한 예약 문진·상담':'예약 문진·상담 · 최근 접수');heading.style.cssText='font-size:15px;margin:6px 0';
  if(!snapshot.intake){
   const when=visitDisplay(snapshot.visitAt,desired);
   if(when)make('p',visitType.trim()+' 진료 · '+when).style.margin='5px 0';
   if(!caseId&&fallback.textIntake?.status==='ready'&&typeof fallback.textIntake.summary==='string'){
    make('p','기존 문의 · 예약·반려동물 연결은 확인되지 않았습니다.').style.margin='6px 0 2px';
    make('p',fallback.textIntake.summary).style.margin='2px 0';
   }
   return;
  }
  const legacy=record.legacy===true;
  const type=desired?'예약 문의·상담':legacy?'기존 예약 전 문진':'예약 전 문진';
  make('p',type).style.cssText='font-weight:700;margin:6px 0 3px';
  const time=visitDisplay(record.visitAt,desired);
  make('p',(desired?'희망 방문일':'문진 작성 당시 확정 일시')+' · '+(time||'연결된 일시 없음')).style.margin='2px 0';
  if(pet&&idPattern.test(pet.id||'')&&typeof pet.name==='string'){
   const species=Object.hasOwn(speciesNames,pet.species)?speciesNames[pet.species]:'종 미기재';
   make('p','반려동물 · '+[pet.name,species,pet.breed||'품종 미기재',pet.age==null?'나이 미기재':pet.age+'세'].join(' · ')).style.margin='2px 0';
  }else make('p','반려동물 · 확인된 연결 정보 없음').style.margin='2px 0';
  if(typeof record.text==='string'){
   const lines=record.text.split('\n');
   if(/^\[예약 (전 문진|문의·상담)\]$/.test(lines[0]))lines.shift();
   const text=lines.filter(x=>!(x.startsWith('대상 반려동물: ')&&pet)&&!(time&&(x.startsWith('예약: ')||x.startsWith('희망 방문일: ')))).join('\n');
   make('p',text).style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;margin:7px 0';
  }
  if(snapshot.state==='received'&&idPattern.test(record.id||'')&&record.reviewable!==false){
   const ack=make('button',action?'확인 저장 중…':'확인 완료');ack.type='button';ack.className='gc-button';ack.disabled=action;
   ack.style.cssText='min-height:38px;font-size:13px;margin-top:4px';
   ack.onclick=async()=>{
    if(action||!valid())return;
    const id=record.id;action=true;paint();
    try{
     const r=await request({method:'POST',headers:{'Content-Type':'application/json',...(caseId?{'X-DoctorPet-Intake-Case':caseId}:{})},body:JSON.stringify({id})});
     const data=await r.json();
     if(!valid())return;
     if(!r.ok||data?.id!==id||data.state!=='reviewed')throw Error();
     snapshot={...snapshot,state:'reviewed'};
     action=false;paint();onReviewed?.();void read();
    }catch{if(valid()){action=false;paint('확인 완료를 저장하지 못했습니다. 다시 시도해 주세요.');}}
   };
  }
 }
 async function read(){
  const n=++run;
  try{
   const r=await request(caseId?{headers:{'X-DoctorPet-Intake-Case':caseId}}:{});
   const data=await r.json();
   if(!valid()||n!==run)return;
   if(!r.ok||(caseId&&data?.caseId!==caseId)||!ownerIntakeLabel(data?.state)||typeof data.guardian?.name!=='string')throw Error();
   snapshot=data;paint();
  }catch{if(valid()&&n===run)paint('문진 요약을 불러오지 못했습니다. 기존 대화는 그대로 이용할 수 있어요.');}
 }
 paint();void read();
 return {refresh(){if(valid()&&!action)void read();}};
}
