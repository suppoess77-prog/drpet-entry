// The same card markup and icon assets serve public homes and verified owner previews.
export function hasClinicServicePhone(value){
 return typeof value==='string'&&/^[+0-9()\s.-]{5,40}$/.test(value.trim());
}
export function createClinicServiceCards(doc){
 const box=doc.createElement('div');box.slot='services';box.className='clinic-service-links';
 const icon=kind=>{const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg');for(const [key,value]of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(key,value);const paths={chat:['M21 11.5a9 9 0 0 1-9 9 10 10 0 0 1-4.2-.9L3 21l1.4-4.6A9 9 0 1 1 21 11.5Z'],calendar:['M5 5h14v16H5z','M8 3v4M16 3v4M5 10h14M9 14h2M14 14h1M9 17h2'],pet:['M8 14c1.5-2.2 2.5-3 4-3s2.5.8 4 3c1.4 2.1 2.4 4-.3 5-1.3.5-2.7-.5-3.7-.5s-2.4 1-3.7.5C5.6 18 6.6 16.1 8 14Z','M8 5v2M16 5v2M4 9v2M20 9v2'],photo:['M3 4h18v16H3z','m3 16 5-5 4 4 3-3 6 5','M15 8h.01'],voice:['M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0z','M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8'],history:['M3 10a9 9 0 1 1 1.7 8M3 4v6h6M12 7v5l3 2']};for(const d of paths[kind]||paths.chat){const path=doc.createElementNS(ns,'path');path.setAttribute('d',d);svg.append(path);}return svg;};
 const add=(cls,symbol)=>{const a=doc.createElement('a');a.className=cls;a.referrerPolicy='no-referrer';const text=doc.createElement('span'),strong=doc.createElement('strong'),small=doc.createElement('small'),arrow=doc.createElement('span');text.append(strong,small);arrow.className='clinic-service-arrow';arrow.textContent='›';arrow.setAttribute('aria-hidden','true');a.append(icon(symbol),text,arrow);box.append(a);return{a,strong,small};};
 const chatAction=add('clinic-chat-action','chat'),reservationAction=add('clinic-reservation-action','calendar');
 const features=doc.createElement('ul');features.className='clinic-chat-features';features.setAttribute('aria-label','기존 보호자 채팅에서 이용할 수 있는 기능');
 for(const [label,symbol]of[['우리 아이 등록','pet'],['사진 전달','photo'],['음성 녹음','voice'],['건강 상담','chat'],['진료·예약 문의','calendar'],['기존 대화 확인','history']]){const item=doc.createElement('li'),name=doc.createElement('span');name.textContent=label;item.append(icon(symbol),name);features.append(item);}
 const note=doc.createElement('p');box.append(features,note);
 return {box,set({hasInvite=false,directRegistration=true,hasPhone=false,chatHref=null,reservationHref=null,interactive=true}={}){
  const setHref=(a,href)=>{if(interactive&&href){a.href=href;a.removeAttribute('aria-disabled');a.removeAttribute('role');}else{a.removeAttribute('href');a.setAttribute('role','link');a.setAttribute('aria-disabled','true');}};
  setHref(chatAction.a,chatHref);
  setHref(reservationAction.a,reservationHref);
  chatAction.strong.textContent=hasInvite?'보호자 채팅하기':directRegistration?'24시 보호자 건강관리실 열기':'24시 건강관리실 안내';
  chatAction.small.textContent=hasInvite?'사진·음성으로 건강 상담':'보호자 채팅과 이용 방법';
  reservationAction.strong.textContent=hasInvite?'진료·예약 문의':hasPhone?'진료·예약 전화 문의':'동물병원 이용 안내';
  reservationAction.small.textContent=hasInvite?'대화로 일정과 내원 문의':hasPhone?'동물병원에 바로 전화하기':'연락처와 이용 방법 확인';
  note.textContent=hasInvite?'안내 화면에서 보호자 채팅으로 바로 이어져요. 답변과 예약 확정은 동물병원이 확인한 뒤 안내합니다.':directRegistration?'별도 초대 링크 없이 보호자 정보를 등록하고 동물병원에 문의할 수 있어요.':'보호자 채팅은 동물병원에서 보내드린 안내 링크로 이용해 주세요. 진료·예약 문의는 동물병원으로 연락해 주세요.';
 }};
}
