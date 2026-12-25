import {ownerIntakeArrivalLabel,ownerIntakeLabel,visitDisplay} from './owner-intake-summary.mjs?v=20261210-owner-flow';
const uuid='[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}';
const caseIdPattern=new RegExp('^(?:booking:)?'+uuid+'$');
const speciesLabels={dog:'강아지',cat:'고양이',other:'기타'};
export function mountOwnerIntakeCases({host,active,request,openCase}){
 const doc=host.ownerDocument;
 const make=(tag,text,parent=host)=>{const node=doc.createElement(tag);node.textContent=text;parent.append(node);return node;};
 let rows=[],cursor=null,pending=false,generation=0,error=false,loaded=false;
 function label(kind,status){
  return kind==='consultation'?'예약 문의·상담':kind==='confirmed_previsit'?'예약 전 문진':
   ({pending:'예약 대기',proposed:'예약 조율 중',cancelled:'취소된 예약',confirmed:'확정 예약'})[status]||'진료예약';
 }
 function paint(){
  host.replaceChildren();
  make('h3','예약 문진·상담');
  make('p','아직 확인하지 않은 접수부터 표시합니다.').className='gc-intake-order-note';
  const notice=make('p',error?'목록을 불러오지 못했습니다. 새로고침해 주세요.':pending&&!loaded?'예약 문진·상담을 불러오는 중입니다.':loaded&&!rows.length?'등록된 예약이나 상담이 없습니다.':'');
  notice.setAttribute('role','status');
  const ordered=[...rows].sort((a,b)=>Number(b.reviewState==='received')-Number(a.reviewState==='received'));
  for(const row of ordered){
   const card=make('button','');card.type='button';card.className='gc-chat-row gc-intake-case';card.setAttribute('data-intake-case',row.caseId);card.setAttribute('data-intake-room',row.roomId);
   const title=label(row.caseKind,row.bookingStatus);
   const lead=make('div','',card);lead.className='gc-intake-case-lead';
   make('strong',title,lead);
   const arrival=row.reviewState==='received'?ownerIntakeArrivalLabel(row.caseKind==='consultation'?'consultation':row.caseKind==='confirmed_previsit'?'confirmed':null):'';
   const state=arrival||ownerIntakeLabel(row.reviewState);
   if(state)make('span',state,lead).className=arrival?'gc-intake-arrival':'gc-chat-read';
   const pet=row.pet?.name;
   const species=pet&&Object.hasOwn(speciesLabels,row.pet.species)?speciesLabels[row.pet.species]:'';
   const desired=row.visitDateKind==='desired',confirmed=row.visitDateKind==='confirmed';
   const date=desired||confirmed?visitDisplay(row.visitDate,desired):'';
   make('span',[(date?(desired?'희망 ': '확정 ')+date:'연결된 방문일 없음'),(pet?pet+(species?' · '+species:''):'반려동물 연결 없음'),row.guardianName].join(' / '),card).className='gc-intake-case-meta';
   card.onclick=()=>{if(active())openCase(row,card);};
  }
  if(cursor){const next=make('button',pending?'불러오는 중…':'더 보기');next.type='button';next.className='gc-button';next.disabled=pending;next.onclick=()=>void load(cursor);}
 }
 async function load(after=null){
  if(!active()||(after&&pending))return;
  const version=++generation;pending=true;error=false;paint();
  try{
   const res=await request({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({limit:25,order:'pending-first',...(after?{cursor:after}:{})})});
   const data=await res.json();
   if(version!==generation||!active())return;
   if(!res.ok||data?.ok!==true||!Array.isArray(data.cases)||data.cases.length>25||
    data.cases.some(x=>!caseIdPattern.test(x?.caseId||'')||!/^pair-[a-f0-9]{32}$/.test(x.roomId||'')||typeof x.guardianName!=='string'||!['confirmed_previsit','consultation','booking'].includes(x.caseKind))||
    (data.nextCursor!=null&&(typeof data.nextCursor!=='string'||!data.nextCursor.length||data.nextCursor.length>500||data.nextCursor===after)))throw Error('INTAKE_CASES');
   const unique=new Map((after?rows:[]).map(row=>[row.roomId+'|'+row.caseId,row]));
   for(const row of data.cases){
    const {caseId,caseKind,roomId,guardianName,visitDate,visitDateKind,bookingStatus,reviewState}=row;
    const pet=typeof row.pet?.name==='string'?{name:row.pet.name,species:Object.hasOwn(speciesLabels,row.pet.species)?row.pet.species:null}:null;
    unique.set(roomId+'|'+caseId,{caseId,caseKind,roomId,guardianName,visitDate,visitDateKind,bookingStatus,reviewState,pet});
   }
   rows=[...unique.values()];cursor=data.nextCursor||null;loaded=true;
  }catch{if(version===generation&&active())error=true;}
  finally{if(version===generation){pending=false;if(active())paint();}}
 }
 function updateReview(caseId,roomId){
  if(!active())return;
  rows=rows.map(row=>row.caseId===caseId&&(!roomId||row.roomId===roomId)?{...row,reviewState:'reviewed'}:row);
  // Do not repaint here: the open chat will restore focus to the initiating case row.
 }
 return {refresh:()=>load(),updateReview,paint,focusCase:(id,room)=>{if(caseIdPattern.test(id||'')&&/^pair-[a-f0-9]{32}$/.test(room||''))host.querySelector('[data-intake-case="'+id+'"][data-intake-room="'+room+'"]')?.focus({preventScroll:true});}};
}
