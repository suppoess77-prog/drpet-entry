export const PERMISSIONS={
 TEAM_VIEW:'동료 목록 보기',TEAM_MANAGE:'직원 초대·권한 관리',PROFILE_EDIT:'기업 소개·명함 편집',PROFILE_PUBLISH:'기업 소개·명함 공개',
 PRODUCTS_EDIT:'제품·카탈로그 관리',CAMPAIGNS_EDIT:'기업 캠페인 관리',SERVICES_APPLY:'광고·공동구매 서비스 신청',CHAT_CONNECT:'조직 업무 대화 연결',
 EVENTS_CREATE:'행사 작성',EVENTS_PUBLISH:'행사 게시',JOBS_CREATE:'채용공고 작성',JOBS_PUBLISH:'채용공고 게시',
 CRM_READ:'거래처 보기',CRM_EDIT:'거래처 관리',FILES_READ:'조직 자료 보기',FILES_EDIT:'조직 자료 관리',CASES_READ:'업무 문의 보기',CASES_REPLY:'업무 문의 답변',
 SUPPORT_READ:'지원 요청 보기',SUPPORT_REQUEST:'병원 지원 신청',SUPPORT_PROPOSE:'기업 지원 제안',
 WORK_READ:'병원 공동업무 보기',WORK_EDIT:'병원 공동업무 작성·상태 변경',WORK_ASSIGN:'병원 업무 담당자 배정',NOTEBOOK_READ:'병원 공동수첩 보기',NOTEBOOK_EDIT:'병원 공동수첩 작성·수정'
};
export const STATES={ACTIVE:'이용 중',REVOKED:'소속 권한 종료',PENDING:'조직 승인 대기',ORG_APPROVED:'닥터펫 승인 대기',APPROVED:'승인 완료',DECLINED:'조직 반려',REJECTED:'닥터펫 반려',CANCELLED:'취소',EXPIRED:'기간 만료'};
export const ROLES={OWNER:'원장·기업 관리자',MANAGER:'공동운영 관리자',STAFF:'직원·담당자'};
export const PRESETS={
 BASIC:{name:'기본 소통',permissions:['TEAM_VIEW','CHAT_CONNECT']},
 OFFICE:{name:'운영·접수',permissions:['TEAM_VIEW','CHAT_CONNECT','EVENTS_CREATE','JOBS_CREATE','FILES_READ','CASES_READ','WORK_READ','WORK_EDIT','NOTEBOOK_READ','NOTEBOOK_EDIT']},
 MARKETING:{name:'홍보 담당',permissions:['TEAM_VIEW','PROFILE_EDIT','EVENTS_CREATE','JOBS_CREATE','PRODUCTS_EDIT','CAMPAIGNS_EDIT','FILES_READ','FILES_EDIT']},
 SALES:{name:'기업 영업 담당',permissions:['TEAM_VIEW','CHAT_CONNECT','CRM_READ','CRM_EDIT','CASES_READ','CASES_REPLY','SUPPORT_READ','SUPPORT_PROPOSE','FILES_READ']}
};
const UUID=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export function organizationEntry(href){
 const u=new URL(href),hash=new URLSearchParams(u.hash.replace(/^#/,'')),out={admin:u.searchParams.get('admin')==='1'};
 if(UUID.test(u.searchParams.get('organizationId')||''))out.organizationId=u.searchParams.get('organizationId');
 const token=hash.get('invite')||u.searchParams.get('invite');if(/^[a-f0-9]{48}$/.test(token||''))out.invite=token;
 return out;
}
export function organizationHref(entry={}){const u=new URL('/unified-1225/organization/','https://drpet.kr');if(UUID.test(entry.organizationId||''))u.searchParams.set('organizationId',entry.organizationId);if(entry.admin)u.searchParams.set('admin','1');if(/^[a-f0-9]{48}$/.test(entry.invite||''))u.hash='invite='+entry.invite;return u.pathname+u.search+u.hash;}
export function selectedPermissions(values,allowed){const set=new Set(allowed);return [...new Set(['TEAM_VIEW',...values])].filter(k=>Object.hasOwn(PERMISSIONS,k)&&set.has(k));}
export function orgError(error){return({
 ORG_PERMISSION_REQUIRED:'이 작업에 필요한 소속 권한을 확인해 주세요.',ORG_PERMISSION_ESCALATION:'본인에게 부여된 범위에서 권한을 설정할 수 있습니다.',
 ORG_SELF_APPROVAL_FORBIDDEN:'본인의 소속 신청은 다른 관리자가 확인하고 승인해야 합니다.',
 ORG_OWNER_PROTECTED:'소유자 본인과 원장·기업 관리자 권한은 이 화면에서 변경할 수 없습니다.',ORG_VERSION_CHANGED:'다른 화면에서 변경되었습니다. 최신 목록을 다시 확인해 주세요.',
 ORG_REQUEST_CONFLICT:'이전 요청과 내용이 달라졌습니다. 처리 결과를 먼저 확인해 주세요.',ORG_INVITATION_UNAVAILABLE:'초대가 만료되었거나 종료됐습니다. 초대한 분에게 새 링크를 받아 주세요.',
 ORG_ENROLLMENT_CHANGED:'신청 단계가 변경되었습니다. 현재 상태를 다시 확인해 주세요.',ORG_EXISTING_MEMBERSHIP_REVIEW_REQUIRED:'기존 회원 신청 또는 계정 상태를 닥터펫에서 먼저 확인해야 합니다. 관리자 회원 심사에서 확인해 주세요.',
 ORG_MEMBERSHIP_CHANGED:'소속 권한이 변경되었습니다. 최신 내용을 다시 확인해 주세요.',ORG_CONSENT_REQUIRED:'소속 신청 안내를 확인하고 동의해 주세요.',ORG_ACCOUNT_UNAVAILABLE:'계정 확인 상태를 점검해 주세요.',
 ORG_TARGETED_EXISTING_MEMBER:'지정된 기존 회원만 이용할 수 있는 초대입니다. 해당 계정으로 로그인해 주세요.'
})[error?.code]||error?.message||'처리 결과를 확인하지 못했습니다. 다시 확인해 주세요.';}
