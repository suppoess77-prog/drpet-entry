import {ROOM_NEWS_PATH} from './room-public-links.mjs';
// Approved hospital menu order. Click availability is not an end-to-end verification claim.
const labels=['우리 동물병원 무료 홍보','레이저 치료기 체험 신청','무료 동물병원 홈페이지','우리 동물병원 홈페이지 초안 찾기','모임방·그룹 채팅','24시 보호자 건강관리실','보호자 문의·방문희망 요청','수의계 뉴스','전국 동물병원 검색','수의정보·지역 정보 검색','지역 지원사업·혜택','내 개인비서','기업 혜택·제품 지원','제품·지원 요청'];
const images=['07','09','01','01','10','02','02','03','05','08','09','04','09','06'];
const descriptions=['인플루언서와 함께 우리 동물병원을 알리세요. 홍보 신청은 무료입니다.','펫큐어레이 제품의 제공 조건과 신청 가능 여부를 확인하세요.','동물병원 소개·진료시간·연락처를 직접 관리하세요.','공공정보를 바탕으로 준비하는 동물병원 홈페이지 초안','동료와 기업을 초대하고 대화·자료·일정을 나누세요.','사진·음성 상담부터 진료·예약 문의까지, 기존 보호자 채팅으로 이어가세요.','24시 보호자 건강관리실에서 기존 대화를 이어가세요.','수의계 소식과 전문 매체를 한곳에서','지역과 이름으로 찾아보는 전국 동물병원 공공정보','수의 전문 사이트와 지역·업종별 정보를 찾아보세요.','공식 공고에서 동물병원에 맞는 지원을 찾아보세요.','일정·할 일·메모와 자료를 나만의 공간에서','기업이 제공하는 제품·교육·서비스 혜택을 살펴보세요.','무료지원센터에서 필요한 제품·지원을 요청하고 기업 제안을 받으세요.'];
const connections={
 13:{href:'/unified-1225/enterprise-hall/?view=campaigns',status:'공개·승인된 기업 혜택과 캠페인'},
 14:{href:'/unified-1225/support-center/?view=create',status:'지원 요청 · 기업 제안 · 닥터펫 매칭'},
 5:{feature:'groupLocal',status:'내 소모임 · 대화와 사진·파일·음성'},
 2:{feature:'productRequest',owner:true,status:'펫큐어레이 제품 안내 · 신청 가능 여부 확인'},
 6:{feature:'guardianIntro',owner:true,status:'기존 보호자 채팅 · 사진·음성 · 진료·예약 문의'},
 7:{feature:'guardianInbox',owner:true,status:'24시 보호자 건강관리실로 통합'},
 1:{feature:'promotion',owner:true,status:'기존 홍보 신청 · 캠페인별 조건 확인'},
 3:{feature:'homepage',owner:true,status:'원장 전용 홈페이지 관리'},
 8:{href:ROOM_NEWS_PATH,status:'최신 수의계 기사 · 같은 탭'},
 9:{href:'/unified-1225/hospitals-public/',status:'공공 명부 · 로그인 없이 열람'},
 10:{href:'/unified-1225/vet-information/search/',status:'공개 정보 · 읽기 전용'},
 11:{href:'/unified-1225/benefits/',status:'공개 링크 · 같은 탭'},
 12:{feature:'assistant',status:'개인 일정 · 할 일 · 메모'}
};
export function hospitalServices(room){return labels.map((label,i)=>{const number=i+1,c=connections[number],enabled=!!c&&(!c.owner||room.isOwner===true);return Object.freeze({number,label,description:descriptions[i],image:'service-'+images[i]+'.jpg',status:enabled?c.status:c?.owner?'승인된 동물병원 원장 권한으로 이용':'운영 연결 준비 중',enabled,feature:enabled?c?.feature:undefined,href:enabled?c?.href:undefined});});}
export function hospitalServiceEntries(room){return [['home','동물병원 홈','home'],...hospitalServices(room).filter(s=>s.number!==7).map(s=>['hospital:service:'+s.number,s.label+(s.enabled?'':' · 준비 중'),'grid'])];}
export function bindHospitalServices(host,room,{openFeature,openExternal}){
 const rows=hospitalServices(room);
 host.querySelectorAll('[data-hospital-service]').forEach(button=>{const row=rows.find(s=>String(s.number)===button.dataset.hospitalService);button.disabled=!row?.enabled;if(!row?.enabled){button.title=row?.status||'운영 연결 준비 중';return;}button.addEventListener('click',()=>row.href?openExternal(row.href):openFeature(row.feature));});
}
export function hospitalServiceByPage(room,page){const match=/^hospital:service:(\d+)$/.exec(page);return match?hospitalServices(room).find(s=>s.number===Number(match[1])):undefined;}
