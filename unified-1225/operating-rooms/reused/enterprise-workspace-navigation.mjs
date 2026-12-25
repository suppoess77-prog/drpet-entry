// Presentation only. Routes and server-approved context keys remain unchanged.
const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const enterprisePrimary=[['home','기업 홈','home'],['business:CAMPAIGN','캠페인 운영','campaign'],['business:LISTING','우리 기업 입점·제품 관리','business'],['business:SUPPORT','병원 수요·제안','support'],['business:AD','광고·스폰서십','grid']];
const sections=[
 {main:'business:CAMPAIGN',pages:['business:CAMPAIGN','business:APPLICATION','business:benefits','business:benefitHistory','business:BENEFIT','business:BENEFIT_CLAIM','campaign','enterpriseContract'],links:[['business:CAMPAIGN','등록·심사·모집'],['business:APPLICATION','신청·참여·결과']],legacy:['campaign','이전 캠페인 기록']},
 {main:'business:LISTING',pages:['business:LISTING','business:products','business:PRODUCT','business:SERVICE','enterpriseProducts'],links:[['business:LISTING','기업 입점·회사 소개'],['business:products','제품 관리'],['business:SERVICE','서비스 관리']]},
 {main:'business:SUPPORT',pages:['business:SUPPORT','business:PROPOSAL','business:credits','matching'],links:[['business:SUPPORT','병원 수요'],['business:PROPOSAL','제안·진행'],['matching','병원·기업 매칭'],['business:credits','제안권 계약·이용 내역']]},
 {main:'business:AD',pages:['business:AD','enterprisePlacement'],links:[]}
];
export function enterpriseSection(page){return sections.find(s=>s.pages.includes(page));}
export function enterpriseActivePage(page){return enterpriseSection(page)?.main||page;}
export function enterpriseRelatedNavigation(page){
 const section=enterpriseSection(page);if(!section?.links.length)return '';
 const selected=page==='business:PRODUCT'?'business:products':page;
 return `<nav class="enterprise-related" aria-label="관련 업무">${section.links.map(([p,n])=>`<button type="button" data-page="${e(p)}"${selected===p?' aria-current="page"':''}>${e(n)}</button>`).join('')}${section.legacy&&page!=='business:CAMPAIGN'?`<details class="enterprise-archive"><summary>이전 기록</summary><button type="button" data-page="${e(section.legacy[0])}">${e(section.legacy[1])}</button><button type="button" data-page="business:benefitHistory">기존 무료 혜택 기록</button></details>`:''}</nav>`;
}
export function workspaceIdentity(kind,current,profile,affiliations=[]){
 if(kind==='admin')return '닥터펫 운영관리';
 if(kind==='vet')return profile?.display_name?.trim()||'수의사 이름 확인 필요';
 if(['hospital','enterprise'].includes(kind)){
  const field=kind==='hospital'?'hospital_id':'enterprise_id',id=current?.room?.[field];
  const affiliation=id&&affiliations.find(a=>a[field]===id&&a.status==='ACTIVE'&&a.verification_status==='VERIFIED');
  return affiliation?.name?.trim()||current?.name||`${kind==='hospital'?'병원':'기업'} 정보 확인 필요`;
 }
 return current?.name||profile?.display_name||'내 공간';
}
