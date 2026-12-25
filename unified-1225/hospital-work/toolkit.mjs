const f=(label,type='text',optional=false)=>({label,type,optional});
const t=(label,group,category,fields,draft=false)=>({label,group,category,fields,draft});
export const tools=Object.freeze({
 shift:t('근무 편성 메모','운영','GENERAL',[f('근무일','date'),f('근무자 별칭'),f('시작 시간','time'),f('종료 시간','time'),f('교대 비고','textarea',true)]),
 handover:t('교대 인수인계','운영','HANDOVER',[f('인계일','date'),f('다음 담당 별칭'),f('완료한 업무','textarea',true),f('남은 운영 업무','textarea')]),
 opening:t('개원 점검','운영','GENERAL',[f('점검일','date'),f('점검 위치'),f('확인한 항목','textarea'),f('후속 조치','textarea',true)]),
 closing:t('마감 점검','운영','GENERAL',[f('점검일','date'),f('점검 위치'),f('마감 확인 항목','textarea'),f('다음 날 전달 사항','textarea',true)]),
 maintenance:t('장비 정기 점검','장비·구매','EQUIPMENT',[f('장비명'),f('점검일','date'),f('점검 결과','textarea'),f('다음 점검일','date',true)]),
 repair:t('장비 수리 메모','장비·구매','EQUIPMENT',[f('장비명'),f('발견일','date'),f('이상 증상','textarea'),f('조치 내역','textarea',true)]),
 stock:t('소모품 재고 확인','장비·구매','INVENTORY',[f('품목'),f('현재 수량','integer'),f('단위'),f('재주문 기준 수량','integer',true)]),
 order:t('발주 초안','장비·구매','INVENTORY',[f('품목'),f('수량','positive'),f('단위'),f('희망 납기','date'),f('구매 참고','textarea',true)],true),
 quotation:t('업체 견적 비교','장비·구매','INVENTORY',[f('비교 품목'),f('업체 A 견적(원)','integer'),f('업체 B 견적(원)','integer'),f('납기·보증 차이','textarea')]),
 delivery:t('입고 검수','장비·구매','INVENTORY',[f('입고일','date'),f('품목'),f('실제 입고 수량','integer'),f('단위'),f('수량 차이·파손 여부','textarea')]),
 cleaning:t('청소·공간 점검','운영','GENERAL',[f('점검일','date'),f('구역'),f('완료한 청소 항목','textarea'),f('보완 사항','textarea',true)]),
 notice:t('휴진·진료시간 안내 초안','안내·관리','GENERAL',[f('대상 날짜','date'),f('변경 시간 또는 휴진'),f('안내문','textarea')],true),
 meeting:t('운영 회의 메모','안내·관리','GENERAL',[f('회의일','date'),f('안건'),f('결정 사항','textarea'),f('다음 할 일','textarea',true)]),
 training:t('직원 교육 기록','안내·관리','GENERAL',[f('교육일','date'),f('교육 주제'),f('참석 역할'),f('실습·복습 항목','textarea')]),
 onboarding:t('직원 입사 준비 메모','안내·관리','GENERAL',[f('예정일','date'),f('직무'),f('준비 물품·계정 종류','textarea'),f('첫날 안내','textarea',true)]),
 contract:t('계약 검토 초안','검토용 초안','GENERAL',[f('검토할 계약 유형'),f('확인할 조건','textarea'),f('검토 질문','textarea'),f('검토 예정일','date',true)],true),
 labor:t('근로조건 확인 초안','검토용 초안','GENERAL',[f('직무'),f('검토할 근무 형태'),f('확인할 조건','textarea'),f('검토 예정일','date',true)],true),
 expense:t('월 운영비 예산 메모','안내·관리','GENERAL',[f('대상월','month'),f('고정비 예상액(원)','integer'),f('변동비 예상액(원)','integer'),f('검토 의견','textarea',true)]),
 tax:t('세무 증빙 준비 초안','검토용 초안','GENERAL',[f('대상월','month'),f('모을 증빙 종류','textarea'),f('미확인 항목','textarea',true),f('검토 예정일','date',true)],true),
 casePrep:t('분쟁 경과 정리 초안','검토용 초안','GENERAL',[f('내부 사건 별칭'),f('발생일','date'),f('사실 경과','textarea'),f('추가 확인할 질문','textarea')],true)
});
export const toolGroups=Object.freeze(['운영','장비·구매','안내·관리','검토용 초안']);
const number=v=>typeof v==='string'&&/^\d{1,10}$/.test(v.trim())&&Number(v)<=1e9?Number(v):null;
const time=v=>typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v)?60*Number(v.slice(0,2))+Number(v.slice(3)):null;
const won=n=>new Intl.NumberFormat('ko-KR').format(n)+'원';
export function toolResult(key,values){
 if(key==='shift'){
  const a=time(values[2]),b=time(values[3]);
  if(a===null||b===null||a===b)return '';
  const duration=(b-a+1440)%1440;
  return '근무 시간(휴게 미차감): '+(b<a?'익일 종료 · ':'')+Math.floor(duration/60)+'시간 '+duration%60+'분';
 }
 if(key==='quotation'){
  const a=number(values[1]),b=number(values[2]);
  if(a===null||b===null)return '';
  return a===b?'입력 견적 금액 동일':'입력 금액 기준 '+(a<b?'업체 A':'업체 B')+'가 '+won(Math.abs(a-b))+' 낮음';
 }
 if(key==='expense'){
  const a=number(values[1]),b=number(values[2]);
  return a===null||b===null?'':'예상 운영비 합계: '+won(a+b);
 }
 if(key==='stock'){
  const actual=number(values[1]),target=number(values[3]),unit=String(values[2]||'').trim();
  return actual===null||target===null||!unit?'':actual<target?'재주문 기준까지 부족한 수량: '+(target-actual)+' '+unit:'입력한 재주문 기준 이상';
 }
 return '';
}
export function formatToolRecord(key,values){
 if(!Object.hasOwn(tools,key))throw Error('업무 도구를 다시 선택해 주세요.');
 const tool=tools[key];
 const lines=tool.fields.map(({label,type,optional},i)=>{
  const v=String(values[i]??'').trim();
  if(!v){if(!optional)throw Error(label+'을 입력해 주세요.');return null;}
  if(v.length>(type==='textarea'?600:120))throw Error(label+'이 너무 깁니다.');
  if(type==='integer'||type==='positive'){if(!/^\d{1,10}$/.test(v)||Number(v)>1e9||(type==='positive'&&Number(v)<1))throw Error(label+'을 유효한 정수로 입력해 주세요.');}
  if(type==='date'){const d=new Date(v+'T00:00:00Z');if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||Number.isNaN(+d)||d.toISOString().slice(0,10)!==v)throw Error(label+'을 올바른 날짜로 입력해 주세요.');}
  if(type==='month'&&!/^\d{4}-(0[1-9]|1[0-2])$/.test(v))throw Error(label+'을 올바르게 입력해 주세요.');
  if(type==='time'&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(v))throw Error(label+'을 올바르게 입력해 주세요.');
  return label+': '+v;
 }).filter(Boolean);
 const result=toolResult(key,values);
 return {category:tool.category,body:(tool.draft?'[검토용 초안 · 외부 전송 없음]\n':'')+[...lines,...(result?[result]:[])].join('\n')};
}
