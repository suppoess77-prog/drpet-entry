import {loadPublicClinicAddresses} from '../public-clinic-address.mjs';
import {memberRosterWorkbook} from '../../operating-rooms/booking-export-files.mjs?v=20261206-roster2';
import {loadHospitalRoster,downloadHospitalRoster} from './hospital-roster-export.mjs?v=20261206-roster1';
import {renderCaseDetail} from '../../network-workspace/cases.mjs?v=20261124-expansion1';
import {validateCareQuality,downloadCareQualityCsv} from './care-quality-export.mjs?v=20261206-allcareqa1';
import {renderWorkspaceMetrics} from './workspace-metrics.mjs?v=20261206-admin-folders1';
import {element as el,button,field,options,dateLabel,createModal} from '../../community/ui.mjs?v=20261124-community3';
import {UUID,CAPABILITIES,INQUIRY_KINDS,INQUIRY_STATES,MEMBER_KINDS,activeCapability,numberLabel,retryKey,aggregateCsv,roomAddress,readInquiry,readReferralMetrics} from '../../community/network-model.mjs?v=20261124-expansion1';
import {renderReferralMetrics} from '../../community/network-metrics.mjs?v=20261124-expansion1';
export const ROSTER_KINDS=Object.freeze([['ALL','전체 회원'],['HOSPITAL','동물병원방 회원'],['VET','수의사방 회원'],['ENTERPRISE','기업방 회원'],['STAFF','직원·담당자']]);
export function rosterKind(value){return ROSTER_KINDS.some(([kind])=>kind===value)?value:'ALL';}
import {verifiedClinicSlug,sharedPublishedClinicHref} from '../../clinic-public-navigation.mjs?v=20261202-clinic-aliases';
import {clinicCareShareHref} from '../../clinic-care-share-links.mjs?v=20261206-member-folder1';
export function memberClinicLinks(member) {
 const ids=Array.isArray(member?.clinicManagementIds)?member.clinicManagementIds:[];
 return [...new Set(ids)].flatMap(id=>{
  const name=typeof id==='string'?verifiedClinicSlug(id):null;
  return name?[{name,home:sharedPublishedClinicHref(id),care:clinicCareShareHref(id)}]:[];
 });
}
export function memberRoomStatus(member){
 if(!Array.isArray(member?.operatingRooms))return null;
 const names={HOSPITAL_PRIVATE:'원장방',VET_PRIVATE:'수의사방',ENTERPRISE_PRIVATE:'기업방'};
 const rows=Object.entries(names).map(([kind,label])=>{
  const item=member.operatingRooms.find(r=>r?.kind===kind);
  return {kind,label,count:Number.isSafeInteger(item?.activeCount)&&item.activeCount>0?item.activeCount:0};
 });
 return rows.filter(r=>r.kind!=='ENTERPRISE_PRIVATE'||r.count>0||member.kind==='ENTERPRISE');
}
export function adminMemberRoomLinks(targets) {
 const types={HOSPITAL_PRIVATE:'HOSPITAL_OWNER',VET_PRIVATE:'VET'};
 const unique=new Map();
 for(const target of Array.isArray(targets)?targets:[]){
  if(!target||!Object.hasOwn(types,target.kind)||!UUID.test(target.roomId||''))continue;
  const href='/unified-1225/login/?'+new URLSearchParams({role:types[target.kind],roomId:target.roomId});
  unique.set(target.roomId,{kind:target.kind,href});
 }
 return [...unique.values()];
}
const campaignTypes={EVERGREEN:'상시',TIMED:'한시',SAMPLE:'무료 체험·샘플',DISCOUNT:'특별 할인',GROUP_BUY:'공동구매',INFLUENCER:'인플루언서',SPONSOR:'스폰서'};
const campaignStates={DRAFT:'작성 중',PENDING:'심사 대기',APPROVED:'승인',REJECTED:'반려',ENDED:'종료'};
export function mountNetworkAdmin({host,request,allowed,mediaRequest,careQualityRequest,memberExportRequest,openRoom=href=>location.assign(href),onNavigate=null}){
 let alive=true,generation=0,section='MEMBERS',rows=[],nextCursor=null,summary=null,loading=false,query='',kind='ALL',filter='',enterpriseFilter='',companies=[];
 const commands=new WeakMap(),modal=createModal(host,'network-admin-modal');
 let caseController=null;const caseUrls=new Set(),caseDisposers=new Set();function disposeCase(){caseController?.abort();caseController=null;for(const url of caseUrls)URL.revokeObjectURL(url);caseUrls.clear();for(const fn of caseDisposers){try{fn();}catch{}}caseDisposers.clear();}const baseShow=modal.show;modal.show=(...args)=>{disposeCase();return baseShow(...args);};modal.dialog.addEventListener('close',disposeCase);modal.dialog.addEventListener('cancel',disposeCase);
 const shell=el('section',undefined,'network-admin'),nav=el('nav',undefined,'network-admin-tabs'),notice=el('p','','network-admin-status'),content=el('div');notice.setAttribute('role','status');nav.setAttribute('aria-label','회원 소통·기업 운영 업무');shell.append(nav,notice,content);host.prepend(shell);
 const current=run=>alive&&allowed()&&generation===run,modalCurrent=run=>alive&&allowed()&&modal.current(run);
 const info=(target,text)=>{const p=el('p',text,'network-admin-status');p.setAttribute('role','status');target.append(p);return p;};
 const link=(text,href,cls='')=>{const a=el('a',text,cls);a.href=href;return a;};
 function feedback(target,error){target.textContent=error?.message||'처리하지 못했습니다. 같은 내용으로 다시 확인해 주세요.';target.dataset.error='true';}
 function tabs(){nav.replaceChildren(link('회원가입·소속 승인','/unified-1225/admin/#members','network-approval-link'));for(const [key,label]of [['METRICS','회원·네트워크 현황'],['MEMBERS','전체 회원·상담'],['INQUIRIES','문의·업무 관리'],['CAPABILITIES','기업별 이용 권한'],['CAMPAIGNS','캠페인 심사·운영']]){const b=button(label,()=>onNavigate?onNavigate(key):void open(key));b.setAttribute('aria-pressed',String(key===section));nav.append(b);}}
 function dateInput(value){return value?new Date(value).toLocaleDateString('en-CA',{timeZone:'Asia/Seoul'}):new Date(Date.now()+30*86400000).toLocaleDateString('en-CA',{timeZone:'Asia/Seoul'});}
 function heading(title,text){content.append(el('h2',title),el('p',text,'network-admin-note'));}
 async function open(next='MEMBERS',initialKind=null){if(!alive||!allowed())return;section=next;if(next==='MEMBERS'&&initialKind!==null)kind=rosterKind(initialKind);generation++;modal.close();rows=[];nextCursor=null;filter='';loading=false;tabs();await load();}
 async function load(more=false){if(!alive||!allowed()||loading)return false;loading=true;const run=++generation;notice.textContent='';notice.dataset.error='false';if(!more){rows=[];nextCursor=null;content.replaceChildren();}
  try{let response;const page=more&&UUID.test(nextCursor||'')?{cursor:nextCursor}:{};
   if(section==='METRICS'){response=await request('admin_workspace_metrics',{});if(!current(run))return;renderWorkspaceMetrics(content,response);notice.textContent='현재 집계를 불러왔습니다.';return true;}
   if(section==='MEMBERS')response=await request('admin_member_list',{...page,...(query?{search:query}:{}),kind});
   if(section==='INQUIRIES')response=await request('admin_case_list',{...page,...(filter?{status:filter}:{})});
   if(section==='CAPABILITIES')response=await request('admin_capability_list',enterpriseFilter?{enterpriseId:enterpriseFilter}:{});
   if(section==='CAMPAIGNS')response=await request('admin_campaign_list',{...page,...(filter?{status:filter}:{})});
   if(!current(run))return;const key={MEMBERS:'members',INQUIRIES:'inquiries',CAPABILITIES:'grants',CAMPAIGNS:'campaigns'}[section];if(!Array.isArray(response?.[key]))throw Error('목록 응답을 확인하지 못했습니다.');const merged=new Map((more?rows:[]).map(r=>[r.personId||r.id,r]));for(const row of response[key])merged.set(row.personId||row.id,row);rows=[...merged.values()];nextCursor=UUID.test(response.nextCursor||'')?response.nextCursor:null;if(section==='MEMBERS')summary=response.summary||summary;if(section==='CAPABILITIES'){if(!Array.isArray(response.enterprises))throw Error('기업 목록을 확인하지 못했습니다.');companies=response.enterprises;}render();notice.textContent='최신 정보를 불러왔습니다.';return true;
  }catch(error){if(current(run)){feedback(notice,error);if(!more)content.append(button('다시 불러오기',()=>void load()));}return false;}
  finally{if(current(run))loading=false;}
 }
 function render(){content.replaceChildren();if(section==='MEMBERS')renderMembers();if(section==='INQUIRIES')renderInquiries();if(section==='CAPABILITIES')renderCapabilities();if(section==='CAMPAIGNS')renderCampaigns();if(nextCursor)content.append(button('다음 목록 더 보기',()=>void load(true)));}
 function listBox(){const list=el('div',undefined,'network-admin-list');if(!rows.length)list.append(el('p','조건에 맞는 기록이 없습니다.','network-admin-empty'));content.append(list);return list;}
 function searchToolbar(){const form=el('form',undefined,'network-admin-toolbar'),search=field(form,'회원·동물병원·기업 이름 검색','input',{type:'search',maxLength:100,value:query,placeholder:'이름 또는 기관명'}),type=field(form,'회원 유형','select');search.parentElement.className='search-wide';options(type,[['ALL','전체'],['HOSPITAL','동물병원'],['VET','수의사'],['ENTERPRISE','기업'],['STAFF',MEMBER_KINDS.STAFF]]);type.value=kind;const submit=button('검색',null,'primary');submit.type='submit';form.append(submit);form.addEventListener('submit',event=>{event.preventDefault();query=search.value.trim();kind=type.value;void load();});content.append(form);}
 function renderMembers(){heading('전체 회원과 운영 상담','동물병원·수의사·기업·직원 담당자를 찾고, 현재 활성 회원과 닥터펫의 전용 1:1 상담을 엽니다.');
  const roomNav=el('nav',undefined,'network-admin-tabs');roomNav.setAttribute('aria-label','방별 회원 명단');for(const [key,label] of ROSTER_KINDS){const a=link(label,'/unified-1225/admin/network/?section=MEMBERS'+(key==='ALL'?'':'&kind='+key));if(kind===key)a.setAttribute('aria-current','page');roomNav.append(a);}content.append(roomNav);
  const metrics=el('div',undefined,'metrics-grid');for(const [key,label]of [['members','전체 회원'],['hospitals','동물병원'],['vets','수의사'],['enterprises','기업'],['staff',MEMBER_KINDS.STAFF]]){const box=el('article',undefined,'metric-card');box.append(el('p',label),el('strong',numberLabel(summary?.[key])));metrics.append(box);}content.append(metrics);searchToolbar();content.append(button('회원 집계 CSV',()=>{const url=URL.createObjectURL(new Blob([aggregateCsv(summary)],{type:'text/csv;charset=utf-8'})),a=link('',url);a.download='doctorpet-member-counts.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}),button('전체 추천 유입 현황',()=>void referralMetrics()));content.append(el('p','집계 파일에는 회원 이름·연락처·대화 내용을 포함하지 않습니다.','network-admin-note'));
  if(memberExportRequest&&['ALL','HOSPITAL','VET'].includes(kind)){
   const exportButton=button('회원 명단 엑셀 다운로드',async()=>{
    if(!allowed()||exportButton.disabled)return;
    const run=generation,valid=()=>current(run)&&exportButton.isConnected,selected=kind;
    exportButton.disabled=true;notice.textContent='관리자 권한과 명단을 확인하고 있습니다.';notice.dataset.error='false';
    try{
     const data=await memberExportRequest(selected);
     if(!valid())return;
     if(!UUID.test(data?.auditId||'')||!Array.isArray(data.members)||data.members.length>10000||
       data.members.some(row=>!['HOSPITAL','VET'].includes(row?.kind)||(selected!=='ALL'&&row.kind!==selected)))throw Error('다운로드 이력 또는 회원 목록을 확인하지 못했습니다.');
     const types={HOSPITAL:'동물병원 원장',VET:'수의사'},states={ACTIVE:'활성',APPROVED:'승인',PENDING:'대기',SUSPENDED:'정지',INACTIVE:'비활성'};
     const rows=data.members.map(row=>[types[row.kind],String(row.name??''),String(row.hospital??''),states[row.state]??'미확인']);
     const url=URL.createObjectURL(memberRosterWorkbook(['회원 유형','가입 회원명','소속','회원 상태'],rows));
     const a=link('',url);a.download='닥터펫-운영용-회원명단.xlsx';content.ownerDocument.body.append(a);a.click();a.remove();
     setTimeout(()=>URL.revokeObjectURL(url),1000);
     notice.textContent=rows.length.toLocaleString('ko-KR')+'개 회원 행을 내려받았습니다.';
    }catch(error){if(valid())feedback(notice,error);}
    finally{if(valid())exportButton.disabled=false;}
   },'secondary');
   content.append(exportButton,el('p','현재 회원 유형을 기준으로 다운로드합니다. 발급 이력을 남기며 개인 연락처·보호자·마케팅 명단은 포함하지 않습니다.','network-admin-note'));
  }
  if(kind==='ALL'||kind==='HOSPITAL'){
   const download=button('가입 동물병원 명단 CSV',async()=>{
    if(!allowed()||download.disabled)return;
    const run=generation,valid=()=>current(run)&&download.isConnected;
    download.disabled=true;notice.textContent='가입 동물병원 명단을 확인하고 있습니다.';notice.dataset.error='false';
    try{
     const members=await loadHospitalRoster(request,valid);
     if(!members||!valid())return;
     let directory=[];
     try{
      const r=await fetch('/unified-1225/hospitals-public/directory.json',{credentials:'omit',signal:AbortSignal.timeout(6000)});
      if(r.ok){const data=await r.json();if(Array.isArray(data))directory=data;}
     }catch{}
     if(!valid())return;
     downloadHospitalRoster(members,directory,content.ownerDocument);
     notice.textContent=members.length.toLocaleString('ko-KR')+'개 가입 회원 행을 내려받았습니다.'+(directory.length?'':' 공개 대표번호는 이번 파일에 포함하지 못했습니다.');
    }catch(error){if(valid())feedback(notice,error);}
    finally{if(valid())download.disabled=false;}
   },'secondary');
   content.append(download,el('p','검색어와 무관하게 가입 동물병원 명단을 받습니다. 대표번호는 공개 자료와 병원명·지역이 정확히 일치할 때만 표시합니다.','network-admin-note'));
  }
  const list=listBox();for(const row of rows){if(!UUID.test(row?.personId||''))continue;const card=el('article',undefined,'network-admin-card');const folderUrl='/unified-1225/admin/network/?section=MEMBERS&kind='+rosterKind(row.kind||row.actorKind)+'#member='+row.personId;const name=el('h3');name.append(link(row.organizationName||row.displayName||'회원',folderUrl));card.append(el('span',MEMBER_KINDS[row.kind||row.actorKind]||'승인 회원','tag'),name,el('p',[row.displayName,row.region].filter(Boolean).join(' · '),'network-card-meta'));if(row.referrerName)card.append(el('p','추천인: '+row.referrerName,'network-card-meta'));const actions=el('div',undefined,'actions');actions.append(button('회원 정보·상담 메모',()=>void memberDetail(row.personId)),button('1:1 운영 상담',()=>void memberChat(row.personId,actions),'primary'));card.append(actions);list.append(card);}
 }
 async function referralMetrics(personId=null){if(!allowed()||personId!==null&&!UUID.test(personId))return;const run=modal.show(personId?'회원 추천 유입 현황':'전체 추천 유입 현황','같은 기간의 익명 링크 방문과 실제 추천 가입 회원을 확인합니다.'),status=info(modal.body,'추천 집계를 확인하고 있습니다.');
  try{const data=readReferralMetrics(await request('admin_referral_metrics',personId?{personId}:{}),personId);if(!modalCurrent(run))return;status.remove();renderReferralMetrics(modal.body,data);}catch(error){if(modalCurrent(run))feedback(status,error);}
 }
 function statusFilter(items){const form=el('form',undefined,'network-admin-toolbar'),select=field(form,'처리 상태','select');options(select,[['','전체'],...items]);select.value=filter;const submit=button('확인',null);submit.type='submit';form.append(submit);form.addEventListener('submit',event=>{event.preventDefault();filter=select.value;void load();});content.append(form);}
 function renderInquiries(){heading('문의·A/S·업무 접수','문의에 먼저 답변하고 기업 연결 여부를 결정합니다. 직접 수신 권한이 있는 기업의 문의는 해당 권한 범위에 따라 처리됩니다.');statusFilter([['OPEN','접수'],['IN_PROGRESS','처리 중'],['RESOLVED','해결'],['CLOSED','종료']]);const list=listBox();for(const row of rows){if(!UUID.test(row?.id||''))continue;const card=el('article',undefined,'network-admin-card');card.append(el('span',(INQUIRY_KINDS[row.kind]||'문의')+' · '+(INQUIRY_STATES[row.status]||row.status||'확인 중'),'tag'),el('h3',row.enterpriseName||'기업 문의'),el('p',row.productName||'', 'network-card-meta'),el('p',row.message||''),el('p',[row.requesterName,dateLabel(row.createdAt)].filter(Boolean).join(' · '),'network-card-meta'),button('답변·연결 관리',()=>void inquiryDetail(row.id),'primary'));list.append(card);}}
 function renderCapabilities(){heading('기업별 이용 권한','기업마다 열어 줄 기능과 종료일을 직접 정합니다. 무료·유료 표시는 계약 안내이며, 기능은 개별 권한을 부여해야 열립니다.');const form=el('form',undefined,'network-admin-toolbar'),company=field(form,'기업 선택','select');options(company,[['','전체 기업'],...companies.filter(r=>UUID.test(r.enterpriseId||'')).map(r=>[r.enterpriseId,r.name])]);company.value=enterpriseFilter;const submit=button('권한 확인',null);submit.type='submit';form.append(submit,button('기업에 권한 부여',()=>grantForm(),'primary'));form.addEventListener('submit',event=>{event.preventDefault();enterpriseFilter=company.value;void load();});content.append(form);const list=listBox();for(const row of rows){if(!UUID.test(row?.id||''))continue;const active=activeCapability(row),card=el('article',undefined,'network-admin-card');card.append(el('span',active?'이용 가능':row.revokedAt?'회수됨':'기간 만료','tag'+(active?'':' inactive')),el('h3',row.enterpriseName||'기업'),el('p',CAPABILITIES[row.capability]||'개별 권한'),el('p','종료: '+dateLabel(row.expiresAt),'network-card-meta'));if(row.planLabel)card.append(el('p',row.planLabel,'network-card-meta'));if(typeof row.feeKrw==='number')card.append(el('p','협의 금액: '+row.feeKrw.toLocaleString('ko-KR')+'원 · 수납 기록 아님','network-card-meta'));if(row.reason)card.append(el('p',row.reason,'network-card-meta'));if(active)card.append(button('권한 회수',()=>revokeForm(row),'danger'));list.append(card);}}
 function renderCampaigns(){heading('캠페인 심사·운영','기업이 신청한 캠페인과 제품·혜택을 확인하고 승인·반려·종료합니다.');statusFilter([['PENDING','심사 대기'],['APPROVED','승인'],['REJECTED','반려'],['ENDED','종료']]);const list=listBox();for(const row of rows){if(!UUID.test(row?.id||''))continue;const card=el('article',undefined,'network-admin-card');card.append(el('span',(campaignTypes[row.type]||'캠페인')+' · '+(campaignStates[row.status]||row.status),'tag'),el('h3',row.title||'캠페인'),el('p',row.enterpriseName||'','network-card-meta'),el('p',row.description||''),el('p','혜택: '+(row.benefits||'')),el('p',[row.startsAt?'시작 '+dateLabel(row.startsAt):'',row.endsAt?'종료 '+dateLabel(row.endsAt):'상시'].filter(Boolean).join(' · '),'network-card-meta'));if(row.reason)card.append(el('p','검토 안내: '+row.reason,'network-card-meta'));if(['PENDING','APPROVED'].includes(row.status))card.append(button('심사·종료 관리',()=>campaignForm(row),'primary'));list.append(card);}}
 async function mutate(form,run,operation,payload,status,onSuccess){if(!modalCurrent(run)||form.dataset.busy==='true')return;generation++;loading=false;const command=retryKey(commands.get(form),operation,payload);commands.set(form,command);form.dataset.busy='true';const controls=[...form.querySelectorAll('button,input,textarea,select')];controls.forEach(n=>n.disabled=true);status.textContent='저장하고 있습니다.';status.dataset.error='false';
  try{const response=await request(operation,{requestId:command.id,...payload});if(!modalCurrent(run))return;await onSuccess(response);commands.delete(form);}catch(error){if(modalCurrent(run))feedback(status,error);}finally{if(modalCurrent(run)){form.dataset.busy='false';controls.forEach(n=>n.disabled=false);}}
 }
 async function memberChat(personId,target){if(!allowed()||!UUID.test(personId||'')||target.dataset.busy==='true')return;const run=generation;target.dataset.busy='true';const command=retryKey(commands.get(target),'admin_member_chat',{personId});commands.set(target,command);const status=info(target,'운영 상담을 연결하고 있습니다.');
  try{const result=await request('admin_member_chat',{requestId:command.id,personId});if(!current(run))return;const roomId=result.roomId||result.room?.roomId;if(!UUID.test(roomId||''))throw Error('상담방 연결 결과를 확인하지 못했습니다. 같은 버튼으로 다시 확인해 주세요.');commands.delete(target);openRoom(roomAddress(roomId));}catch(error){if(current(run))feedback(status,error);}finally{if(current(run))target.dataset.busy='false';}
 }
 function renderCareQuality(container,stats,clinic){
  validateCareQuality(stats,clinic);
  const date=new Intl.DateTimeFormat('ko-KR',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Seoul'});
  const elapsed=value=>value===null?'답변 기록 없음':value<60000?'1분 미만':Math.round(value/60000).toLocaleString('ko-KR')+'분';
  const grid=el('div',undefined,'metrics-grid');
  for(const [label,value] of [['신규 등록 건수',stats.registrations],['문의가 들어온 대화',stats.activeConversations],['답변 완료',stats.answered],['미답변',stats.unanswered],['평균 첫 답변 시간',elapsed(stats.firstReplyAvgMs)],['방문자 수','수집 전']]){
   const card=el('article',undefined,'metric-card');
   card.append(el('p',label),el('strong',value.toLocaleString('ko-KR')));grid.append(card);
  }
  container.replaceChildren(el('h3',stats.clinicName+' 건강관리실 응답 현황'),el('p',date.format(stats.start)+' ~ '+date.format(stats.checkedAt)+' (한국 시간)','network-admin-note'),
   button('비식별 통계 CSV 내려받기',()=>{if(allowed()&&container.isConnected)downloadCareQualityCsv(stats,container.ownerDocument);}),grid,
   el('p','최근 7일에 보호자가 메시지를 남긴 대화 기준입니다. 미답변은 마지막 보호자 메시지 뒤 병원 답변이 없는 대화입니다. 답변 시간은 실제 경과 시간입니다.','network-admin-note'));
 }
 async function memberDetail(personId){if(!UUID.test(personId||'')||!allowed())return;const run=modal.show('회원 운영 폴더','회원 정보, 운영 상담, 참여 모임과 내부 메모를 한곳에서 봅니다.'),status=info(modal.body,'회원 정보를 확인하고 있습니다.');
  try{const data=await request('admin_member_detail',{personId});if(!modalCurrent(run))return;if(data.member?.personId!==personId||!Array.isArray(data.notes)||!Array.isArray(data.groups)||!Array.isArray(data.referrals))throw Error('회원 상세 응답을 확인하지 못했습니다.');status.remove();const member=data.member;modal.body.append(el('h3',member.organizationName||member.displayName||'회원'),el('p',[MEMBER_KINDS[member.kind||member.actorKind],member.displayName,member.region].filter(Boolean).join(' · '),'network-meta'));if(member.referrerName)modal.body.append(el('p','추천인: '+member.referrerName,'network-meta'));const actions=el('div',undefined,'actions');actions.append(button('1:1 운영 상담',()=>void memberChat(personId,actions),'primary'),button('회원 추천 유입 현황',()=>void referralMetrics(personId)));modal.body.append(actions);
   const roomStatus=memberRoomStatus(member);
   const roomLinks=adminMemberRoomLinks(data.roomTargets);
   if(roomStatus){
     modal.body.append(el('h3','전용방 운영 현황'));
     for(const room of roomStatus){
       const folder=el('details',undefined,'network-metric-definitions');
       folder.append(el('summary',room.label+' · '+(room.count?'이용 연결 '+room.count+'개':'활성 연결 없음')),
         el('p',room.count?'이 회원에게 연결된 실제 전용방입니다. 이 화면은 운영 상태만 보여줍니다.':'이 회원에게 활성 전용방이 연결돼 있지 않습니다.','network-admin-note'));
       const permitted=roomLinks.filter(a=>a.kind===room.kind);
       for(const [index,entry] of permitted.entries()){
         const open=link(room.label+' 바로가기'+(permitted.length>1?' '+(index+1):''),entry.href,'primary');
         folder.append(open);
       }
       if(!permitted.length&&room.count&&['HOSPITAL_PRIVATE','VET_PRIVATE'].includes(room.kind))folder.append(el('p','이 방에 입장할 수 있는 소속 계정에만 바로가기가 표시됩니다.','network-admin-note'));
       modal.body.append(folder);
     }
   }
   const analyticsClinics=Array.isArray(member.clinicManagementIds)?[...new Set(member.clinicManagementIds.filter(id=>typeof id==='string'&&/^[0-9]{18}$/.test(id)))]:[];
   if(analyticsClinics.length){
    const locationCard=el('section');locationCard.append(el('h3','소속 병원 주소 (공개 정보)'));
    const addressStatus=info(locationCard,'공개 병원 주소를 확인하고 있습니다.');
    modal.body.append(locationCard);
    void loadPublicClinicAddresses(analyticsClinics).then(addresses=>{
     if(!modalCurrent(run)||!locationCard.isConnected)return;
     if(!addresses.length){addressStatus.textContent='공식 관리번호와 일치하는 공개 주소가 없습니다.';return;}
     addressStatus.remove();
     for(const {name,address} of addresses)locationCard.append(el('p',name+' · '+address,'network-meta'));
    },()=>{if(modalCurrent(run)&&locationCard.isConnected)addressStatus.textContent='공개 병원 주소를 불러오지 못했습니다.';});
   }
   if(careQualityRequest&&analyticsClinics.length){
    const qualityController=new AbortController();
    caseDisposers.add(()=>qualityController.abort());
    for(const clinic of analyticsClinics){
     const quality=el('section',undefined,'network-metrics-section');
     const label=verifiedClinicSlug(clinic)||member.organizationName||'동물병원';
     quality.append(el('h3',label+' 건강관리실 응답 현황'),el('p','최근 7일 집계를 불러오고 있습니다.','network-admin-note'));modal.body.append(quality);
     void careQualityRequest(clinic,{signal:qualityController.signal}).then(stats=>{
       if(modalCurrent(run)&&!qualityController.signal.aborted)renderCareQuality(quality,stats,clinic);
     }).catch(error=>{if(modalCurrent(run)&&!qualityController.signal.aborted)quality.replaceChildren(el('h3',label+' 건강관리실 응답 현황'),el('p',error?.code==='CARE_UNCONNECTED'?'건강관리실 연결 확인 전':'운영 집계를 불러오지 못했습니다. 폴더를 다시 열어 확인해 주세요.','network-admin-note'));});
    }
   }
   const clinics=memberClinicLinks(member);
   if(clinics.length){
     modal.body.append(el('h3','병원 홈페이지·건강관리실'));
     for(const clinic of clinics){
       const links=el('div',undefined,'actions');
       links.append(link(clinic.name+' 홈페이지',clinic.home),link(clinic.name+' 건강관리실 입구',clinic.care));modal.body.append(links);
     }
     modal.body.append(el('p','공개 입구입니다. 보호자 문의 기록은 이 폴더에 표시되지 않습니다.','network-admin-note'));
   }
   modal.body.append(el('h3','추천·참여 모임'));
   const detail=el('div',undefined,'network-list-details');if(!data.referrals.length&&!data.groups.length)detail.append(el('p','연결된 추천·모임 기록이 없습니다.','network-meta'));for(const ref of data.referrals){detail.append(el('p',(ref.displayName||ref.memberName||ref.name||'추천 회원')+' · '+(ref.membershipState==='ACTIVE'?'활성':ref.membershipState||'가입 확인 중'),'network-meta'));}for(const group of data.groups){detail.append(el('p',(group.name||group.roomName||'소모임')+' · '+(group.memberCount??'—')+'명','network-meta'));}modal.body.append(detail,el('h3','내부 상담 메모'));if(!data.notes.length)modal.body.append(el('p','아직 작성된 메모가 없습니다.','network-meta'));
   for(const item of data.notes){const box=el('article',undefined,'private-note');box.append(el('p',item.body||''));if(Array.isArray(item.tags)&&item.tags.length)box.append(el('p',item.tags.join(' · '),'network-meta'));if(item.followupAt)box.append(el('p','상담 예정: '+dateLabel(item.followupAt),'network-meta'));box.append(el('p',[item.authorName,dateLabel(item.createdAt)].filter(Boolean).join(' · '),'network-meta'));modal.body.append(box);}
   const form=el('form',undefined,'form-grid'),body=field(form,'새 상담 메모','textarea',{required:true,maxLength:5000,rows:4}),tags=field(form,'분류 태그 (쉼표로 구분)','input',{maxLength:300,placeholder:'협력 검토, 자료 전달'}),followup=field(form,'다음 상담 예정 · 한국 시간','input',{type:'datetime-local'});body.parentElement.className='wide';form.append(el('p','상담 메모와 분류는 닥터펫 관리자만 확인합니다.','wide network-admin-note'));const feedback=info(form,''),save=button('메모 저장',null,'primary');save.type='submit';form.append(save);modal.body.append(form);form.addEventListener('submit',event=>{event.preventDefault();const payload={personId,body:body.value.trim(),tags:tags.value.split(',').map(t=>t.trim()).filter(Boolean).slice(0,10)};if(!payload.body){feedback.textContent='메모 내용을 입력해 주세요.';return;}if(followup.value){const d=new Date(followup.value+':00+09:00');if(!Number.isFinite(d.getTime())){feedback.textContent='상담 날짜를 확인해 주세요.';return;}payload.followupAt=d.toISOString();}void mutate(form,run,'admin_member_note',payload,feedback,async response=>{if(!UUID.test(response?.note?.id||''))throw Error('메모 저장 결과를 확인하지 못했습니다.');notice.textContent='내부 상담 메모를 저장했습니다.';await memberDetail(personId);});});
  }catch(error){if(modalCurrent(run))feedback(status,error);}
 }
 async function inquiryDetail(inquiryId){
  const run=modal.show('문의·자료·업무 처리','닥터펫 답변, 담당자, 진행 기록과 기업 전달 여부를 관리합니다.'),detail=el('section',undefined,'nw-case-detail');modal.body.append(detail);caseController=new AbortController();const signal=caseController.signal;
  const ctx={host:detail,request,client:{communityRequest:(operation,payload,options)=>{if(!mediaRequest)throw Error('자료 다운로드 경로를 확인하지 못했습니다.');return mediaRequest(operation,payload,options);}},signal,isCurrent:()=>modalCurrent(run)&&!signal.aborted,onDispose:fn=>caseDisposers.add(fn),objectUrl:blob=>{const url=URL.createObjectURL(blob);caseUrls.add(url);return url;}};
  try{await renderCaseDetail(ctx,inquiryId,{admin:true,onBack:()=>{modal.close();void load();}});if(!ctx.isCurrent())return;
   const route=el('form',undefined,'form-grid'),action=field(route,'문의 전달·종료','select');options(action,[['HOLD','닥터펫 확인 유지'],['RELEASE','해당 기업에 전달'],['CLOSE','문의 종료']]);const reason=field(route,'처리 사유·안내','textarea',{required:true,maxLength:1000,rows:3});reason.parentElement.className='wide';const message=info(route,''),save=button('처리 결과 저장',null,'primary');save.type='submit';route.append(save);modal.body.append(route);route.addEventListener('submit',event=>{event.preventDefault();const text=reason.value.trim();if(!text){message.textContent='처리 사유를 입력해 주세요.';return;}void mutate(route,run,'admin_inquiry_route',{inquiryId,action:action.value,reason:text},message,async response=>{if(response?.inquiry?.id!==inquiryId)throw Error('처리 결과를 확인하지 못했습니다.');notice.textContent='문의 처리 결과를 저장했습니다.';await inquiryDetail(inquiryId);});});
  }catch(error){if(ctx.isCurrent())feedback(info(detail,''),error);}
 }
 function grantForm(){const run=modal.show('기업에 이용 권한 부여','선택한 기능 하나에 적용할 기간과 협의 조건을 기록합니다. 무료 기업에도 개별 혜택을 부여할 수 있습니다.'),form=el('form',undefined,'form-grid'),enterprise=field(form,'기업','select',{required:true});options(enterprise,[['','기업 선택'],...companies.filter(r=>UUID.test(r.enterpriseId||'')).map(r=>[r.enterpriseId,r.name])]);enterprise.value=enterpriseFilter;const capability=field(form,'열어 줄 기능','select',{required:true});options(capability,Object.entries(CAPABILITIES));const expiry=field(form,'이용 종료일 · 한국 시간','input',{required:true,type:'date',value:dateInput()}),plan=field(form,'혜택·계약명 (선택)','input',{maxLength:80,placeholder:'무료 협력 혜택 또는 제휴 조건'}),fee=field(form,'협의 금액 (원, 선택)','input',{type:'number',min:0,max:1e12,step:1}),reason=field(form,'부여 사유·적용 조건','textarea',{required:true,maxLength:1000,rows:4});reason.parentElement.className='wide';form.append(el('p','이 금액은 조건 기록입니다. 자동 결제나 실제 수납 집계로 처리하지 않습니다. 신규 채팅은 동물병원 측의 연결 수락이 필요합니다.','wide network-admin-note'));const status=info(form,''),save=button('선택한 권한 부여',null,'primary');save.type='submit';form.append(save);modal.body.append(form);form.addEventListener('submit',event=>{event.preventDefault();const end=new Date(expiry.value+'T23:59:59+09:00');if(!Number.isFinite(end.getTime())||end.getTime()<=Date.now()){status.textContent='오늘 이후의 유효한 종료일을 입력해 주세요.';return;}const payload={enterpriseId:enterprise.value,capability:capability.value,expiresAt:end.toISOString(),reason:reason.value.trim()};if(plan.value.trim())payload.planLabel=plan.value.trim();if(fee.value!=='')payload.feeKrw=Number(fee.value);void mutate(form,run,'admin_capability_grant',payload,status,async response=>{if(!UUID.test(response?.grant?.id||''))throw Error('권한 부여 결과를 확인하지 못했습니다.');modal.close();const refreshed=await load();notice.textContent=refreshed?'선택한 기업 기능의 권한을 부여했습니다.':'권한은 저장됐지만 목록을 다시 불러오지 못했습니다. 새로고침해 주세요.';});});}
 function revokeForm(grant){const run=modal.show('기업 권한 회수',(grant.enterpriseName||'기업')+' · '+(CAPABILITIES[grant.capability]||'개별 권한')),form=el('form',undefined,'form-grid'),reason=field(form,'회수 사유','textarea',{required:true,maxLength:1000,rows:3});reason.parentElement.className='wide';const status=info(form,''),save=button('권한 회수',null,'danger');save.type='submit';form.append(save);modal.body.append(form);form.addEventListener('submit',event=>{event.preventDefault();void mutate(form,run,'admin_capability_revoke',{grantId:grant.id,reason:reason.value.trim()},status,async response=>{if(response?.grant?.id!==grant.id)throw Error('권한 회수 결과를 확인하지 못했습니다.');modal.close();const refreshed=await load();notice.textContent=refreshed?'해당 기능의 권한을 회수했습니다.':'권한은 회수됐지만 목록을 다시 불러오지 못했습니다. 새로고침해 주세요.';});});}
 function campaignForm(campaign){const run=modal.show('캠페인 검토',campaign.title||'기업 캠페인'),form=el('form',undefined,'form-grid'),capability={EVERGREEN:'CAMPAIGN_EVERGREEN',TIMED:'CAMPAIGN_TIMED',SAMPLE:'CAMPAIGN_TIMED',DISCOUNT:'CAMPAIGN_TIMED',GROUP_BUY:'GROUP_BUY',INFLUENCER:'INFLUENCER',SPONSOR:'SPONSOR'}[campaign.type];modal.body.append(el('p',campaign.description||'','network-body'),el('p','제공 혜택: '+(campaign.benefits||''),'network-body'),el('p','게시 승인에는 기업의 '+(CAPABILITIES[capability]||'해당 캠페인')+' 권한과 유효한 이용 기간이 필요합니다.','network-policy'),button('기업 이용 권한 확인',()=>{enterpriseFilter=UUID.test(campaign.enterpriseId||'')?campaign.enterpriseId:'';void open('CAPABILITIES');}));const decision=field(form,'처리','select');options(decision,campaign.status==='APPROVED'?[['END','게시 종료']]:[['APPROVE','승인·게시'],['REJECT','반려']]);const reason=field(form,'검토 사유·안내','textarea',{required:true,maxLength:1000,rows:4});reason.parentElement.className='wide';const status=info(form,''),save=button('검토 결과 저장',null,'primary');save.type='submit';form.append(save);modal.body.append(form);form.addEventListener('submit',event=>{event.preventDefault();void mutate(form,run,'admin_campaign_decide',{campaignId:campaign.id,expectedVersion:campaign.version,decision:decision.value,reason:reason.value.trim()},status,async response=>{if(response?.campaign?.id!==campaign.id)throw Error('캠페인 처리 결과를 확인하지 못했습니다.');modal.close();const refreshed=await load();notice.textContent=refreshed?'캠페인 검토 결과를 저장했습니다.':'검토 결과는 저장됐지만 목록을 다시 불러오지 못했습니다. 새로고침해 주세요.';});});}
 return {open,openMember:memberDetail,dispose(){disposeCase();alive=false;generation++;rows=[];summary=null;companies=[];modal.dispose();shell.remove();}};
}
