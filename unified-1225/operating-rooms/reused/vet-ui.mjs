import {roleLead,serviceTile,sectionHeading} from './product-presentation.mjs?v=20261124-expansion1';
import {visibleV1Route} from './internal-business-ui.mjs';
import {roomSwitchOptions} from './room-switch.mjs';
// Vet main presentation only. Existing server-approved contexts and commands remain authoritative.
import {reminderTimes,localParts} from './assistant-calendar.mjs';
import {hospitalToday} from './hospital-ui.mjs?v=20261124-expansion1';
import {selectDomesticNews} from './vet-hub-domestic-news.mjs';
import {curatedData} from './vet-hub-curated-data.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const extraMenus=[['business:APPLICATION','내 신청 현황','check'],['vetAssistant','수의사 비서 · 준비 안내','user'],['vetKnowledge','수의학 정보 · 논문·증례','grid'],['vetEducation','교육·세미나 · 준비 안내','calendar'],['vetNetwork','추천·네트워크','users'],['vetSupport','개인 지원 요청','support'],['vetMatching','기업 매칭','business'],['vetBenefits','기존 혜택 안내','campaign'],['vetInsurance','보험차트 · 준비 안내','shield'],['vetCareer','업무·커리어 · 준비 안내','user'],['vetDemand','공동수요 · 준비 안내','users'],['vetNotifications','알림·활동 안내','bell']];
export function vetNavigation(primary,legacy=[]){
 const seen=new Set();return [...primary,...legacy,...extraMenus].filter(x=>visibleV1Route('vet',x[0])&&!seen.has(x[0])&&seen.add(x[0]));
}
export function renderVetShell({context,contexts,profile,page,content,menu},icon){
 const name=profile?.display_name?.trim()||'',greeting=name?`${name}${/님$/.test(name)?'':'님'}, 반갑습니다.`:'반갑습니다. 나의 일상을 함께 챙겨요.';
 const nav=([p,n,i])=>`<button type="button" data-page="${esc(p)}" ${page===p?'aria-current="page"':''}>${icon(i)}<span>${esc(n)}</span></button>`;
 // Do not infer new rooms from a role label or hospital affiliation. Use only supplied contexts.
 return `<div class="shell dp-shell vet-shell vet-home-shell" data-role="vet"><a class="dp-skip" href="#dp-main">본문으로 이동</a><aside class="dp-sidebar" id="dp-sidebar" aria-label="수의사방 메뉴"><a class="dp-brand" href="../"><span class="logo-mark">D</span><span>닥터펫<small>함께 성장하는 연결</small></span></a><button class="dp-drawer-close" data-drawer-close aria-label="메뉴 닫기">${icon('close')}</button><div class="dp-sidebar-context"><small>현재 공간</small><strong>수의사방</strong><span>나의 개인 활동과 네트워크</span></div><nav class="dp-nav" aria-label="주 메뉴">${menu.map(nav).join('')}</nav><a class="dp-sidebar-home" href="../">공개 HOME ${icon('arrow')}</a></aside><button class="dp-backdrop" data-drawer-close aria-label="메뉴 닫기" hidden></button><div class="dp-workspace"><header class="dp-top"><div class="vp-identity"><span class="vp-person-icon">${icon('user')}</span><div><b>${esc(name||'나의 수의사방')}</b><p>${esc(greeting)}</p><span class="sr-only">수의사 개인공간</span></div></div><div class="dp-top-actions"><button class="vp-header-button" data-page="business:GROUP_NOTICE">${icon('campaign')}<span>공지</span></button><button class="vp-header-button" data-page="business:notifications">${icon('bell')}<span>알림</span></button><label class="vp-context-label"><span class="vp-context-caption" aria-hidden="true">${icon('grid')} 내 방 ${icon('arrow')}</span><select id="contextSwitch" class="context-switch" aria-label="내 방 전환">${roomSwitchOptions(contexts,context)}</select></label></div></header><main class="main dp-main" id="dp-main" tabindex="-1">${content}</main></div><nav class="dp-mobile-nav" aria-label="모바일 주요 메뉴">${[['home','수의사방','home'],['business:assistant','내 개인비서','calendar'],['business:notifications','알림','bell'],['space','내 방','users']].map(nav).join('')}<button data-drawer-toggle aria-controls="dp-sidebar" aria-expanded="false">${icon('menu')}<span>전체</span></button></nav></div>`;
}
const pictograms={
 gift:'M3 8h18v4H3z M5 12v9h14v-9 M12 8v13 M12 8C3 8 5 1 9 4l3 4zm0 0c9 0 7-7 3-4l-3 4z',
 flask:'M9 3h6 M10 3v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3 M8 14h8',
 cap:'m2 8 10-5 10 5-10 5L2 8zm4 3v6q6 5 12 0v-6 M22 8v8',
 map:'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0z M14 10a2 2 0 1 0-4 0 2 2 0 0 0 4 0',
 book:'M12 6Q7 3 3 5v15q5-2 9 0 4-2 9 0V5q-4-2-9 1v14',
 file:'M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6 M9 16h6',
 flag:'M5 22V3 M5 4q4-3 8 0t7 0v10q-4 3-8 0t-7 0'
};
const symbol=(name,icon)=>pictograms[name]?`<svg class="dp-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${pictograms[name]}"/></svg>`:icon(name);
const services=[
 ['vetHub','수의통합관','뉴스·학술·일자리·공동 행사','grid'],
 ['influencers','인플루언서 홍보','함께할 홍보 파트너와 활동','users'],
 ['business:CAMPAIGN','혜택·캠페인','참여 조건과 나에게 맞는 혜택','campaign'],
 ['business:assistant','내 개인비서','일정·할 일·기념일 관리','calendar'],
 ['business:publicIndustry','기업·반려산업 정보관','기업과 산업의 공공정보','business']
];
function card([page,title,description,sym],icon){return `<button type="button" class="hr-service" data-page="${esc(page)}"><span class="hr-service-icon">${icon(sym)}</span><strong>${esc(title)}</strong><span class="hr-service-desc">${esc(description)}</span><span class="hr-enter">들어가기 ${icon('arrow')}</span></button>`;}
const safeHomeUrl=value=>{try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return '';}};
export function vetHomeInformation(icon){
 // Existing checked metadata only. Home does not broaden the authenticated news reader.
 const news=selectDomesticNews().slice(0,3),education=curatedData.education?.[0];
 const articles=news.map(row=>{const url=safeHomeUrl(row.url);return `<article class="hr-article"><span class="hr-type">뉴스</span><div><h3>${url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">${esc(row.title)}</a>`:esc(row.title)}</h3><small>${esc(row.source)} · ${esc(row.date?.slice(0,10)||'게시일 확인 필요')}</small></div><span class="hr-external" aria-hidden="true">↗</span></article>`;}).join('');
 return `<section class="hr-panel hr-hub" aria-labelledby="hr-hub-heading"><header class="hr-section-head"><div><span class="hr-kicker">수의통합관</span><h2 id="hr-hub-heading">소식과 배움을 한곳에서</h2></div><button type="button" class="hr-link" data-page="vetHub">통합관 전체 보기 →</button></header><nav class="hr-tabs" aria-label="수의통합관 분류 바로가기">${[['news','뉴스'],['education','학술·교육'],['research','논문·연구'],['institutions','학회·기관']].map(([id,name])=>`<button type="button" data-page="vetHub" data-vch-entry="${id}">${name} <span aria-hidden="true">↗</span></button>`).join('')}</nav>${articles||'<p class="hr-note">홈에서 미리 볼 수 있는 확인 자료가 없습니다. 통합관에서 출처별 자료를 확인하세요.</p>'}<div class="hr-source-foot">기존 확인 자료 미리보기 · 실시간 조회 아님 · 출처 새 탭 연결</div><div class="hr-hub-tools"><a class="hr-hub-tool" data-doctorpet08-v31 href="/unified-1225/vet-information/search/" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" style="grid-column:1/-1;text-decoration:none">${icon('search')}<span><strong>수의정보·검색</strong><small>공개 사이트 바로가기 · 개인 저장 없음</small></span>${icon('arrow')}</a><button type="button" class="hr-hub-tool" data-page="jobs">${icon('users')}<span><strong>구인구직</strong><small>공고와 지원 화면으로</small></span>${icon('arrow')}</button><button type="button" class="hr-hub-tool" data-page="communityEvents">${icon('calendar')}<span><strong>공동 행사 캘린더</strong><small>기관 행사와 일정 확인</small></span>${icon('arrow')}</button></div>${education?`<div class="hr-education"><div><span class="hr-kicker">학술·교육에서 확인한 소식</span><h3>${esc(education.title)}</h3><p>${esc(education.extra||education.desc)}</p><small>${esc(education.source)} · 게시 ${esc(education.date)}</small></div><button type="button" class="hr-link" data-page="vetHub" data-vch-entry="education">교육 보기 →</button></div>`:''}</section>`;
}

// Read-only projection of the existing private assistant response. It reuses the
// established recurrence/timezone rules and never schedules or writes anything.
export function vetUpcomingItems(rows,now=new Date()){
 if(!Array.isArray(rows))return {connected:false,items:[],invalid:0};
 const items=[];let invalid=0;const end=now.getTime()+32*86400000;
 for(const [recordIndex,row] of rows.entries()){if(row?.state!=='ACTIVE'||!['EVENT','TASK','PERSON'].includes(row.kind))continue;
  try{const b=row.body;if(!b||typeof row.title!=='string')throw Error('INVALID');
   // Project event occurrences, not reminder delivery dates; never mutate the record.
   const times=reminderTimes({...row,body:{...b,remindMinutes:0}},now,32).map(time=>Date.parse(time)).filter(time=>time>=now.getTime()&&time<=end);
   if(times.length){const at=Math.min(...times),local=localParts(at,b.timezone);items.push({recordIndex,title:row.title,at,date:local.date,time:row.kind==='PERSON'?'기념일':local.time});}
  }catch{invalid++;}
 }
 return {connected:true,items:items.sort((a,b)=>a.at-b.at).slice(0,3),invalid};
}
export function vetAssistantSummary(rows,icon,now=new Date()){
 const connected=Array.isArray(rows),valid=connected?rows.filter(r=>r&&typeof r==='object'&&!Array.isArray(r)&&typeof r.title==='string'&&r.body&&typeof r.body==='object'&&!Array.isArray(r.body)):null;
 const projection=connected?hospitalToday(valid,now):{today:[],tasks:[],invalid:0};
 if(connected)projection.invalid+=rows.length-valid.length;
 const upcoming=vetUpcomingItems(valid,now);
 const todayKeys=new Set();
 for(const [index,row] of (valid||[]).entries()){try{if(hospitalToday([row],now).today.length)todayKeys.add(index+'|'+localParts(now,row.body.timezone||'Asia/Seoul').date);}catch{}}
 const future=upcoming.items.filter(r=>!todayKeys.has(r.recordIndex+'|'+r.date));
 const items=[...projection.today,...projection.tasks,...future.map(r=>({title:r.title,time:r.date+' '+r.time,label:'다가오는 일정'}))].slice(0,3);
 return `<section class="hr-panel hr-assistant" data-vet-personal-upcoming><header class="hr-section-head"><div><span class="hr-kicker">내 개인비서</span><h2>오늘 챙길 일</h2></div><span class="hr-private-tag">나만 보기</span></header>${connected?`<div class="hr-agenda-summary"><span>오늘 <strong>${projection.today.length}</strong></span><span>지난·날짜 없는 할 일 <strong>${projection.tasks.length}</strong></span></div>${items.length?`<div class="hr-agenda">${items.map(r=>`<button type="button" class="hr-agenda-item" data-page="business:assistant"><span class="hr-row-icon">${icon(r.label?.includes('할 일')?'check':'calendar')}</span><span><strong>${esc(r.title)}</strong><small>${esc(r.time)} · ${esc(r.label||'개인 일정')}</small></span>${icon('arrow')}</button>`).join('')}</div>`:'<div class="hr-personal-empty"><strong>확인된 일정·할 일이 없습니다.</strong><p>개인 일정과 해야 할 일을 하나씩 기록해 보세요.</p></div>'}`:'<p class="hr-personal-empty">개인 기록을 아직 확인하지 못했습니다. 내 개인비서에서 다시 확인해 주세요.</p>'}${projection.invalid||upcoming.invalid?'<p class="hr-note">날짜·시간대를 확인할 기록이 있습니다.</p>':''}<div class="hr-assistant-actions"><button type="button" class="hr-primary" data-bw-create="assistant">${icon('calendar')} 일정·할 일 추가</button><button type="button" class="hr-link" data-page="business:assistant">전체 기록 →</button></div><p class="hr-note">개인 기록만 표시 · 오늘과 미완료 할 일 우선, 최대 3개</p></section>`;
}
export function vetNetwork(){return '';}
export function vetActivity({applications=null,support=null,groups=null}={},icon){
 const rows=[['내 신청 현황',Array.isArray(applications)?applications.length:null,'business:APPLICATION'],['참여·결과 확인',Array.isArray(applications)?applications.filter(r=>r&&['STARTED','RESULT_SUBMITTED','COMPLETED'].includes(r.state)).length:null,'business:APPLICATION'],['내 소모임',Array.isArray(groups)?groups.length:null,'vetGroups']];
 return `<section class="hr-panel hr-activity" data-vet-personal-applications><header class="hr-section-head"><div><span class="hr-kicker">내 활동</span><h2>신청부터 참여까지</h2></div></header><div class="hr-activity-links">${rows.map(([label,count,page])=>`<button type="button" data-page="${page}"><span>${label}</span><span><strong>${count===null?'확인 필요':esc(count)+(page==='vetGroups'?'개':'건')}</strong>${icon('arrow')}</span></button>`).join('')}</div><details class="hr-count-help"><summary>집계 기준</summary><p>현재 조회된 개인 명의 신청과 참여 중인 소모임 기준입니다. 참여·결과는 참여 시작·결과 제출·완료 상태이며, 전체 모집 수가 아닙니다.</p></details>${rows.some(row=>row[1]===null)?'<p class="hr-note">일부 활동을 확인하지 못했습니다. 해당 목록에서 다시 확인해 주세요.</p>':''}</section>`;
}
export function vetDashboard({assistant='',activity=''}={},icon){
 const upcoming=assistant.includes('data-vet-personal-upcoming')?assistant:vetAssistantSummary(null,icon);
 const applications=activity.includes('data-vet-personal-applications')?activity:vetActivity({},icon);
 return `<div class="vp-dashboard hr-home"><header class="hr-heading"><div><h1>나의 수의사 홈</h1><p>소식은 한눈에, 필요한 일은 바로 시작하세요.</p></div><span class="hr-privacy">${icon('shield')} 나만의 활동 공간</span></header><section class="hr-services" aria-label="다섯 가지 주요 서비스">${services.filter(x=>visibleV1Route('vet',x[0])).map(s=>card(s,icon)).join('')}</section><div class="hr-body">${vetHomeInformation(icon)}<aside class="hr-personal">${upcoming}${applications}</aside></div><div class="hr-bottom"><span>${symbol('book',icon)} 저장한 글 <small>목록 연결 준비 중</small></span><span>공동 행사와 나의 개인 일정은 별도로 관리됩니다.</span></div></div>`;
}

// One short count-up per document. No storage, requests or business-data changes.
let networkCountStarted=false,stopNetworkCount=null;
export function bindVetDashboard(root){
 stopNetworkCount?.();stopNetworkCount=null;
 const nodes=[...root.querySelectorAll('.vet-home-shell .vp-network [data-vp-count]')];
 if(!nodes.length)return;
 const finishValues=()=>nodes.forEach(n=>n.textContent=n.dataset.vpCount);
 const motion=globalThis.matchMedia?.('(prefers-reduced-motion:reduce)');
 if(networkCountStarted||!motion||motion.matches||typeof globalThis.requestAnimationFrame!=='function'){networkCountStarted=true;finishValues();return;}
 networkCountStarted=true;let frame=0,start=null,stopped=false;
 const finish=()=>{if(stopped)return;stopped=true;globalThis.cancelAnimationFrame?.(frame);finishValues();motion.removeEventListener?.('change',changed);globalThis.document?.removeEventListener('visibilitychange',hidden);stopNetworkCount=null;};
 const changed=()=>{if(motion.matches)finish();};const hidden=()=>{if(globalThis.document?.hidden)finish();};
 const tick=now=>{if(stopped)return;if(nodes.some(n=>!n.isConnected)){finish();return;}if(start===null)start=now;const p=Math.min(1,(now-start)/1100),eased=1-(1-p)**3;nodes.forEach(n=>n.textContent=String(Math.round(Number(n.dataset.vpCount)*eased)));if(p<1)frame=globalThis.requestAnimationFrame(tick);else finish();};
 nodes.forEach(n=>n.textContent='0');motion.addEventListener?.('change',changed);globalThis.document?.addEventListener('visibilitychange',hidden);stopNetworkCount=finish;frame=globalThis.requestAnimationFrame(tick);
}
