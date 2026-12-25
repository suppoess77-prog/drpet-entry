// Existing room labels route to one shared service, preserving their own records.
export function professionalDestination(page,kind,roomId,hospitalId){
 if(!['hospital','vet','enterprise','staff'].includes(kind))return null;
 if(kind==='enterprise'){
  if(page==='enterpriseHospitalDirectory')return '/unified-1225/hospitals-public/';
  const view=({enterpriseCommerce:'commerce',enterpriseContacts:'contacts',enterpriseQuotes:'inquiries',enterpriseGroups:'groups',enterpriseTickets:'services'})[page];
  if(typeof view==='string'){
   const query=new URLSearchParams({view});
   if(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(roomId??''))query.set('fromRoomId',roomId);
   return '/unified-1225/community/?'+query;
  }
  const workspace=({enterpriseFiles:'files',enterpriseCrm:'crm',enterpriseCard:'card'})[page];
  if(typeof workspace==='string')return '/unified-1225/network-workspace/?view='+workspace;
 }
 if(['referralNetwork','groupDesk'].includes(page)){
  const query=new URLSearchParams({view:page==='referralNetwork'?'network':'desk'});
  if(typeof roomId==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(roomId))query.set('fromRoomId',roomId.toLowerCase());
  return '/unified-1225/community/?'+query;
 }
 if(['workHub','today','globalSearch','unifiedNotifications','savedItems'].includes(page))return '/unified-1225/work-hub/?view='+({globalSearch:'search',unifiedNotifications:'notifications',savedItems:'saved'}[page]||'today');
 if(['hospitalWork','hospitalNotebook','hospitalDemand'].includes(page)&&['hospital','staff'].includes(kind))return '/unified-1225/hospital-work/?view='+({hospitalNotebook:'notes',hospitalDemand:'demands'}[page]||'tasks');
 if(['vetNetwork','specialtyCommunity','vetDirectory','associations'].includes(page)&&kind==='vet')return '/unified-1225/vet-network/?view='+({vetDirectory:'directory',associations:'associations'}[page]||'questions');
 if(['enterpriseSales','salesMetrics','hospitalNeeds'].includes(page)&&kind==='enterprise')return '/unified-1225/enterprise-sales/?view='+({salesMetrics:'metrics',hospitalNeeds:'demand'}[page]||'activities');
 if(page==='marketplace'&&['hospital','vet'].includes(kind))return '/unified-1225/marketplace/';
 if(['jobs','recruitment'].includes(page))return '/unified-1225/jobs/';
 if(['communityEvents','events'].includes(page))return '/unified-1225/events/';
 if(['organization','hospitalTeam','enterpriseTeam','staff'].includes(page))return '/unified-1225/organization/';
 if(['business:SUPPORT','support','hospital:service:14'].includes(page))return kind==='enterprise'?'/unified-1225/support-center/?view=enterprise':'/unified-1225/support-center/?view=create'+(kind==='hospital'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(hospitalId??'')?'&hospitalId='+encodeURIComponent(hospitalId):'');
 if(['business:PROPOSAL','matching','hospitalRequests'].includes(page))return kind==='enterprise'?'/unified-1225/support-center/?view=enterprise':'/unified-1225/support-center/';
 if(['business:benefits','hospital:service:13'].includes(page))return kind==='enterprise'?'/unified-1225/enterprise-business/?view=benefits':'/unified-1225/enterprise-hall/?view=campaigns';
 if(page==='business:CAMPAIGN'&&kind==='vet')return '/unified-1225/enterprise-hall/?view=campaigns';
 return null;
}
export function professionalServiceEntries(kind){
 if(!['hospital','vet','enterprise','staff'].includes(kind))return [];
 return [
  ...(['hospital','vet'].includes(kind)?[{view:'marketplace',label:'동물병원 중고장터',href:'/unified-1225/marketplace/'}]:[]),
  {view:'work-hub',label:'오늘의 업무 · 알림 · 통합 검색',href:'/unified-1225/work-hub/'},
  ...(['hospital','staff'].includes(kind)?[{view:'hospital-work',label:'병원 업무 · 공동수첩 · 공동수요',href:'/unified-1225/hospital-work/'}]:[]),
  ...(kind==='vet'?[{view:'vet-network',label:'수의사 교류 · 동료 찾기 · 학회방',href:'/unified-1225/vet-network/'}]:[]),
  ...(kind==='enterprise'?[{view:'enterprise-sales',label:'영업 기록 · 성과 · 병원 수요',href:'/unified-1225/enterprise-sales/'}]:[]),
  {view:'shared-events',label:'공동 행사 · 캘린더',href:'/unified-1225/events/'},
  {view:'shared-jobs',label:'수의사 · 직원 · 기업 채용',href:'/unified-1225/jobs/'},
  {view:'shared-support',label:kind==='enterprise'?'병원 지원 요청 · 매칭':'무료지원센터 · 필요한 지원 요청',href:kind==='enterprise'?'/unified-1225/support-center/?view=enterprise':'/unified-1225/support-center/'},
  {view:'organization-team',label:kind==='enterprise'?'기업 담당자 · 권한 관리':'병원 직원 · 공동운영',href:'/unified-1225/organization/'},
 ];
}
