// Reuses 032 enterprise navigation labels; only public-authorized fields are displayed.
import {enterprisePrimary,enterpriseSection,enterpriseRelatedNavigation} from './reused/enterprise-workspace-navigation.mjs';
import {isEnterpriseWorkPage,renderEnterpriseWork} from './enterprise-workspace-view.mjs?v=20261225-rooms';
const services=[
 ['business:LISTING','우리 기업 입점·제품 관리','회사 소개와 제품·서비스를 관리하세요.','store','listing',['회사 정보','제품','서비스','카테고리']],
 ['business:AD','광고·스폰서십','승인과 집행 조건 확인','tag','advertising',['메인 광고','상단 광고','그룹 광고','스폰서십']],
 ['business:SUPPORT','병원 수요·제안','병원 요청과 제안 진행을 확인하세요.','handshake','matching',['병원 요청','기업 제안','매칭 진행','지원·이행']],
 ['business:CAMPAIGN','캠페인 운영','등록부터 참여·결과·리포트까지','chart','results',['신청','참여','결과','기본 리포트']]
];
const CATEGORY_PAGES=new Set(enterprisePrimary.filter(([key])=>key!=='home').map(([key])=>key));
const SUB_PAGES=new Set(enterprisePrimary.flatMap(([key])=>enterpriseSection(key)?.pages||[]));
export const enterprisePublicPageEnabled = page => page === 'home' || isEnterpriseWorkPage(page) || page === 'enterprise' || page === 'enterpriseInquiry' || CATEGORY_PAGES.has(page) || SUB_PAGES.has(page);
export const publicEnterpriseMenu = ({inquiryVisible=false}={}) => [...enterprisePrimary,['enterprise','기업·팀','users'],...(inquiryVisible?[['enterpriseInquiry','기업 문의·제안 접수','campaign']]:[])].map(item=>[...item]);
const html = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const memberLabels = Object.freeze({OWNER:'기업방 소유자',ADMIN:'기업방 관리자',MEMBER:'기업방 멤버'});
export function publicEnterpriseOverview(data, page) {
 if (!data || typeof data.name !== 'string' || !data.name.trim()) throw Error('ENTERPRISE_OVERVIEW_NOT_VERIFIED');
 if(page==='home'||isEnterpriseWorkPage(page))return renderEnterpriseWork(data,page);
 const name=html(data.name),role=Object.hasOwn(memberLabels,data.memberRole)?memberLabels[data.memberRole]:'기업방 참여 회원';
 if(page==='business:AD'||page==='enterprisePlacement'){
   const sponsor=page==='enterprisePlacement';
   return `<section class="panel section"><h2>${sponsor?'스폰서 배너 신청':'광고 신청·내역'}</h2><p>${name} · 운영팀 심사 후 게시 여부가 결정됩니다. 신청만으로 결제되거나 노출되지는 않습니다.</p>
    <nav class="enterprise-related" aria-label="광고 업무"><button type="button" data-page="${sponsor?'business:AD':'enterprisePlacement'}">${sponsor?'광고 신청·내역':'스폰서 배너 신청'}</button><button type="button" data-page="home">기업 홈으로</button></nav>
    <div data-enterprise-ads-host></div></section>`;
 }
 if(page==='enterpriseInquiry')return '<section class="panel form-panel"><h2>기업 문의·제안 접수</h2><p>기업 업무에 필요한 내용만 적어 주세요. 계정 암호나 의료정보는 적지 마세요.</p><div data-enterprise-inquiry-host></div></section>';
 if(page!=='home'&&page!=='enterprise'&&enterprisePublicPageEnabled(page)){
   const section=enterpriseSection(page);
   const category=enterprisePrimary.find(([key])=>key===(section?.main||page));
   const related=section?.links?.find(([key])=>key===page)?.[1];
   const title=html(related||category?.[1]||'기업 업무');
   const tags=services.find(([key])=>key===(section?.main||page))?.[5]||[];
   const tagList=tags.length?`<ul>${tags.map(label=>`<li>${html(label)}</li>`).join('')}</ul>`:'';
   if(['business:CAMPAIGN','business:APPLICATION','campaign'].includes(page)){
     return `<section class="panel section"><h2>${title}</h2>${enterpriseRelatedNavigation(page)}<div data-enterprise-campaign-draft-host></div><p><button type="button" data-page="home">기업 홈으로</button></p></section>`;
   }
   let note='<p role="status">카테고리는 볼 수 있습니다. 업무 데이터 조회·등록은 아직 운영에 연결되지 않았습니다.</p>';
   return `<section class="panel section"><h2>${title}</h2>${enterpriseRelatedNavigation(page)}${tagList}${note}<p><button type="button" data-page="home">기업 홈으로</button></p></section>`;
 }
 if(page==='enterprise'){
   const label=m=>Object.hasOwn(memberLabels,m.role)?memberLabels[m.role]:'기업방 참여 회원';
   const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}(?:T| )/.test(v)?v.slice(0,10):'가입일 미확인';
   const team=Array.isArray(data.team)?(data.team.length?`<ul>${data.team.map(m=>`<li><strong>${html(m.displayName||'이름 미등록')}</strong> · ${label(m)} · ${date(m.joinedAt)}</li>`).join('')}</ul><small>승인된 현재 소속 회원, 최대 100명</small>`:'<p>현재 조회할 팀원이 없습니다.</p>'):'<p>팀 목록을 확인할 수 없습니다.</p>';
   return `<section class="panel section"><h2>기업·팀</h2><dl><dt>기업명</dt><dd>${name}</dd><dt>내 이용 권한</dt><dd>${role}</dd></dl><h3>승인된 팀원</h3>${team}<p><button type="button" data-page="home">기업방 홈으로</button></p></section>`;
 }
 return `<section class="panel section"><h2>우리 기업방</h2><p>관리자 승인이 확인된 기업 소속입니다.</p><dl><dt>기업명</dt><dd>${name}</dd><dt>내 이용 권한</dt><dd>${role}</dd></dl><button type="button" data-page="enterprise">기업·팀 확인</button><h3>기업 업무 카테고리</h3><div class="dp-form-actions">${enterprisePrimary.slice(1).map(([key,label])=>`<button type="button" data-page="${html(key)}">${html(label)}</button>`).join('')}</div></section>`;
}
