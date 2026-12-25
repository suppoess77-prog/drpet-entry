const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const hiddenV1Routes={vet:new Set(['vetInsurance','vetCareer','vetAssistant']),enterprise:new Set(['enterpriseEducation','enterpriseReward','enterpriseReport','enterpriseAssistant','enterpriseNetwork','partnership'])};
export const visibleV1Route=(role,page)=>!hiddenV1Routes[role]?.has(page);
export const serviceCopy={
 requests:['check','내 신청·지원·매칭','현재 역할방 명의로 신청한 업무의 진행 상황과 결과를 확인하세요.'],
 CAMPAIGN:['campaign','캠페인','제품·혜택·참여 조건을 확인하고 신청과 진행 결과를 관리하세요.'],
 APPLICATION:['check','내 신청 현황','신청 명의와 처리 상태를 확인하고 다음 업무를 진행하세요.'],
 SUPPORT:['support','무료지원센터','필요한 분야를 선택하면 담당자가 검토하고 지원 기업과 연결합니다.'],
 LISTING:['business','우리 기업 무료 입점','기본 입점은 무료입니다. 회사와 제품·서비스 정보를 등록해 주세요.'],
 AD:['campaign','광고·제휴·스폰서십','희망 위치와 기간을 신청하면 심사 후 계약·입금을 확인합니다.'],
 PROPOSAL:['users','기업 제안·매칭','허용된 요청의 조건을 확인하고 제안부터 이행 결과까지 관리하세요.'],
 directory:['business','입점기업·서비스','승인된 기업의 제품·서비스를 분야별로 살펴보세요.'],
 GROUP_NOTICE:['users','그룹 공지','함께하는 모임의 소식과 안내를 확인하세요.'],
 GROUP_EVENT:['calendar','그룹 일정','모임 일정을 확인하고 참여 의사를 남기세요.'],
 groupManagement:['shield','그룹 관리','운영 중인 그룹과 협찬 기업 접수 허용을 관리하세요.'],
 operations:['grid','오늘 처리할 업무','담당 권한 안에서 접수·심사·선정·매칭 업무를 처리하세요.'],
 finance:['business','계약·청구·입금','계약 근거와 법인 계좌이체 입금 확인을 업무별로 기록하세요.']
};
export const adminServiceCopy={
 CAMPAIGN:['campaign','캠페인 심사','기업이 제출한 혜택·기간·조건을 검토합니다. 신청자 선정은 별도 업무입니다.'],
 APPLICATION:['check','캠페인 신청자 관리','신청 명의와 현재 상태를 확인하고 허용된 선정·결과 업무를 처리합니다.'],
 SUPPORT:['support','무료지원 요청 관리','병원·수의사 개인의 요청 내용과 지원 분야를 검토합니다.'],
 LISTING:['business','기업 입점 심사','허용된 기업의 소개·자료·공개 동의 항목을 검토합니다.'],
 AD:['campaign','광고·스폰서십 관리','신청 내용과 승인된 집행 조건을 확인합니다.']
};
export const enterpriseServiceCopy={
 CAMPAIGN:['campaign','캠페인 운영','등록부터 모집·참여·결과와 리포트까지 관리하세요.'],
 APPLICATION:['check','신청·참여·결과','우리 기업 캠페인의 신청자와 제공·수령·결과를 확인하세요.'],
 LISTING:['business','기업 입점·회사 소개','기본 입점은 무료입니다. 회사 소개와 공개할 자료를 관리하세요.'],
 PRODUCT:['business','제품 관리','우리 기업의 제품과 사진·자료를 관리하세요.'],
 SERVICE:['business','서비스 관리','우리 기업의 서비스 소개와 사진·자료를 관리하세요.'],
 SUPPORT:['support','병원 수요·제안','열람이 허용된 요청을 확인하고 지원을 제안하세요.'],
 PROPOSAL:['users','제안·진행','우리 기업의 지원 제안과 매칭·이행 현황을 확인하세요.'],
 AD:['campaign','광고·스폰서십','광고 신청과 심사·집행 현황을 확인하세요.']
};
export function serviceTitle(page,role,detail=false){if(page==='directory'&&['hospital','vet'].includes(role))return role==='vet'?'기업·제품 서비스':'입점기업·제품';const c=(role==='admin'?adminServiceCopy[page]:role==='enterprise'?enterpriseServiceCopy[page]:null)||serviceCopy[page];return detail&&role==='admin'?({APPLICATION:'캠페인 신청 상세',SUPPORT:'지원 요청 검토',LISTING:'입점 신청 검토',CAMPAIGN:'캠페인 심사 상세'}[page]||c?.[1]):role==='vet'&&page==='SUPPORT'?'개인 지원·매칭':c?.[1];}
export function serviceIntro(page,role,icon){const x=(role==='admin'?adminServiceCopy[page]:role==='enterprise'?enterpriseServiceCopy[page]:null)||serviceCopy[page];if(!x)return '';return `<div class="ib-intro"><span class="ib-icon">${icon(x[0])}</span><p>${e(x[2])}</p></div>`;}
export function stateText(kind,state,fallback='상태 확인'){return ({BENEFIT_CLAIM:{CONFIRMED:'신청 확정',PROVIDED:'제공 확인',COMPLETED:'수령·완료'},APPLICATION:{SUBMITTED:'신청 접수·선정 대기',SELECTED:'선정 완료',STARTED:'참여 중',RESULT_SUBMITTED:'결과 확인 대기',COMPLETED:'결과 승인·완료'},SUPPORT:{OPEN:'접수·검토 대기',REVIEWED:'검토 완료·기업 후보 확인',CONNECTED:'연결 완료',CONFIRMED:'수령 확인'},LISTING:{SUBMITTED:'입점 심사 대기',APPROVED:'입점 승인'},CAMPAIGN:{OPEN:'모집 중',CLOSED:'모집 종료'}}[kind]?.[state])||fallback;}
export function detailLabel(kind,role){return role==='admin'?({APPLICATION:'신청 내용 검토',SUPPORT:'지원 요청 검토',LISTING:'입점 신청 검토',CAMPAIGN:'캠페인 심사 상세'}[kind]||'업무 내용 확인'):({CAMPAIGN:'캠페인 자세히 보기',APPLICATION:'신청 내용 보기',SUPPORT:'지원 요청 보기',LISTING:'입점 정보 보기',GROUP_NOTICE:'공지 보기',GROUP_EVENT:'일정 보기'}[kind]||'진행 내용 보기');}
export function commandText(cmd,kind,fallback){if(['PRODUCT','SERVICE'].includes(kind)){if(cmd==='cancel')return '품목 비활성화';if(cmd==='approve')return '품목 공개 승인';}if(cmd==='submit')return {SUPPORT:'지원 요청 제출',LISTING:'입점 심사 요청',CAMPAIGN:'캠페인 심사 요청'}[kind]||'심사 요청';if(cmd==='approve'&&kind==='CAMPAIGN')return '캠페인 승인';if(cmd==='approve'&&kind==='LISTING')return '입점 승인';return fallback;}
export function subjectBadge(record){const name={HOSPITAL:'병원 명의',PERSON:'수의사 개인 명의',GROUP:'그룹 명의'}[record.subject_type]||(record.enterprise_id?'기업 명의':'');return name?`<span class="ib-subject-badge">${e(name)}</span>`:'';}
export function compactTitle(record,fallback){const title=record.body?.title||record.title||fallback;return /\[SYNTHETIC/i.test(title)?'합성 검수용 · '+(serviceCopy[record.kind]?.[1]||fallback):title;}
export function scopeNotice(scopes={}){return `<aside class="ib-scope-note"><strong>현재 계정의 관리 범위</strong><p>목록은 서버에서 허용한 업무만 표시합니다. ${scopes.ENTERPRISE_ADMIN?'기업 입점 전체 관리 권한이 확인됐습니다.':'기업 전체 집계 권한은 확인되지 않았습니다. 지정 조직 권한이 있으면 해당 입점 목록에서 확인하세요.'}</p><button class="secondary" data-page="business:LISTING">기업 입점 심사 목록</button></aside>`;}
export function categoryCards(rows,selected='',{field=false}={}){return `<fieldset class="ib-categories"><legend>${field?'지원·서비스 분야 선택':'분야별 보기'}</legend><div class="ib-category-grid">${field?'':`<button type="button" data-ib-category="" aria-pressed="${!selected}">전체</button>`}${rows.map(c=>field?`<label><input type="radio" name="categoryCode" value="${e(c.code)}" ${selected===c.code?'checked':''} required><span>${e(c.name)}</span></label>`:`<button type="button" data-ib-category="${e(c.code)}" aria-pressed="${selected===c.code}">${e(c.name)}</button>`).join('')}</div></fieldset>`;}
export function categoryFilter(rows,selected=''){
 const choices=[{code:'',name:'전체 분야'},...rows],name=choices.find(c=>c.code===selected)?.name||'전체 분야';
 const buttons=()=>choices.map(c=>`<button type="button" data-ib-category="${e(c.code)}" aria-pressed="${selected===c.code}">${e(c.name)}</button>`).join('');
 return `<div class="v65-category-desktop" aria-label="분야별 보기">${buttons()}</div><div class="v65-category-mobile"><button type="button" data-category-open="v65-category" aria-haspopup="dialog">${e(name)} <span aria-hidden="true">⌄</span></button></div><dialog id="v65-category" class="v65-category-dialog" aria-labelledby="v65-category-title"><div class="v65-dialog-head"><h2 id="v65-category-title">분야 선택</h2><button type="button" data-category-close aria-label="분야 선택 닫기">×</button></div><div class="v65-category-options">${buttons()}</div></dialog>`;
}
export const supportOptions=['상담을 받고 싶어요','제품·샘플을 받고 싶어요','장비 체험·시연이 필요해요','견적·조건을 비교하고 싶어요','협찬·홍보가 필요해요','운영 문제를 해결하고 싶어요'];
export function supportForm(body,categories){return `<label class="ib-support-category">지원 분야 (필수)<select name="categoryCode" required><option value="">필요한 지원 분야를 선택해 주세요</option>${categories.map(c=>`<option value="${e(c.code)}" ${body.categoryCode===c.code?'selected':''}>${e(c.name)}</option>`).join('')}</select></label><fieldset class="ib-needs"><legend>어떤 도움이 필요한가요?</legend>${supportOptions.map(v=>`<label><input type="checkbox" name="supportNeed" value="${e(v)}" ${(body.supportNeeds||[]).includes(v)?'checked':''}><span>${e(v)}</span></label>`).join('')}</fieldset><label>추가 설명 (선택)<textarea name="description" maxlength="4000" placeholder="제품명·상황 등 꼭 필요한 내용만 적어 주세요.">${e(body.description||'')}</textarea></label><label>요청 제목 (자동 구성 · 직접 수정 가능)<input name="title" value="${e(body.title||'')}" maxlength="120" placeholder="선택한 분야로 제목이 만들어집니다."></label>`;}
export function ownerSummary(name,value,label){return `<div class="ib-owner"><span>${e(label)}</span><strong>${e(name)}</strong></div><input type="hidden" name="${label==='신청 명의'?'subject':'enterpriseId'}" value="${e(value)}">`;}
export function workflowProgress(record){const flows={CAMPAIGN:['DRAFT','SUBMITTED','APPROVED','OPEN','CLOSED'],LISTING:['DRAFT','SUBMITTED','APPROVED'],SUPPORT:['DRAFT','OPEN','REVIEWED','CONNECTED','CONFIRMED','COMPLETED'],APPLICATION:['SUBMITTED','SELECTED','STARTED','RESULT_SUBMITTED','COMPLETED'],PROPOSAL:['PROPOSED','INTERESTED','CONNECTED','PROVIDED','COMPLETED'],AD:['DRAFT','SUBMITTED','APPROVED','SCHEDULED']};const names={DRAFT:'작성',SUBMITTED:'접수',APPROVED:'승인',OPEN:record.kind==='SUPPORT'?'접수':'모집',CLOSED:'모집 종료',REVIEWED:'기업 검토',CONNECTED:'연결',CONFIRMED:'수령 확인',COMPLETED:'완료',SELECTED:'선정',STARTED:'참여',RESULT_SUBMITTED:'결과 제출',PROPOSED:'제안',INTERESTED:'진행 희망',PROVIDED:'제공',SCHEDULED:'집행'};const flow=flows[record.kind]||[],index=flow.indexOf(record.state);return flow.length?`<ol class="ib-progress" aria-label="업무 진행 단계">${flow.map((state,i)=>`<li class="${i<index?'done':i===index?'current':''}" ${i===index?'aria-current="step"':''}><span class="product-step-number" aria-hidden="true">${i+1}</span><span>${e(names[state])}</span></li>`).join('')}</ol>`:'';}
export function adminOwnerLink(record,catalog){let type,id,name;if(record.subject_type==='HOSPITAL'){type='hospital';id=record.subject_id;name=record.subject_name||catalog.hospitals?.find(x=>x.id===id)?.name||'신청 병원';}else if(record.subject_type==='PERSON'){type='vet';id=record.subject_id;name=record.subject_name||catalog.persons?.find(x=>x.id===id)?.display_name||'신청 수의사';}else if(record.enterprise_id){type='enterprise';id=record.enterprise_id;name=catalog.enterprises?.find(x=>x.id===id)?.name||'신청 기업';}return id?`<button class="ib-owner-link" type="button" data-ib-owner="${e(id)}" data-ib-owner-type="${type}">${e(name)} · ${{hospital:'병원 정보 보기',vet:'수의사 정보 보기',enterprise:'기업 정보 보기'}[type]}</button>`:'';}
