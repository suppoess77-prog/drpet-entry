// Promotion-only projection. Never claims to include campaign/support applications.
const states=Object.freeze({RECEIVED:'접수 완료',REVIEWING:'검토 중',ON_HOLD:'보류',CONTACTED:'담당자 연락',COMPLETED:'처리 완료',CANCELLED:'취소'});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function promotionRows(response,subjectId){
 if(!uuid.test(subjectId??'')||!Array.isArray(response?.data))throw Error('PROMOTION_LIST_UNCONFIRMED');
 // Reject the response rather than expose records outside the selected hospital.
 if(response.data.some(r=>r?.subjectType!=='HOSPITAL'||r.subjectId!==subjectId||!uuid.test(r.id??'')||typeof r.title!=='string'||!r.title.trim()||!Object.hasOwn(states,r.state)))throw Error('PROMOTION_LIST_SCOPE_MISMATCH');
 return response.data.map(r=>({id:r.id,title:r.title,state:states[r.state],createdAt:typeof r.createdAt==='string'&&Number.isFinite(Date.parse(r.createdAt))?r.createdAt:null}));
}
export function mountPromotionApplications({host,reader,subjectId,focusApplicationId,isCurrent=()=>true,cardView=false}){
 const doc=host.ownerDocument;
 const section=doc.createElement('section');
 const heading=doc.createElement('h2');
 const status=doc.createElement('p');
 const list=doc.createElement('ul');
 heading.textContent='내 홍보체험단 신청 내역';
 if(cardView){section.className='hzip-application-list';heading.hidden=true;list.className='hzip-application-grid';}
 status.setAttribute('role','status');
 section.append(heading,status,list);
 host.append(section);
 const reload=doc.createElement('button');if(cardView){reload.type='button';reload.className='hzip-btn hzip-btn-secondary';reload.textContent='신청 내역 새로고침';reload.addEventListener('click',()=>refresh());section.append(reload);}

 let generation=0;
 let alive=true;
 async function refresh(expectedId=focusApplicationId){
  if(!alive||!isCurrent())return;
  const run=++generation;
  const current=()=>alive&&isCurrent()&&run===generation;
  section.dataset.state='loading';if(cardView){reload.disabled=true;list.replaceChildren();}
  status.textContent='이 병원에서 내가 신청한 홍보체험단 내역을 확인하고 있습니다.';
  try{
   const rows=promotionRows(await reader.read('list'),subjectId);
   if(!current())return;
   let selected;
   const items=rows.map(row=>{
    const item=doc.createElement('li');
    const label=row.title+' · '+row.state;
    if(cardView){
     item.className='hzip-application-card';
     const tag=doc.createElement('span');tag.className='hzip-application-badge';tag.textContent=row.state;
     const name=doc.createElement('h3');name.textContent=row.title;
     const date=doc.createElement('p');date.className='hzip-application-date';date.textContent=row.createdAt?'신청일 '+new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'long',day:'numeric'}).format(new Date(row.createdAt)):'신청일 정보 없음';
     item.append(tag,name,date);
     if(row.id===expectedId){item.setAttribute('aria-current','true');selected=item;}
    }else if(row.id===expectedId){
     const emphasized=doc.createElement('strong');
     emphasized.textContent=label;
     item.append(emphasized);
     item.setAttribute('aria-current','true');
     selected=item;
    }else item.textContent=label;
    return item;
   });
   list.replaceChildren(...items);section.dataset.state=rows.length?'ready':'empty';
   if(expectedId&&!selected){
    status.textContent='방금 신청한 건을 목록에서 찾지 못했습니다. 내 신청·업무를 다시 열어 확인해 주세요.';
   }else{
    status.textContent=rows.length?'이 병원에서 내가 신청한 최근 최대 30건입니다. 캠페인·지원 요청 등 다른 신청은 포함하지 않습니다.':'이 병원에서 내가 신청한 최근 조회 범위에 홍보체험단 신청이 없습니다. 다른 종류의 신청은 별도입니다.';
   }
   if(selected&&focusApplicationId===expectedId){
    selected.tabIndex=-1;
    selected.focus();
   }
  }catch{
   if(!current())return;
   list.replaceChildren();section.dataset.state='error';
   status.textContent='신청 내역을 불러오지 못했습니다. 내 방과 로그인 상태를 확인한 뒤 내 신청·업무를 다시 열어 주세요.';
  }finally{if(current()&&cardView)reload.disabled=false;}
 }
 void refresh();
 return{
  refresh,
  dispose(){alive=false;reader.clear();section.remove();},
 };
}
