// Navigation presentation for verified enterprise rooms. Existing features own their permissions and data.
export const enterpriseWork = Object.freeze([
 ['enterprise-work-brand','기업 홈페이지·제품','business','우리 기업과 제품을 소개해 볼까요?','회사 소개와 제품 자료를 준비해 동물병원과 수의사에게 공유하세요.',[
  ['기업 홈페이지 관리','기업 소개, 이미지와 연락처를 관리하고 공개 주소를 확인하세요.','business:LISTING'],
  ['제품·서비스 관리','상품 사진, 소개와 카탈로그를 등록하세요.','business:products']]],
 ['enterprise-work-campaign','캠페인 운영','campaign','우리 기업의 캠페인을 만들어 볼까요?','상시·한시 캠페인을 준비하고, 모집 대상과 참여 혜택을 정해 보세요.',[
  ['캠페인 작성·심사·모집','캠페인을 작성해 심사를 요청하고 모집 상태를 확인하세요.','business:CAMPAIGN'],
  ['참여 신청·결과 확인','모집한 캠페인별로 참여 신청과 활동 결과를 확인하세요.','business:APPLICATION'],
  ['기업관 상시·한시 캠페인','기업관에서 만들었던 캠페인을 별도로 관리하세요.','enterpriseCampaignEdit'],
  ['기업관 신청 확인','기업관 캠페인의 기존 참여 신청을 확인하세요.','enterpriseCampaignApplications']]],
 ['enterprise-work-matching','병원 지원 요청·매칭','support','어떤 지원을 제안해 볼까요?','동물병원이 먼저 올린 요청을 살펴보고 필요한 제품이나 서비스를 제안하세요.',[
  ['병원 요청 보기·제안하기','무료지원센터에서 열람할 수 있는 요청과 제안 진행을 확인하세요.','enterpriseSupportView'],
  ['거래 병원·영업 활동','상담, 방문과 다음 연락을 기록하세요.','enterpriseSales'],
  ['거래처 관리','내 거래처 목록과 엑셀 등록을 이용하세요.','enterpriseCrm']]],
 ['enterprise-work-benefits','제품·무료 혜택','grid','우리 기업의 혜택을 준비해 볼까요?','병원과 수의사에게 제공할 제품을 관리하고, 이용 가능한 기업 혜택과 승인 범위를 확인하세요.',[
  ['제품·서비스 관리','체험·샘플·지원에 활용할 제품과 자료를 준비하세요.','business:products'],
  ['무료 혜택·이용 권한','승인된 기업 혜택과 이용 가능 범위를 확인하세요.','enterpriseBenefitsView']]],
 ['enterprise-work-ad','광고·스폰서 신청','campaign','우리 기업을 더 많은 병원에 알려볼까요?','광고·스폰서십·공동구매 신청은 검토를 거쳐 진행돼요. 신청이 곧 광고 게재를 뜻하지는 않아요.',[
  ['광고 신청·내역','메인·상단·그룹 광고를 신청하고 심사 상태를 확인하세요.','business:AD'],
  ['스폰서 배너 신청','참여하고 있는 모임을 선택해 후원을 제안하세요.','enterprisePlacement'],
  ['공동구매·기존 제휴 내역','기존 신청과 모임별 제휴 권한을 확인하세요.','enterpriseCommerce']]],
 ['enterprise-work-talk','병원·수의사 소통','users','병원과 수의사에게 이야기해 볼까요?','기존에 연결된 거래처와 채팅하고 문의·견적을 이어가세요.',[
  ['병원·수의사 1:1 대화','초대를 수락한 병원·수의사와 대화하세요.','enterpriseContacts'],
  ['추천·거래처 초대','알고 있는 거래처를 초대하고 연결을 확인하세요.','referralNetwork'],
  ['제품 문의·견적','기존 문의와 견적 내용을 확인하세요.','enterpriseQuotes'],
  ['기업 소모임','참여 중인 소모임과 단체 대화를 확인하세요.','enterpriseGroups']]],
 ['enterprise-work-account','내 업무·팀','calendar','오늘 할 일을 확인해 볼까요?','업무, 소속, 자료와 서비스 신청 내역은 여기에서 확인하세요.',[
  ['오늘의 업무','일정, 할 일과 저장한 업무를 확인하세요.','workHub'],
  ['기업 소속·팀원','현재 승인된 기업 소속과 팀원을 확인하세요.','enterprise'],
  ['기업 담당자·권한 관리','기업 팀과 담당 권한을 관리하세요.','enterpriseTeam'],
  ['자료 라이브러리','권한이 있는 개인·기업 자료를 열어 보세요.','enterpriseFiles'],
  ['서비스 신청·내 문의','기존 신청과 문의의 진행 상태를 확인하세요.','enterpriseTickets'],
  ['통합 검색','접근할 수 있는 업무와 자료를 찾아보세요.','globalSearch'],
  ['공동 행사·캘린더','학회와 공동 행사를 살펴보세요.','communityEvents'],
  ['구인구직','등록된 채용과 구직 정보를 살펴보세요.','jobs'],
  ['내 전자명함','거래처에 공유할 명함을 확인하세요.','enterpriseCard']]]
]);
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const isEnterpriseWorkPage=page=>enterpriseWork.some(item=>item[0]===page);
export const renderEnterpriseWork=(data,page)=>{
 const item=enterpriseWork.find(item=>item[0]===page);
 const action=(key,label,cls='')=>`<button type="button" class="${cls}" data-page="${esc(key)}">${esc(label)}</button>`;
 if(data.uxPilot===true){
  if(!item){
   const pending=Array.isArray(data.campaigns)&&data.campaigns.some(c=>['DRAFT','CHANGES_REQUESTED'].includes(c.state));
   return `<div class="dr-enterprise-work dr-enterprise-pilot"><section class="dr-enterprise-hero"><div><p class="dr-eyebrow">${esc(data.name)} · 닥터펫 동물병원 성장 플랫폼</p><h1>우리 제품을 소개하고<br>동물병원과 연결해 볼까요?</h1><p>회사 소개와 제품을 준비하고, 필요한 병원에 지원을 제안하세요.</p><div class="dr-enterprise-actions">${action(pending?'enterprise-work-campaign':'enterprise-work-brand',pending?'작성 중인 캠페인 이어가기':'기업 홈페이지 만들기','dr-button dr-primary')}${action('enterprise-work-matching','병원 요청 보기','dr-button dr-secondary')}</div></div><figure><img src="/unified-1225/home/assets/partnership-team.webp" alt="" width="800" height="600"></figure></section><section aria-label="처음이라면 이렇게 시작하세요"><h2>처음이라면 이렇게 시작하세요</h2><ol class="dr-enterprise-journey"><li><strong>1. 우리 기업 알리기</strong><span>홈페이지에 회사와 제품을 소개하세요.</span>${action('enterprise-work-brand','홈페이지·제품 관리')}</li><li><strong>2. 병원과 연결하기</strong><span>지원 요청을 보고, 연결된 병원과 대화하세요.</span>${action('enterprise-work-talk','병원·수의사 소통')}</li><li><strong>3. 더 많은 병원에 알리기</strong><span>캠페인이나 광고를 신청해 보세요.</span>${action('enterprise-work-ad','광고·스폰서 신청')}</li></ol></section><section id="dr-enterprise-all" aria-label="기업 업무 메뉴"><h2>기업 업무 한곳에서</h2><div class="dr-enterprise-grid">${enterpriseWork.map(([key,label,,,desc])=>`<article><h3>${esc(label)}</h3><p>${esc(desc)}</p>${action(key,label+' 열기','dr-enterprise-link')}</article>`).join('')}</div></section></div>`;
  }
  const [key,label,,title,desc,rows]=item,[[primary,note,route],...others]=rows;
  return `<div class="dr-enterprise-work dr-enterprise-pilot"><section class="dr-enterprise-hero dr-enterprise-category"><div><p class="dr-eyebrow">${esc(data.name)} · ${esc(label)}</p><h1>${esc(title)}</h1><p>${esc(desc)}</p><div class="dr-enterprise-next"><div><strong>${esc(primary)}</strong><p>${esc(note)}</p></div>${action(route,primary,'dr-button dr-primary')}</div></div></section>${others.length?`<section><h2>이어서 할 수 있는 일</h2><div class="dr-enterprise-grid">${others.map(([task,note,key])=>`<article><h3>${esc(task)}</h3><p>${esc(note)}</p>${action(key,task,'dr-enterprise-link')}</article>`).join('')}</div></section>`:''}${key==='enterprise-work-account'&&data.inquiryVisible?action('enterpriseInquiry','기업 문의·제안 접수','dr-enterprise-link'):''}${key==='enterprise-work-matching'?action('enterpriseHospitalDirectory','전국 동물병원 찾아보기','dr-enterprise-link'):''}</div>`;
 }
 if(!item){
  return `<div class="dr-enterprise-work dr-enterprise-aligned"><section class="dr-enterprise-hero"><div><p class="dr-eyebrow">운영 기업방</p><h1>${esc(data.name)}</h1><p>제품·캠페인·병원 지원을 운영하고 동물병원과 수의사를 만나세요.</p><div class="dr-enterprise-actions">${action('enterprise-work-brand','기업 홈페이지·제품','dr-button dr-primary')}${action('enterprise-work-campaign','캠페인 운영','dr-button dr-secondary')}</div></div><figure><img src="/unified-1225/home/assets/partnership-team.webp" alt="" width="800" height="600"></figure></section><section id="dr-enterprise-all" aria-label="기업 업무 메뉴"><h2>주요 업무</h2><div class="dr-enterprise-grid">${enterpriseWork.map(([key,label,,,desc])=>`<article><h3>${esc(label)}</h3><p>${esc(desc)}</p>${action(key,label+' 열기','dr-enterprise-link')}</article>`).join('')}</div></section></div>`;
 }
 const [key,label,,title,desc,rows]=item;
 return `<div class="dr-enterprise-work"><section class="dr-enterprise-hero dr-enterprise-category"><div><p class="dr-eyebrow">${esc(data.name)} · ${esc(label)}</p><h1>${esc(title)}</h1><p>${esc(desc)}</p></div></section><div class="dr-enterprise-grid">${rows.map(([label,note,key],i)=>`<article><h3>${esc(label)}</h3><p>${esc(note)}</p>${action(key,label,'dr-button '+(i===0?'dr-primary':'dr-secondary'))}</article>`).join('')}${key==='enterprise-work-account'&&data.inquiryVisible?`<article><h3>기업 문의·제안 접수</h3>${action('enterpriseInquiry','접수 내역 열기','dr-button dr-secondary')}</article>`:''}</div></div>`;
};
