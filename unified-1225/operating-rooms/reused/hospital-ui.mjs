import {roleLead,serviceTile,sectionHeading} from './product-presentation.mjs?v=20261124-expansion1';
// Hospital-only presentation adapters. No permissions, commands, storage or API endpoints.
import {localParts,repeatedDate} from './assistant-calendar.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function hospitalIdentity(me,room){
 const a=me?.affiliations?.find(a=>a.hospital_id===room?.hospital_id&&a.status==='ACTIVE'&&a.verification_status==='VERIFIED');
 const role={OWNER_VET:'원장',DIRECTOR:'원장',OWNER:'운영자',VETERINARIAN:'수의사',VET:'수의사',STAFF:'직원',MEMBER:'구성원'}[a?.position_code]||'소속 구성원';
 return {hospitalName:a?.name||room?.name||'병원 정보 확인 필요',displayName:me?.profile?.display_name||'',role,verified:!!a};
}
export function hospitalHeader(identity,icon){
 const name=identity?.displayName?.trim()||'',role=identity?.role;
 const owner=identity?.verified&&role==='원장';
 const personalName=name.replace(/\s*원장(?:님)?$/,'').trim();
 const greeting=personalName?`${owner?personalName.replace(/님$/,'')+' 원장님':personalName+(/님$/.test(personalName)?'':'님')}, 반갑습니다.`:'반갑습니다. 오늘도 좋은 하루 보내세요.';
 return `<div class="hp-top-identity"><span class="hp-hospital-symbol">${icon('business')}</span><div><b>${esc(identity?.hospitalName||'동물병원방')}</b><span class="hp-greeting">${esc(greeting)}</span><small class="sr-only">${esc(role||'소속 확인 필요')}${identity?.verified?' · 소속 확인됨':''}</small></div></div>`;
}
export function hospitalNetwork(){return '';}

// One short count-up per document. No storage, requests or business-data changes.
let networkCountStarted=false,stopNetworkCount=null;
export function bindHospitalDashboard(root){
 stopNetworkCount?.();stopNetworkCount=null;
 const nodes=[...root.querySelectorAll('.hospital-shell .hp-network [data-hp-count]')];
 if(!nodes.length)return;
 const finishValues=()=>nodes.forEach(n=>n.textContent=n.dataset.hpCount);
 const motion=globalThis.matchMedia?.('(prefers-reduced-motion:reduce)');
 if(networkCountStarted||!motion||motion.matches||typeof globalThis.requestAnimationFrame!=='function'){networkCountStarted=true;finishValues();return;}
 networkCountStarted=true;let frame=0,start=null,stopped=false;
 const finish=()=>{if(stopped)return;stopped=true;globalThis.cancelAnimationFrame?.(frame);finishValues();motion.removeEventListener?.('change',changed);globalThis.document?.removeEventListener('visibilitychange',hidden);stopNetworkCount=null;};
 const changed=()=>{if(motion.matches)finish();};const hidden=()=>{if(globalThis.document?.hidden)finish();};
 const tick=now=>{if(stopped)return;if(nodes.some(n=>!n.isConnected)){finish();return;}if(start===null)start=now;const p=Math.min(1,(now-start)/1100),eased=1-(1-p)**3;nodes.forEach(n=>n.textContent=String(Math.round(Number(n.dataset.hpCount)*eased)));if(p<1)frame=globalThis.requestAnimationFrame(tick);else finish();};
 nodes.forEach(n=>n.textContent='0');motion.addEventListener?.('change',changed);globalThis.document?.addEventListener('visibilitychange',hidden);stopNetworkCount=finish;frame=globalThis.requestAnimationFrame(tick);
}
// Hospital-local descriptive pictograms; no new actions or service contracts.
const detailPaths={
 gift:'M3 8h18v4H3z M5 12v9h14v-9 M12 8v13 M12 8C3 8 5 1 9 4l3 4zm0 0c9 0 7-7 3-4l-3 4z',
 box:'m3 7 9-4 9 4-9 4-9-4zm0 0v10l9 4 9-4V7 M12 11v10',
 flask:'M9 3h6 M10 3v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3 M8 14h8',
 medical:'M5 3v6a5 5 0 0 0 10 0V3 M3 3h4 M13 3h4 M10 14v3a4 4 0 0 0 8 0v-3 M18 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4',
 handshake:'m2 9 4-4 5 1 3-1 8 5-5 9-4 1-7-7 M6 5l-4 8 4 2 M11 6l-3 5 3 1 3-3 6 5 M9 15l4 4',
 gear:'m10 3 4 0 1 3 3 1 3 3-2 3 0 3-3 2-3-1-3 1-3-3 1-3-1-3 3-2z M15 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0',
 scale:'M12 3v18 M7 21h10 M4 7h16 M6 7l-4 8h8L6 7zm12 0-4 8h8l-4-8',
 link:'m9 15 6-6 M9 6l2-2a5 5 0 0 1 7 7l-2 2 M15 18l-2 2a5 5 0 0 1-7-7l2-2',
 cap:'m2 8 10-5 10 5-10 5L2 8zm4 3v6q6 5 12 0v-6 M22 8v8',
 map:'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0z M14 10a2 2 0 1 0-4 0 2 2 0 0 0 4 0',
 book:'M12 6Q7 3 3 5v15q5-2 9 0 4-2 9 0V5q-4-2-9 1v14',
 chart:'M4 20V10 M10 20V4 M16 20v-7 M22 20H2',
 clock:'M21 12a9 9 0 1 0-18 0 9 9 0 0 0 18 0 M12 6v6l4 3',
 file:'M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6 M9 16h6',
 flag:'M5 22V3 M5 4q4-3 8 0t7 0v10q-4 3-8 0t-7 0'
};
function detailIcon(name,icon){return detailPaths[name]?`<svg class="dp-icon hp-detail-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${detailPaths[name]}"/></svg>`:icon(name);}
const services=[
 ['business:benefits','무료 혜택 받기','모집 조건에 맞는 혜택을 확인하세요.','gift','benefit',[['box','샘플'],['flask','제품 체험'],['medical','의료기기 체험'],['handshake','무료 협력 혜택']]],
 ['business:SUPPORT','필요한 지원 요청','병원에 필요한 지원을 요청하세요.','file','support',[['gear','장비·제품'],['scale','법률·노무·세무'],['handshake','협찬'],['chart','병원 운영 지원']]],
 ['space','동료 초대·그룹방','동료와 함께하는 전문 네트워크','users','group',[['link','추천 링크'],['cap','학회'],['users','동문'],['map','지역·전문 소모임']]],
 ['business:CAMPAIGN','캠페인 참여','모집부터 활동 결과까지 한곳에서','campaign','campaign',[['calendar','모집 중'],['file','신청 가능'],['chart','진행 현황'],['check','결과 확인']]],
 ['business:directory','입점기업·서비스','공개 승인된 기업의 제품과 서비스','business','directory',[['flask','의약품'],['medical','의료기기'],['box','사료·용품'],['book','보험·교육 등']]],
 ['business:APPLICATION','내 신청 현황','내 신청과 참여 상태를 확인하세요.','file','applications',[['file','접수'],['search','검토'],['check','선정'],['flag','완료']]]
];
function serviceCard([page,title,description,i,tone,items],icon){return serviceTile({page,title,description,symbol:detailIcon(i,icon),tags:items.map(x=>x[1])});}

export function hospitalDashboard({name,identity,assistant='',activity='',overview},icon){
 const metrics=[];if(Array.isArray(overview?.campaigns))metrics.push(['모집 캠페인',overview.campaigns.filter(x=>x.status==='OPEN').length,'campaign','open']);if(Array.isArray(overview?.applications)){metrics.push(['캠페인 신청',overview.applications.length,'campaign','mine']);metrics.push(['참여 내역',overview.applications.filter(x=>x.participation_status).length,'campaign','mine']);}if(Array.isArray(overview?.support))metrics.push(['지원 요청',overview.support.length,'hospitalRequests']);if(Array.isArray(overview?.matching))metrics.push(['연결 완료',overview.matching.filter(x=>x.result_status==='CONNECTED').length,'matching']);
 return `<div class="hp-dashboard hp-visual-dashboard">${roleLead({label:"동물병원방",frame:true,title:"병원 운영에 필요한 혜택과 업무를 한곳에서",description:"캠페인 참여, 지원 요청, 입점기업 서비스와 신청 현황을 확인하세요.",actions:`<button class="primary" data-page="business:CAMPAIGN">혜택·캠페인 보기</button><button class="secondary" data-page="business:SUPPORT">지원 요청하기</button>`})}<div class="product-home-grid"><section class="product-section product-main-services">${sectionHeading("병원 운영에 필요한 서비스")}<div class="product-services">${services.map(s=>serviceCard(s,icon)).join('')}</div></section><aside class="product-personal-column">${assistant}</aside></div><section class="panel hp-activity"><div class="section-head"><h2>내 병원 업무 현황</h2><details class="hp-count-help"><summary aria-label="업무 집계 기준 도움말">집계 안내</summary><p class="hp-data-note">기존 병원 업무 조회 기준입니다. 캠페인은 최근 최대 30건, 신청·지원·매칭은 현재 로그인한 담당자의 병원 내역이며 신규 사업 전체 합계가 아닙니다.</p></details><button class="text-button" data-page="hospitalRequests">지원 진행 ${icon('arrow')}</button></div>${metrics.length?`<div class="hp-metrics">${metrics.map(([title,count,page,filter])=>`<button data-page="${page}"${filter?` data-hp-campaign-entry="${filter}"`:""}><span>${title}</span><strong>${count}<small>건</small></strong></button>`).join('')}</div>`:'<p class="hp-empty">병원 업무 현황을 아직 확인하지 못했습니다.</p>'}</section>${activity}</div>`;
}
// Display today's occurrences using the existing calendar's recurrence/date rules.
// This does not schedule jobs, push notifications or write completion state.
function occursToday(anchor,rule,today){
 if(!anchor||anchor>today)return false;if(!rule||rule==='NONE')return anchor===today;
 const [y,m]=anchor.split('-').map(Number),[ty,tm]=today.split('-').map(Number);
 const index=rule==='YEARLY'?ty-y:rule==='MONTHLY'?(ty-y)*12+tm-m:Math.floor((Date.parse(today+'T00:00:00Z')-Date.parse(anchor+'T00:00:00Z'))/86400000/(rule==='WEEKLY'?7:1));
 return index>=0&&repeatedDate(anchor,rule,index)===today;
}
export function hospitalToday(rows,now=new Date()){
 const today=[],tasks=[];let invalid=0;
 for(const r of rows){if(r.state!=='ACTIVE')continue;const b=r.body||{};
  try{const date=localParts(now,b.timezone||'Asia/Seoul').date;
   if(r.kind==='PERSON'){for(const a of b.anniversaries||[])if(occursToday(a.date,a.repeatRule,date))today.push({title:r.title,label:a.label||'기념일',time:'기념일',kind:r.kind});}
   else if(occursToday(b.date,b.repeatRule,date))today.push({title:r.title,label:r.kind==='TASK'?'오늘 할 일':b.repeatRule&&b.repeatRule!=='NONE'?'반복 일정':'오늘 일정',time:b.time||'오늘',kind:r.kind});
   else if(r.kind==='TASK'&&(!b.date||r.overdue))tasks.push({title:r.title,label:r.overdue?'지난 미완료 할 일':'날짜 없는 할 일',time:r.overdue?'미완료':'할 일',kind:r.kind});
  }catch{invalid++;}
 }
 today.sort((a,b)=>a.time.localeCompare(b.time));return {today,tasks,invalid};
}
export function hospitalAssistantSummary(rows,icon,now=new Date()){
 const {today,tasks,invalid}=hospitalToday(rows,now),items=[...today,...tasks].slice(0,3);
 return `<section class="panel dp-assistant hp-assistant" aria-labelledby="hp-assistant-title"><div class="dp-assistant-top"><div class="hp-assistant-heading"><span class="hp-assistant-icon">${icon('calendar')}</span><div><h2 id="hp-assistant-title">내 개인비서 </h2><p>개인 일정·할 일 <span class="hp-private-note">· 나만 보기</span></p></div></div><button class="text-button" data-page="business:assistant">전체 보기 ${icon('arrow')}</button></div><p class="hp-personal-purpose">개인 약속·생일·기념일·월급날부터 할 일과 반복 일정까지, 나의 일상을 챙기세요.</p>${items.length?`<div class="hp-today-list">${items.map(r=>`<button class="dp-schedule-item" data-page="business:assistant"><time>${esc(r.time)}</time><span><b>${esc(r.title)}</b><small>${esc(r.label)}</small></span>${icon('arrow')}</button>`).join('')}</div>`:'<div class="hp-assistant-empty"><strong>오늘 예정된 일정·할 일이 없습니다.</strong><p>개인 약속이나 할 일을 추가해 보세요. 등록한 기록은 날짜에 맞춰 오늘 일정·할 일에 표시됩니다.</p></div>'}${invalid?'<p class="hp-data-note">날짜·시간대를 확인할 기록이 있습니다. 전체 보기에서 확인해 주세요.</p>':''}<div class="hp-assistant-bottom">${today.length||tasks.length?`<p>오늘 ${today.length}개 · 미완료 할 일 ${tasks.length}개${items.length<today.length+tasks.length?' · 요약 3개 표시':''}</p>`:''}<button class="primary" data-bw-create="assistant">${icon('calendar')} 일정·할 일 추가</button></div></section>`;
}
