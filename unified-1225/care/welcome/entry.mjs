import {CARE_PUBLIC_SHORT_CLINICS} from '/unified-1225/clinic-care-share-links.mjs';
const ids=new URLSearchParams(location.search).getAll('clinic');
if(ids.length===1 && CARE_PUBLIC_SHORT_CLINICS.includes(ids[0])){
 await import('/unified-1225/assets/care25-r1/guardian-welcome.mjs?v=20261225-rooms');
}else{
 document.querySelector('#welcome-status').textContent='등록할 병원을 확인할 수 없어요. 병원 목록에서 다시 선택해 주세요.';
 document.querySelector('#welcome-home').textContent='병원 목록 보기';
}
