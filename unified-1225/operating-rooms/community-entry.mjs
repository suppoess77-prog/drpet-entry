const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
import {professionalServiceEntries} from './professional-entry.mjs?v=20261201-career-labels';

export function communityEntries(room) {
  if (!room || !['hospital','vet','enterprise'].includes(room.kind) || !uuid.test(room.roomId ?? '')) return [];
  const enterprise = room.kind === 'enterprise';
  const community = [
    ['contacts', enterprise ? '병원·수의사 1:1 대화' : '내 기업 목록 · 1:1 대화'],
    ['groups', enterprise ? '기업 소모임' : '내 소모임 · 동료 초대'],
    ['network','내 추천 · 거래처 초대'],
    ['inquiries','제품 문의 · 견적 내역'],
    ['benefits','내 이용 혜택'],
    ['desk','모임 일정 · 저장한 자료'],
    ['services','서비스 신청 · 내 문의'],
    ...(enterprise ? [['commerce','공동구매·광고·스폰서 신청']] : []),
  ].map(([view,label]) => ({view,label,href:'/unified-1225/community/?'+new URLSearchParams({view,fromRoomId:room.roomId})}));
  const workspace = [['card','내 전자명함'],['saved','받은 명함'],...(enterprise ? [['crm','거래 병원 · 엑셀 등록']] : []),['files','내 자료 라이브러리'],['cases','문의 · A/S · 업무 관리']].map(([view,label])=>({view:'workspace-'+view,label,href:'/unified-1225/network-workspace/?'+new URLSearchParams({view})}));
  return [{view:'enterprise-hall',label:'기업 입점관 · 상품 혜택',href:'/unified-1225/enterprise-hall/'},...(enterprise ? [{view:'enterprise-site',label:'무료 기업 홈페이지',href:'/unified-1225/enterprise-site/'},{view:'enterprise-business',label:'상품 · 캠페인 관리',href:'/unified-1225/enterprise-business/'}] : []),...community,...workspace,...(room.kind==='hospital'&&room.isOwner===true?[{view:'owner-native-notes',label:'병원 업무서식',href:'/unified-1225/hospital-work/?'+new URLSearchParams({view:'notes',...(uuid.test(room.hospitalId||'')?{hospitalId:room.hospitalId}:{})})}]:[]),...(room.kind!=='hospital'||room.isOwner===true?[{view:'shared-demand',label:'공용 수요판',href:'/unified-1225/demand/?'+new URLSearchParams({role:room.kind,room:room.roomId})}]:[]),...professionalServiceEntries(room.kind)];
}

// The home presentation reuses the same canonical entries and authenticated feature callbacks.
// It has no storage, permission-grant or server-write behavior.
import {mountRoomExperience,revealRoomCategory} from './room-experience.mjs?v=20261225-rooms-r2';
export {revealRoomCategory};
export function mountCommunityEntrypoints(host,room,options={}){return mountRoomExperience(host,room,{...options,entries:communityEntries(room)});}
