import {customerLink,legacyOrigin} from '../shared/customer-links.mjs';
// Shared display boundaries. Authority remains on the server on every action.
export const UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const CAPABILITIES={PRODUCT_INQUIRY_DIRECT:'제품 문의 직접 수신',QUOTE_DIRECT:'견적 요청 직접 수신',NEW_CHAT:'신규 병원 채팅 연결',CAMPAIGN_EVERGREEN:'상시 캠페인 운영',CAMPAIGN_TIMED:'한시 캠페인 운영',GROUP_BUY:'공동구매 캠페인 운영',ADVERTISING:'플랫폼 광고 자격 · 소재별 승인 필요',PRIORITY_LISTING:'우선 노출',INFLUENCER:'인플루언서 홍보 지원',SPONSOR:'스폰서 운영'};
export const INQUIRY_KINDS={PRODUCT:'제품 문의',QUOTE:'견적 요청',CAMPAIGN:'캠페인 문의',AFTER_SALES:'A/S 요청',ORDER:'주문 문의',SAMPLE:'체험·샘플 요청',DEMO:'제품 시연 요청'};
export const INQUIRY_STATES={OPEN:'닥터펫 접수',PENDING:'검토 대기',IN_PROGRESS:'처리 중',RELEASED:'기업 연결',FORWARDED:'기업 연결',DIRECT:'기업 직접 수신',HOLD:'닥터펫 확인 중',HELD:'닥터펫 확인 중',ANSWERED:'답변 완료',RESOLVED:'답변 완료',CLOSED:'종료'};
export const MEMBER_KINDS={HOSPITAL:'동물병원',VET:'수의사',ENTERPRISE:'기업',CLINICAL:'병원·수의사',STAFF:'병원 직원·기업 담당자',UNCLASSIFIED:'승인 회원'};
export const numberLabel=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0?value.toLocaleString('ko-KR'):'—';
export function activeCapability(grant,now=Date.now()){const end=Date.parse(grant?.expiresAt||'');return !!grant&&!grant.revokedAt&&Number.isFinite(end)&&end>now;}
export function capabilityLabel(grant){return CAPABILITIES[grant?.capability]||'개별 이용 권한';}
export function safeNetworkUrl(value,type){
 if(type!=='invite'&&type!=='referral')return null;
 const link=customerLink(value,type);
 if(link||type!=='referral')return link;
 // The older onboarding route has a different callback contract. Keep this input on its verified origin.
 try{
  const u=new URL(value);
  return u.origin===legacyOrigin&&!u.username&&!u.password&&u.pathname==='/unified-1225/onboarding/'&&!u.hash&&u.searchParams.get('mode')==='signup'&&u.searchParams.getAll('ref').length===1&&/^[a-f0-9]{64}$/i.test(u.searchParams.get('ref')||'')&&[...u.searchParams.keys()].every(x=>['mode','ref'].includes(x))?u.href:null;
 }catch{return null;}
}
export function roomAddress(roomId){if(!UUID.test(roomId||''))throw Error('대화방 주소를 확인해 주세요.');return '/unified-1225/community/?roomId='+encodeURIComponent(roomId);}
export function retryKey(previous,operation,payload,makeId=()=>crypto.randomUUID()){const signature=JSON.stringify({operation,payload});return previous?.signature===signature?previous:{signature,id:makeId()};}
export function aggregateCsv(summary){const labels={members:'전체 승인 회원',hospitals:'동물병원 회원',vets:'수의사 회원',enterprises:'기업 회원',staff:'병원 직원·기업 담당자 회원',recommended:'추천 가입',joined:'추천 소모임 참여',active:'활성 추천 회원'};const rows=[['구분','집계'],...Object.entries(labels).filter(([key])=>typeof summary?.[key]==='number'&&Number.isFinite(summary[key])&&summary[key]>=0).map(([key,label])=>[label,summary[key]])];return '\uFEFF'+rows.map(row=>row.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\r\n');}
export function readNetwork(value,personId){if(value?.personId!==personId||!Array.isArray(value.connections)||!Array.isArray(value.enterprises)||!Array.isArray(value.capabilities)||!value.referral||typeof value.referral!=='object')throw Error('내 연결 정보를 다시 확인해 주세요.');return value;}
export function readInquiry(value,id){if(value?.inquiry?.id!==id||!Array.isArray(value.replies))throw Error('문의 내용을 다시 확인해 주세요.');return value;}
export function readReferralMetrics(value,personId){if(value?.personId!==personId||value?.signupScope!=='canonical_referral'||value?.visitsArePeople!==false||!Number.isFinite(Date.parse(value?.windowStart||''))||!['clickEvents','signupMembers','approvedMembers','activeMembers'].every(key=>Number.isSafeInteger(value[key])&&value[key]>=0)||value.approvedMembers>value.signupMembers||value.activeMembers>value.approvedMembers)throw Error('추천 집계 정보를 다시 확인해 주세요.');return value;}
export function referralMetricsCsv(value){const labels={clickEvents:'링크 방문 기록 (사람 수 아님)',signupMembers:'가입 신청 회원',approvedMembers:'승인 회원',activeMembers:'현재 활성 회원'},rows=[['구분','집계'],...Object.entries(labels).filter(([key])=>Number.isSafeInteger(value?.[key])&&value[key]>=0).map(([key,label])=>[label,value[key]])];return '\uFEFF'+rows.map(row=>row.map(x=>'"'+String(x).replace(/"/g,'""')+'"').join(',')).join('\r\n');}
export function readCampaignAlerts(value,personId){if(value?.personId!==personId||!Array.isArray(value.items)||!Number.isSafeInteger(value.unreadCount)||value.unreadCount<0||value.nextCursor!=null&&!UUID.test(value.nextCursor))throw Error('캠페인 알림을 다시 확인해 주세요.');for(const row of value.items){if(!UUID.test(row?.campaignId||'')||row.campaign?.id!==row.campaignId||!UUID.test(row.campaign.enterpriseId||'')||!Number.isSafeInteger(row.version)||row.version<1)throw Error('캠페인 알림 내용을 다시 확인해 주세요.');}return value;}
