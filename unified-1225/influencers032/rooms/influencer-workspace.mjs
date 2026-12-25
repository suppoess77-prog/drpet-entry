import {SOURCE_MASKED_NAMES} from './influencer-masked-names.mjs';
import {CAPTURE_PROFILE_DETAILS} from './influencer-capture-details.mjs?v=20261106faithful1';
import {PUBLIC_PROFILE_PHOTOS} from './influencer-photo-only.mjs?v=20261106captures2';
import {VERIFIED_PUBLIC_PROFILES} from './influencer-public-profiles.mjs';
import {INFLUENCER_ACCOUNTS,INFLUENCER_SOURCE_STATS,INFLUENCER_SOURCE_ROWS} from './influencer-accounts.mjs';
import {workflowProgress} from './internal-business-ui.mjs';
import {normalizeInfluencers,supporterCohortLabel,createPromotionDraft,PROMOTION_STEPS,ownerInfluencerAccess} from './influencer-model.mjs';
import {mountPromotionConsentR37Preview,mountPromotionApprovedNoticeReview} from './promotion-consent-r37-preview.mjs?v=20261111notice-refresh';
import {createR57Site032PromotionBridgeOff} from './promotion-r57-bridge-off.mjs';
const r58Bridge = createR57Site032PromotionBridgeOff();
// Format preview only: this never establishes OWNER authority or makes a request.
export function previewR58HospitalDraftForReview(draft, roomAccess) {
  if (roomAccess?.kind !== 'hospital') return null;
  return r58Bridge.preview(draft, {
    kind: 'hospital',
    canRequest: roomAccess.canRequest === true,
    subjectId: roomAccess.subjectId,
  });
}
const e = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const instagramIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.1"/><circle cx="17.4" cy="6.8" r="1" fill="currentColor" stroke="none"/></svg>`;
const defaultAvatar = handle => `<div class="if-avatar-group"><div class="if-avatar-default if-avatar-tone-${[...handle].reduce((sum,c)=>sum+c.charCodeAt(0),0)%5}" role="img" aria-label="기본 아바타 · 실제 프로필 사진 아님"><svg viewBox="0 0 64 64" fill="currentColor" aria-hidden="true"><ellipse cx="19" cy="23" rx="6" ry="8" transform="rotate(-25 19 23)"/><ellipse cx="31" cy="16" rx="6" ry="8"/><ellipse cx="44" cy="22" rx="6" ry="8" transform="rotate(25 44 22)"/><ellipse cx="51" cy="34" rx="5" ry="7" transform="rotate(32 51 34)"/><path d="M16 44c0-7 8-17 16-17s17 10 17 17c0 7-8 10-17 7-9 3-16 0-16-7Z"/></svg><span class="if-avatar-instagram">${instagramIcon}</span></div><span class="if-avatar-caption">기본 아바타</span></div>`;
const stylesheet = new URL('./influencer-workspace.css?v=20261109r37consentreview',import.meta.url).href;
const publicProfile = p => VERIFIED_PUBLIC_PROFILES[p.handle] || CAPTURE_PROFILE_DETAILS[p.handle] || null;
export const profileDisplayPriority = p => VERIFIED_PUBLIC_PROFILES[p.handle]?.avatar ? 3 : (Object.hasOwn(PUBLIC_PROFILE_PHOTOS,p.handle) ? (CAPTURE_PROFILE_DETAILS[p.handle] ? 2 : 1) : 0);

const publicAvatar = p => {const detail=publicProfile(p);const v=detail?.avatar?detail:(Object.hasOwn(PUBLIC_PROFILE_PHOTOS,p.handle)?PUBLIC_PROFILE_PHOTOS[p.handle]:null);return v?`<div class="if-avatar-group"><div class="if-avatar-real"><img src="${e(new URL(v.avatar,new URL(import.meta.url.includes('/demo/')?'../../rooms/':'./',import.meta.url)).href)}" width="72" height="72" loading="lazy" alt="${e(v.displayName||'@'+p.handle)}의 실제 Instagram 프로필 사진"><span class="if-avatar-instagram">${instagramIcon}</span></div><span class="if-supporter-mark">${e(p.cohorts.length?p.cohorts.map(c=>supporterCohortLabel(c)).join(" · "):"기수 미확인")}</span><span class="if-photo-person">${e([p.displayName,p.locality].filter(Boolean).join(" · "))}</span></div>`:defaultAvatar(p.handle||p.id).replace(/<\/div>$/,`<span class="if-supporter-mark">${e(p.cohorts.length?p.cohorts.map(c=>supporterCohortLabel(c)).join(" · "):"기수 미확인")}</span><span class="if-photo-person">${e([p.displayName,p.locality].filter(Boolean).join(" · "))}</span></div>`);};
export const publicFollowerText = v => Number.isSafeInteger(v?.followersCount)&&v.followersCount>=0?v.followersCount.toLocaleString('ko-KR'):(typeof v?.followersLabel==='string'&&/^\d+(?:\.\d+)?[천만억]$/.test(v.followersLabel)?v.followersLabel:'');
const publicIdentity = p => {const v=publicProfile(p);return `<div class="if-card-identity"><h3 title="${e(p.handle?'@'+p.handle:p.displayName)}">${p.handle?'@'+e(p.handle):e(p.displayName)}</h3>${v?.displayName?`<strong class="if-public-name" title="${e(v.displayName)}">${e(v.displayName)}</strong>`:''}${v?`<div class="if-public-counts">${publicFollowerText(v)?`<span title="이 계정을 팔로우하는 계정 수">팔로워 <b>${e(publicFollowerText(v))}</b></span>`:''}${Number.isSafeInteger(v.followingCount)&&v.followingCount>=0?`<span title="이 계정이 팔로우하는 계정 수">팔로잉 <b>${v.followingCount.toLocaleString('ko-KR')}</b></span>`:''}</div>`:''}${publicDetails(p)}</div>`;};
const publicDetails = p => {const v=publicProfile(p);return v?`<section class="if-public-details" aria-label="프로필"><p class="if-public-bio" title="${e((v.bioComplete===false&&v.bio?'[소개 일부 확인] ':'')+v.bio)}">${v.bioComplete===false&&v.bio?'[소개 일부 확인] ':''}${e(v.bio)}</p></section>`:'<div class="if-public-details if-public-empty" aria-hidden="true"></div>';};

export function createInfluencerWorkspace({getAccess=()=>null, records=INFLUENCER_ACCOUNTS, initialTab='directory', loadNoticeReview, promotionPilot=null, publicDirectory=false, onRequestLogin=null} = {}) {
  // Public directory is a presentation mode, never a verified member/owner context.
  const guestDirectory = Object.freeze({kind:'public-directory', key:'public-directory', canRequest:false});
  const startingTab=!publicDirectory&&initialTab==='request'?'request':'directory';
  const startingNotice=startingTab==='request'?'현재는 홍보체험단 안내만 제공합니다. 정식 개인정보 동의와 실제 신청 접수는 열리지 않았습니다.':'';
  let scope=null, draft=null, r58Preview=null, editing={}, requestView='guide', guideRole=null, tab=startingTab, filter='', region='', locality='', cohort='', directoryMode='source', visibleCount=24, notice=startingNotice, disposed=false, expiryTimer=null;
  const profiles=normalizeInfluencers(records).sort((a,b)=>profileDisplayPriority(b)-profileDisplayPriority(a));
  const reset = () => {clearTimeout(expiryTimer);expiryTimer=null;scope=null;draft=null;r58Preview=null;editing={};requestView='guide';guideRole=null;tab=startingTab;filter='';region='';locality='';cohort='';directoryMode='source';visibleCount=24;notice=startingNotice;};
  const access = () => {if(disposed)return null;const a=publicDirectory?guestDirectory:getAccess();if(!a){reset();return null;}if(a.key!==scope){reset();scope=a.key;}return a;};
  const progress = () => `<ol class="if-steps" aria-label="닥터펫 중개 진행 순서">${PROMOTION_STEPS.map((s,i)=>`<li${i===0?' aria-current="step"':''}><span>${i+1}</span>${e(s)}</li>`).join('')}</ol>`;
  const isSource = records === INFLUENCER_ACCOUNTS;
  const sourceProfiles = isSource ? INFLUENCER_SOURCE_ROWS.map(r=>({id:'source-'+r.sourceRow,sourceRow:r.sourceRow,displayName:SOURCE_MASKED_NAMES[r.sourceRow]||r.maskedName,region:r.region,locality:r.locality,handle:r.instagramIds[0]||'',handles:r.instagramIds,url:r.instagramIds[0]?`https://www.instagram.com/${r.instagramIds[0]}/`:'',cohorts:[r.cohort],blogUrls:r.blogUrls,repeatedAccount:r.repeatedAccount})).sort((a,b)=>Number(Boolean(b.url))-Number(Boolean(a.url))||profileDisplayPriority(b)-profileDisplayPriority(a)) : [];
  const available = () => isSource?sourceProfiles:profiles;
  const allRows = isSource?sourceProfiles:profiles;
  const regions = [...new Set(allRows.map(p=>p.region).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko'));
  const cohorts = (isSource?Object.keys(INFLUENCER_SOURCE_STATS.cohorts):[...new Set(profiles.flatMap(p=>p.cohorts))]).sort((a,b)=>a.localeCompare(b,'ko'));
  const localities = () => [...new Set(allRows.filter(p=>!region||p.region===region).map(p=>p.locality).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko'));
  const filtered = () => available().filter(p=>(!region||p.region===region)&&(!locality||p.locality===locality)&&(!cohort||p.cohorts.includes(cohort)));
  const options = (items,current,label=value=>value) => items.map(v=>`<option value="${e(v)}" ${current===v?'selected':''}>${e(label(v))}</option>`).join('');
  const directory = () => `<section class="if-panel"><div class="if-section-title"><div><h2 class="if-directory-title">닥터펫 서포터즈</h2><p>기수와 지역을 선택해 우리 병원·기업에 맞는 계정을 찾아보세요.</p></div></div><div class="if-filters"><label class="if-cohort-filter">명단 기수<select data-if-cohort><option value="">닥터펫 서포터즈 전체 기수</option>${options(cohorts,cohort,supporterCohortLabel)}</select></label><label>광역 지역<select data-if-region><option value="">전체 지역</option>${options(regions,region)}</select></label><label>시·군·구<select data-if-locality><option value="">전체 시·군·구</option>${options(localities(),locality)}</select></label></div><div class="if-filter-footer"><button type="button" data-if-reset>필터 초기화</button></div><div class="if-results" aria-live="polite">${cards(filtered())}</div></section>`;
  const profileCard = p => `<article class="if-profile" ${p.sourceRow?`data-if-source-row="${p.sourceRow}"`:''}><div class="if-card-top">${publicAvatar(p)}${publicIdentity(p)}</div>${p.cohorts.length>1?'<p class="if-cohort-multiple">복수 기수 기록</p>':''}${p.repeatedAccount?'<p class="if-cohort-multiple">같은 계정이 다른 원본 행에도 기록됨</p>':''}<div class="if-profile-actions">${p.url?`<a class="if-profile-primary" href="${e(p.url)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">${instagramIcon}인스타그램 보기 →<span class="if-sr-only"> @${e(p.handle)} (새 탭)</span></a>`:'<p class="if-missing-account">Instagram 주소 미기재</p>'}${(p.handles||[]).slice(1).map(h=>`<a class="if-extra-account" href="https://www.instagram.com/${e(h)}/" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">@${e(h)} 보기 →</a>`).join('')}${p.blogUrls.map((u,i)=>`<a class="if-blog" href="${e(u)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">블로그 보기${p.blogUrls.length>1?' '+(i+1):''} →</a>`).join('')}${!p.url&&!p.blogUrls.length?'<small>블로그 주소 미기재</small>':''}</div></article>`;
  const cards = shown => {
    if(!available().length)return `<div class="if-empty"><h3>연결된 계정이 없습니다</h3><p>계정 주소를 확인한 뒤 연결할 수 있습니다.</p></div>`;
    if(!shown.length)return `<div class="if-empty"><h3>검색 결과가 없어요</h3><p>다른 계정·지역을 검색하거나 필터를 초기화해 주세요.</p></div>`;
    const count=Math.min(visibleCount,shown.length),unit=directoryMode==='source'?'행':'개 계정';
    return `<p class="if-result-count" hidden>전체 ${available().length}${unit} · 검색 결과 <strong>${shown.length}${unit}</strong> · ${count}${unit} 표시</p><div class="if-profile-grid">${shown.slice(0,count).map(profileCard).join('')}</div><div class="if-pagination">${count<shown.length?`<button type="button" class="if-page-next" data-if-more aria-label="명단 더 보기">더 보기 <span aria-hidden="true">→</span></button>`:'<p class="if-list-end">마지막까지 모두 표시했습니다.</p>'}</div>`;
  };
  const requestForm = a => !a.canRequest ? `<section class="if-panel if-empty"><h2>병원·기업 명의로 홍보 신청</h2><p>수의사방에서는 인플루언서 프로필을 볼 수 있습니다.<br>신청 초안은 소속 병원방 또는 기업방에서 작성해 주세요.</p></section>` : `<section class="if-panel"><div class="if-section-title"><div><button type="button" class="if-guide-change" data-if-return-guide>신청 안내로 돌아가기</button><h2 data-if-pilot-heading>체험단 홍보 신청 초안</h2><p>닥터펫이 신청을 검토한 뒤 인플루언서를 별도로 모집하고 최종 선정합니다.</p></div><span class="if-status" data-if-pilot-badge>로컬 초안</span></div><p class="if-fee"><strong>초반 신청비 무료</strong><span>제공 혜택·배송·콘텐츠 제작 등 별도 비용은 검토 후 협의합니다.</span></p><div class="if-subject"><small>신청 명의</small><strong>${e(a.subjectName)}</strong></div><p class="if-warning" data-if-pilot-off-copy>실제 접수 미연결 · 작성 내용은 이 화면의 메모리에만 보관됩니다. 새로고침·화면 이탈·로그아웃 시 삭제되며 닥터펫에 전송되지 않습니다. 실제 개인정보는 입력하지 마세요.</p>${progress()}<form data-if-request class="if-form"><label>홍보 제목 <span>필수</span><input name="title" maxlength="120" required placeholder="예: 반려동물 건강관리 서비스 소개" value="${e(editing.title)}"></label><label class="if-wide">홍보할 내용 <span>필수</span><textarea name="description" maxlength="4000" required placeholder="홍보 목적과 제품·서비스를 소개해 주세요.">${e(editing.description)}</textarea></label><label>희망 모집 인원 <span>필수</span><input type="number" name="capacity" min="1" max="10000" step="1" required placeholder="희망 인원 입력" value="${e(editing.capacity)}"><small>실제 참여 인원은 접수 후 협의합니다.</small></label><label>활동 지역 <span>선택</span><input name="region" maxlength="100" value="${e(editing.region)}" placeholder="예: 서울 또는 전국 배송"></label><label>희망 시작일 <span>선택</span><input type="date" name="startsAt" value="${e(editing.startsAt)}"></label><label>희망 종료일 <span>선택</span><input type="date" name="endsAt" value="${e(editing.endsAt)}"></label><label class="if-wide">제공 혜택·활동 조건 <span>선택</span><textarea name="benefits" maxlength="2000" placeholder="제품·체험 제공 내용과 원하는 활동을 적어 주세요.">${e(editing.benefits)}</textarea></label><label class="if-wide">희망 예산 <span>선택</span><input name="requestedBudget" maxlength="100" value="${e(editing.requestedBudget)}" placeholder="미정 또는 협의 희망 금액"><small>계약·결제·모집 공개는 진행되지 않습니다.</small></label><div class="if-actions if-wide" data-if-pilot-off-copy><button class="if-primary" type="submit">이 화면에 초안 보관</button><button type="button" data-if-clear>초안 지우기</button><button type="button" disabled aria-describedby="if-disconnected">닥터펫에 신청 보내기</button></div><p class="if-wide if-small" id="if-disconnected" data-if-pilot-off-copy>접수 기능이 연결되면 별도 확인 후 보낼 수 있습니다. 현재는 신청 접수·모집·선정이 이루어지지 않습니다.</p></form>${draft?`<aside class="if-draft" data-if-pilot-off-copy><strong>초안 보관 중 · 미접수</strong><p>${e(draft.body.title)} · 희망 ${draft.body.capacity}명</p>${workflowProgress({kind:'SUPPORT',state:'DRAFT'})}<small>기존 지원 요청의 작성 상태를 재사용합니다. 이후 단계는 모두 미진행입니다.</small></aside>`:''}</section>`;
  const roleLabel = role => role==='enterprise'?'기업':'병원 원장';
  const roleGuide = a => {
    const role=guideRole|| (a.kind==='enterprise'?'enterprise':'hospital'), own=a.canRequest&&a.kind===role;
    return `<section class="if-panel if-guide"><div class="if-section-title"><div><h2>${roleLabel(role)} 홍보 신청 안내</h2><p>신청 목적과 조건을 먼저 확인한 뒤 초안을 작성해 주세요.</p></div><button type="button" class="if-guide-change" data-if-role-picker>병원·기업 안내 선택</button></div><div class="if-role-summary"><strong>${role==='hospital'?'우리 병원에 맞는 홍보를 준비하세요':'제품·서비스를 알릴 홍보를 준비하세요'}</strong><p>${role==='hospital'?'병원과 제공 서비스의 소개, 활동 지역, 희망 일정과 제공 가능한 혜택을 정리합니다.':'제품·서비스 소개, 제공 혜택, 배송 여부와 희망 활동 조건을 정리합니다.'}</p></div><p class="if-fee"><strong>초반 홍보 신청비 무료</strong><span>체험 제공·배송·콘텐츠 제작 등 캠페인 조건과 별도 비용은 검토 후 협의합니다.</span></p><ol class="if-guide-steps"><li><strong>1. 내용 준비</strong><span>홍보 목적·희망 인원·일정·조건을 정리합니다.</span></li><li><strong>2. 닥터펫 검토</strong><span>접수 기능 연결 후 신청 내용을 검토하고 캠페인 조건을 협의합니다.</span></li><li><strong>3. 모집·최종 선정</strong><span>인플루언서 모집과 최종 선정은 닥터펫이 진행합니다.</span></li><li><strong>4. 활동·결과 확인</strong><span>협의한 조건에 따라 진행합니다. 참여 인원이나 성과를 보장하지 않습니다.</span></li></ol><p class="if-warning">현재 실제 접수와 운영자 현황 연결은 준비 중입니다. 초안 작성만 가능하며 닥터펫에 전송되지 않습니다.</p>${own?`<div class="if-actions"><button type="button" class="if-primary" data-if-open-form>${roleLabel(role)} 명의 신청 초안 작성</button></div>`:`<p class="if-guide-permission">현재 ${a.kind==='vet'?'수의사방':a.kind==='enterprise'?'기업방':'병원방'}에서는 이 명의로 신청할 수 없습니다. 승인된 ${role==='hospital'?'병원방':'기업방'}으로 전환해 주세요.</p><div class="if-actions"><button type="button" data-if-role-room>승인된 역할방 확인</button></div>`}</section>`;
  };
  const roleDialog = () => `<dialog class="if-role-dialog" data-if-role-dialog aria-label="홍보 신청 명의 선택"><div class="if-dialog-head"><h2>누구의 홍보를 준비하시나요?</h2><button type="button" data-if-role-close aria-label="안내 닫기">×</button></div><p>현재 승인된 역할의 권한은 그대로 유지됩니다.</p><div class="if-role-options"><button type="button" data-if-guide-role="hospital"><strong>병원 원장</strong><span>병원·서비스 홍보 안내 보기</span></button><button type="button" data-if-guide-role="enterprise"><strong>기업</strong><span>제품·서비스 홍보 안내 보기</span></button></div><small>역할을 선택해도 가입·권한 부여·신청 제출은 이루어지지 않습니다.</small></dialog>`;
  const request = a => requestView==='form'?requestForm(a):roleGuide(a);
  function markup() {
    const a=access();
    if(!a)return `<section class="if-denied" role="status"><h2>이용 권한을 확인해 주세요</h2><p>인플루언서 공간은 인증된 병원·수의사·기업의 비공개 업무영역에서만 이용할 수 있습니다.</p></section>`;
    return `<section class="if-workspace" data-if-workspace><link rel="stylesheet" href="${e(stylesheet)}"><header class="if-hero"><div class="if-hero-copy"><span class="if-eyebrow">DOCTORPET · 병원·기업 전용</span><h1>우리 병원·관계 기업 홍보,<br><em>닥터펫에 신청하세요</em></h1><p><strong class="if-network-scale">반려동물 분야 인플루언서</strong>를 살펴보고 홍보를 준비하세요.<span data-if-pilot-global-off-copy><br>${publicDirectory?'지역과 기수별로 참여 인플루언서를 살펴보세요.':'지금은 신청 초안 작성만 가능하며 접수 일정은 별도로 안내합니다.'}</span></p><div class="if-hero-benefits"><span>초반 신청비 무료</span><span>모집·선정은 닥터펫</span></div><small class="if-hero-terms">체험 제공·콘텐츠 제작 등 캠페인 조건은 별도 협의합니다.</small></div><div class="if-hero-visual" aria-label="Instagram 홍보 안내"><div class="if-hero-orbit"><span class="if-hero-camera">${instagramIcon}</span><div class="if-hero-symbol" aria-hidden="true">@<span>→</span></div><span class="if-hero-free">신청비<br><strong>FREE</strong></span></div><p>우리 병원의 새로운 이야기</p><div class="if-hero-flow"><span>병원·기업</span><b aria-hidden="true">→</b><span>닥터펫</span><b aria-hidden="true">→</b><span>서포터즈</span></div></div></header><div class="if-contract"><strong>신청은 병원·기업에서, 모집과 최종 선정은 닥터펫에서</strong></div><nav class="if-tabs" aria-label="인플루언서 공간"><button type="button" data-if-tab="directory" aria-current="${tab==='directory'?'page':'false'}">인플루언서 보기</button><button type="button" data-if-tab="request" aria-current="${tab==='request'?'page':'false'}">체험단 홍보 신청</button></nav><p class="if-live" role="status" aria-live="polite">${e(notice)}</p><div data-if-body>${tab==='directory'?directory():request(a)}</div>${roleDialog()}</section>`;
  }
  function bind(root) {
    const a=access(), host=root?.querySelector('[data-if-workspace]');
    if(!host||!a)return;
    clearTimeout(expiryTimer);if(Number.isFinite(a.expiresAt)&&a.expiresAt-Date.now()<2147483647)expiryTimer=setTimeout(()=>{if(!access()){host.innerHTML='<p role="status">로그인이 만료되어 초안을 지웠습니다. 다시 로그인해 주세요.</p>';}},Math.max(0,a.expiresAt-Date.now()+1));
    const current=()=>{const now=access();if(now?.key!==a.key){host.replaceChildren();return false;}return true;};
    const redraw=()=>{
      if(!current())return false;
      const body=host.querySelector('[data-if-body]');
      body.innerHTML=tab==='directory'?directory():request(access());
      host.querySelector('.if-live').textContent=notice;
      const offCopy=host.querySelector('[data-if-pilot-global-off-copy]');if(offCopy)offCopy.hidden=false;
      host.querySelectorAll('[data-if-tab]').forEach(b=>b.setAttribute('aria-current',b.dataset.ifTab===tab?'page':'false'));
      bind(root);
      return true;
    };
    const showPanelTop=selector=>{
      const body=host.querySelector('[data-if-body]'),view=host.ownerDocument.defaultView;
      const header=host.closest('.dp-shell')?.querySelector('.dp-top');
      const offset=header&&['fixed','sticky'].includes(view.getComputedStyle(header).position)?header.getBoundingClientRect().height:0;
      body.style.scrollMarginTop=`${offset+12}px`;
      host.querySelector(selector)?.focus({preventScroll:true});
      body.scrollIntoView({behavior:'instant',block:'start',inline:'nearest'});
    };
    host.querySelectorAll('[data-if-tab]').forEach(b=>b.onclick=()=>{if(!current())return;if(publicDirectory&&b.dataset.ifTab==='request'){if(typeof onRequestLogin==='function')onRequestLogin();return;}tab=b.dataset.ifTab;notice='';if(tab==='directory'){filter='';region='';locality='';cohort='';visibleCount=24;}else requestView='guide';if(redraw()){showPanelTop(`[data-if-tab="${tab}"]`);if(tab==='request')host.querySelector('[data-if-role-dialog]')?.showModal();}});
    const bindMore=()=>{host.querySelector('[data-if-more]')?.addEventListener('click',()=>{if(!current())return;visibleCount+=48;renderResults();});};
    const renderResults=()=>{host.querySelector('.if-results').innerHTML=cards(filtered());bindMore();};
    bindMore();
    host.querySelector('[data-if-region]')?.addEventListener('change',ev=>{if(!current())return;region=ev.target.value;locality='';visibleCount=24;const select=host.querySelector('[data-if-locality]');select.innerHTML='<option value="">전체 시·군·구</option>'+options(localities(),locality);renderResults();});
    host.querySelector('[data-if-locality]')?.addEventListener('change',ev=>{if(!current())return;locality=ev.target.value;visibleCount=24;renderResults();});
    host.querySelector('[data-if-cohort]')?.addEventListener('change',ev=>{if(!current())return;cohort=ev.target.value;visibleCount=24;renderResults();});
    host.querySelector('[data-if-reset]')?.addEventListener('click',()=>{if(!current())return;filter='';region='';locality='';cohort='';visibleCount=24;redraw();});
    // Public mode binds only directory controls; never mount consent, draft or submit adapters.
    if(publicDirectory)return;
    const dialog=host.querySelector('[data-if-role-dialog]');
    const openRoleDialog=()=>{if(current()&&dialog&&!dialog.open)dialog.showModal();};
    host.querySelector('[data-if-role-picker]')?.addEventListener('click',openRoleDialog);
    const closeRole=host.querySelector('[data-if-role-close]');if(closeRole)closeRole.onclick=()=>dialog.close();
    if(dialog)dialog.onclick=event=>{if(event.target===dialog)dialog.close();};
    host.querySelectorAll('[data-if-guide-role]').forEach(button=>button.onclick=()=>{if(!current())return;guideRole=button.dataset.ifGuideRole;requestView='guide';dialog.close();if(redraw())showPanelTop('[data-if-role-picker]');});
    host.querySelector('[data-if-open-form]')?.addEventListener('click',()=>{const now=access();if(!current()||!now.canRequest||now.kind!==(guideRole||(now.kind==='enterprise'?'enterprise':'hospital')))return;requestView='form';if(redraw())showPanelTop('[data-if-return-guide]');});
    host.querySelector('[data-if-return-guide]')?.addEventListener('click',()=>{if(!current())return;requestView='guide';if(redraw())showPanelTop('[data-if-role-picker]');});
    host.querySelector('[data-if-role-room]')?.addEventListener('click',()=>{if(!current())return;const selector=host.closest('.dp-shell')?.querySelector('#contextSwitch');if(selector){const popover=selector.closest('details');if(popover)popover.open=true;selector.focus({preventScroll:true});}else host.querySelector('.if-guide-permission').textContent+=' 화면 상단의 내 방 전환에서 승인된 역할방을 확인할 수 있습니다.';});
    const form=host.querySelector('[data-if-request]');
    mountPromotionConsentR37Preview(form,access);
    void promotionPilot?.mount(form,()=>createPromotionDraft(Object.fromEntries(new FormData(form)),access()));
    void mountPromotionApprovedNoticeReview(host.querySelector('.if-guide'),access,loadNoticeReview);
    form?.addEventListener('input',()=>{if(current())editing=Object.fromEntries(new FormData(form));});
    form?.addEventListener('submit',ev=>{ev.preventDefault();if(!current()||form.dataset.promotionPilotReady==='true')return;try{editing=Object.fromEntries(new FormData(form));const nextDraft=createPromotionDraft(editing,access());r58Preview=null;if(nextDraft.subjectType==='HOSPITAL'){try{r58Preview=previewR58HospitalDraftForReview(nextDraft,access());}catch{r58Preview=null;}}draft=nextDraft;notice=r58Preview?'이 화면에 초안을 보관했습니다. 서버 신청 형식만 확인했으며 실제 신청은 접수되지 않았습니다.':'이 화면에 초안을 보관했습니다. 실제 신청은 접수되지 않았습니다.';redraw();}catch(err){host.querySelector('.if-live').textContent=err.message;}});
    host.querySelector('[data-if-clear]')?.addEventListener('click',()=>{if(!current())return;draft=null;r58Preview=null;editing={};notice='초안을 지웠습니다. 전송된 내용은 없습니다.';redraw();});
  }
  return Object.freeze({markup,bind,reset,dispose(){reset();disposed=true;},snapshot(){return access()&&draft?structuredClone(draft):null;},r58Preview(){return access()&&r58Preview?structuredClone(r58Preview):null;}});
}
export function mountOwnerInfluencerPanel({root,getContext}={}) {
  const initial=ownerInfluencerAccess(getContext?.());
  if(!root?.ownerDocument||!initial)return {dispose(){}};
  const outer=root.ownerDocument.createElement('section');outer.className='if-owner-entry';outer.id='influencers';
  const button=root.ownerDocument.createElement('button');button.type='button';button.textContent='인플루언서 보기 · 체험단 홍보 신청';
  const content=root.ownerDocument.createElement('div');content.hidden=true;outer.append(button,content);root.append(outer);
  const workspace=createInfluencerWorkspace({getAccess:()=>{const a=ownerInfluencerAccess(getContext?.());return a?.key===initial.key?a:null;}});
  const click=()=>{if(ownerInfluencerAccess(getContext?.())?.key!==initial.key){workspace.dispose();outer.remove();return;}if(content.hidden){content.hidden=false;content.innerHTML=workspace.markup();workspace.bind(content);button.setAttribute('aria-expanded','true');}else{workspace.reset();content.replaceChildren();content.hidden=true;button.setAttribute('aria-expanded','false');}};
  button.setAttribute('aria-expanded','false');button.addEventListener('click',click);
  return Object.freeze({dispose(){workspace.dispose();button.removeEventListener('click',click);content.replaceChildren();outer.remove();}});
}
