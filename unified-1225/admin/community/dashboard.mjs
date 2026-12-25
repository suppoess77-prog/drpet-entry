import {ready,hasAdminAccess,communityAdminRequest,communityAdminAnalyticsRequest} from '../access-gate.mjs?v=20261125-session-recovery1';
import {element as el,button,field,options,dateLabel,createModal,UUID} from '../../community/ui.mjs?v=20261124-community3';
import {SERVICE_LABELS,SERVICE_STATES} from '../../community/services.mjs?v=20261124-expansion1';
import {summaryLabels,summaryCsv} from './dashboard-model.mjs?v=20261124-community3';

const modal=createModal(document.body,'admin-detail-dialog'),commands=new WeakMap();
const kinds={CLINICAL_COMMUNITY:'병원·수의사 소모임',ENTERPRISE_COMMUNITY:'기업 소모임',CLINICAL_ENTERPRISE_PAIR:'기업 1:1',CLINICAL:'수의사',ENTERPRISE:'기업',UNCLASSIFIED:'확인 필요',GROUP_BUY:'공동구매',ADVERTISING:'광고',SPONSOR:'스폰서',OWNER:'방장',MODERATOR:'운영진',MEMBER:'회원'};
const numeric=value=>Number.isFinite(Number(value))?Number(value).toLocaleString('ko-KR'):'—';
let section='SUMMARY',generation=0,rows=[],nextCursor=null,loading=false,busy=false,summary=null,activity=null;
const active=run=>run===generation&&hasAdminAccess();
const holder=()=>section==='SUMMARY'?document.getElementById('community-dashboard-content'):document.querySelector(`[data-admin-content="${section}"]`);
function status(host,text){const n=el('p',text,'dashboard-status');n.setAttribute('role','status');host.append(n);return n;}
function title(host,heading,description){host.append(el('h2',heading));if(description)host.append(el('p',description,'dashboard-description'));}
function table(headers,values){const wrap=el('div',undefined,'admin-table-wrap'),table=el('table',undefined,'admin-table'),head=el('thead'),header=el('tr'),body=el('tbody');for(const text of headers){const th=el('th',text);th.scope='col';header.append(th);}head.append(header);for(const row of values){const tr=el('tr');for(const item of row){const td=el('td');if(item instanceof Node)td.append(item);else td.textContent=String(item??'');tr.append(td);}body.append(tr);}table.append(head,body);wrap.append(table);return wrap;}
function download(blob,name){const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function commandId(form,operation,payload){const key=JSON.stringify({operation,payload}),old=commands.get(form);if(old?.key===key)return old.id;const id=crypto.randomUUID();commands.set(form,{id,key});return id;}
function clear(){generation++;rows=[];summary=null;activity=null;nextCursor=null;loading=false;busy=false;modal.close();for(const target of document.querySelectorAll('[data-admin-content],#community-dashboard-content'))target.replaceChildren();}
async function show(next='SUMMARY'){section=next;generation++;rows=[];nextCursor=null;loading=false;modal.close();await load();}
async function load(more=false){
  if(!hasAdminAccess()||loading)return;const run=generation,host=holder();if(!host)return;loading=true;if(!more)host.replaceChildren();const feedback=status(host,'운영 정보를 확인하고 있습니다.');
  try{
    if(section==='ACTIVITY'){await renderActivity(host,run);feedback.remove();return;}
    if(section==='SERVICES'){await renderServices(host,run,more);feedback.remove();return;}
    const data=await communityAdminRequest('admin_community_overview',{section,...(more&&nextCursor?{cursor:nextCursor}:{})});if(!active(run))return;if(data.section!==section||!Array.isArray(data.items))throw Error('운영 정보 응답을 확인하지 못했습니다.');nextCursor=data.nextCursor;rows=more?[...rows,...data.items]:data.items;host.replaceChildren();
    if(section==='SUMMARY'){summary=data.summary;renderSummary(host);}else renderRows(host,run);
    if(UUID.test(nextCursor||''))host.append(button('다음 목록 더 보기',()=>void load(true),'admin-more'));
  }catch(error){if(active(run)){feedback.textContent=error.message||'운영 정보를 확인하지 못했습니다.';feedback.dataset.error='true';}}
  finally{if(active(run))loading=false;}
}
function renderSummary(host){
  title(host,'운영 현황','현재 승인된 회원과 소모임, 접수된 신청, 직접 확인한 수납 기록을 집계합니다.');const grid=el('div',undefined,'metrics-grid');for(const [key,label]of Object.entries(summaryLabels)){const card=el('article',undefined,'metric-card');card.append(el('p',label),el('strong',numeric(summary?.[key])));grid.append(card);}host.append(grid,el('p','공동구매 신청 수량은 구매 의사 집계입니다. 실제 수납액은 운영자가 입금 확인 후 기록한 금액만 포함합니다.','dashboard-note'));
  host.append(button('집계 CSV 다운로드',()=>download(new Blob([summaryCsv(summary)],{type:'text/csv;charset=utf-8'}),'doctorpet-community-summary.csv')));
}
function renderRows(host,run){
  const info={MEMBERS:['활성 회원','회원 유형과 참여한 모임 수를 확인합니다.'],GROUPS:['모임·회원 명단','대화 내용은 열지 않고, 모임 구성과 참여 회원을 확인합니다.'],NETWORK:['병원·수의사와 기업 연결','기업이 초대에 참여해 생성된 1:1 연결 목록입니다.'],REVENUE:['확인된 실제 수납','실제 입금 확인 후 기록한 내역입니다. 공동구매 주문이나 광고 클릭에서 매출을 추정하지 않습니다.']};title(host,...info[section]);
  if(section==='REVENUE')host.append(button('실제 수납 기록',()=>void revenueForm(),'primary'));
  if(!rows.length){host.append(el('p','표시할 기록이 없습니다.','empty'));return;}
  if(section==='MEMBERS')host.append(table(['이름','회원 유형','회원 상태','참여 모임'],rows.map(r=>[r.displayName,kinds[r.actorKind]||'회원',r.membershipState==='ACTIVE'?'활성':r.membershipState,numeric(r.groupCount)])));
  if(section==='GROUPS')host.append(table(['모임','유형','방장','참여 인원','생성','회원'],rows.map(r=>[r.name,kinds[r.roomKind]||'소모임',r.ownerName,numeric(r.memberCount),dateLabel(r.createdAt),button('명단 보기',()=>void roster(r))])));
  if(section==='NETWORK')host.append(table(['초대한 원장·수의사','기업','기업 담당자','연결일'],rows.map(r=>[r.ownerName,r.enterpriseName,r.contactName,dateLabel(r.createdAt)])));
  if(section==='REVENUE')host.append(table(['입금일','기업','구분','금액 (원)','확인 근거','상태'],rows.map(r=>[r.receivedOn,r.enterpriseName,kinds[r.kind]||r.kind,numeric(r.amountKrw),r.reference,r.voidedAt?'기록 취소':button('기록 취소',()=>voidRevenue(r))])));
}
async function roster(room){
  const run=modal.show('모임 회원 명단',room.name);let cursor=null;const list=el('div'),feedback=status(modal.body,'명단을 확인하고 있습니다.');modal.body.append(list);const more=button('회원 더 보기',()=>void fetch());more.hidden=true;modal.body.append(more);
  async function fetch(){if(!hasAdminAccess()||!modal.current(run))return;more.disabled=true;try{const data=await communityAdminRequest('admin_group_roster',{roomId:room.roomId,...(cursor?{cursor}:{})});if(!hasAdminAccess()||!modal.current(run))return;if(data.roomId!==room.roomId||!Array.isArray(data.members))throw Error('회원 명단을 확인하지 못했습니다.');list.append(table(['이름','회원 유형','역할','상태'],data.members.map(m=>[m.displayName,kinds[m.actorKind]||'회원',kinds[m.role]||m.role,m.blocked?'참여 제한':m.status==='ACTIVE'?'참여 중':'나감'])));cursor=data.nextCursor;more.hidden=!UUID.test(cursor||'');feedback.textContent='대화·첨부 내용은 이 명단에 포함되지 않습니다.';}catch(error){if(modal.current(run)&&hasAdminAccess())feedback.textContent=error.message||'명단을 확인하지 못했습니다.';}finally{if(modal.current(run))more.disabled=false;}}
  await fetch();
}
function dailyRange(){const today=new Date(Date.now()+9*3600000).toISOString().slice(0,10),from=new Date(Date.now()-6*86400000+9*3600000).toISOString().slice(0,10);return {from,to:today};}
async function renderActivity(host,run){
  host.replaceChildren();title(host,'활동 통계','측정이 시작된 이후의 실제 이용 기록을 집계합니다. 개인 메시지 내용은 통계에 포함되지 않습니다.');const form=el('form',undefined,'form-grid'),range=dailyRange(),from=field(form,'시작일 · 한국 시간','input',{type:'date',value:range.from,required:true}),to=field(form,'종료일 · 한국 시간','input',{type:'date',value:range.to,required:true}),submit=button('기간 조회',null,'primary');submit.type='submit';form.append(submit);host.append(form);const body=el('div');host.append(body);let requestRun=0;
  const fetch=async()=>{const task=++requestRun;if(!active(run))return;submit.disabled=true;body.replaceChildren();const feedback=status(body,'활동 통계를 집계하고 있습니다.');try{const result=await communityAdminAnalyticsRequest({from:from.value,to:to.value});if(!active(run)||task!==requestRun)return;if(!result?.totals||!Array.isArray(result.days))throw Error('통계를 확인하지 못했습니다.');activity=result;body.replaceChildren();const metrics={activeMembers:'기간 내 활동 회원',activeRooms:'활동 모임',messagesSent:'새 대화',noticesCreated:'새 공지',eventsCreated:'새 일정',pollsCreated:'새 투표',uploads:'첨부 업로드',impressions:'광고 노출',clicks:'광고 클릭'},grid=el('div',undefined,'metrics-grid');for(const [key,label]of Object.entries(metrics)){const card=el('article',undefined,'metric-card');card.append(el('p',label),el('strong',numeric(result.totals[key])));grid.append(card);}body.append(grid,el('p','측정 시작: '+dateLabel(result.startedAt)+' · 실제 집계 범위: '+(result.observedFrom||result.from)+' ~ '+result.to,'dashboard-note'));
      if(result.retention)body.append(el('p',`첫 활동 다음 날 재방문: ${result.retention.rate===null?'집계 대상 없음':(Number(result.retention.rate)*100).toFixed(1)+'%'} · 대상 ${numeric(result.retention.eligibleMembers)}명 / 재방문 ${numeric(result.retention.returnedMembers)}명. 가입일 기준 유지율과 구분됩니다.`,'dashboard-note'));
      body.append(table(['날짜','활동 회원','활동 모임','대화','일정','투표','업로드','노출','클릭'],result.days.map(day=>[day.date,numeric(day.activeMembers),numeric(day.activeRooms),numeric(day.messagesSent),numeric(day.eventsCreated),numeric(day.pollsCreated),numeric(day.uploads),numeric(day.impressions),numeric(day.clicks)])));
      body.append(button('집계 CSV 다운로드',async event=>{event.currentTarget.disabled=true;try{const blob=await communityAdminAnalyticsRequest({from:result.from,to:result.to,format:'csv'});if(active(run))download(blob,'doctorpet-activity-'+result.from+'-'+result.to+'.csv');}catch(error){if(active(run))status(body,error.message||'내보내지 못했습니다.');}finally{if(event.currentTarget.isConnected)event.currentTarget.disabled=false;}}));
    }catch(error){if(active(run)&&task===requestRun)feedback.textContent=error.message||'통계를 확인하지 못했습니다.';}finally{if(active(run)&&task===requestRun)submit.disabled=false;}};
  form.addEventListener('submit',event=>{event.preventDefault();void fetch();});await fetch();
}
async function renderServices(host,run,more){
  if(!more){title(host,'서비스 신청·피드백','홈페이지·인플루언서 신청, 이용 문의와 의견에 답변하고 처리 상태를 관리합니다.');host.append(el('div',undefined,'dashboard-services'));}const list=host.querySelector('.dashboard-services');const data=await communityAdminRequest('admin_service_list',more&&nextCursor?{cursor:nextCursor}:{});if(!active(run))return;if(!Array.isArray(data.tickets))throw Error('서비스 신청을 확인하지 못했습니다.');nextCursor=data.nextCursor;for(const ticket of data.tickets){const card=el('article',undefined,'card');card.append(el('span',(SERVICE_LABELS[ticket.kind]||'신청')+' · '+(SERVICE_STATES[ticket.status]||ticket.status),'tag'),el('h3',ticket.title),el('p',[ticket.roomName,ticket.enterpriseName,dateLabel(ticket.updatedAt||ticket.createdAt)].filter(Boolean).join(' · ')),button('내용·답변 관리',()=>void serviceDetail(ticket.id),'primary'));list.append(card);}if(!list.children.length)list.append(el('p','접수된 서비스 신청이 없습니다.','empty'));host.querySelector('.services-more')?.remove();if(UUID.test(nextCursor||''))host.append(button('이전 신청 더 보기',()=>void load(true),'services-more'));
}
async function serviceDetail(ticketId){
  const run=modal.show('서비스 신청 확인'),feedback=status(modal.body,'내용을 확인하고 있습니다.');
  try{const data=await communityAdminRequest('admin_service_detail',{ticketId});if(!hasAdminAccess()||!modal.current(run))return;if(data.ticket?.id!==ticketId||!Array.isArray(data.replies))throw Error('문의 내용을 확인하지 못했습니다.');feedback.remove();const ticket=data.ticket;modal.body.append(el('h3',ticket.title),el('span',(SERVICE_LABELS[ticket.kind]||'신청')+' · '+(SERVICE_STATES[ticket.status]||ticket.status),'tag'),el('p',ticket.body,'admin-text'));for(const reply of data.replies){const card=el('article',undefined,'reply-card');card.append(el('strong',reply.authorKind==='ADMIN'?'운영팀':reply.authorName||'회원'),el('p',reply.body,'admin-text'),el('p',dateLabel(reply.createdAt),'dashboard-note'));modal.body.append(card);}
    const form=el('form',undefined,'form-grid'),body=field(form,'답변 내용','textarea',{required:true,maxLength:5000,rows:5}),state=field(form,'처리 상태','select');body.parentElement.className='wide';options(state,Object.entries(SERVICE_STATES));state.value=ticket.status;const save=button('답변·상태 저장',null,'primary');save.type='submit';const message=status(form,'');form.append(save);modal.body.append(form);
    form.addEventListener('submit',async event=>{event.preventDefault();await mutate(form,run,'admin_service_reply',{ticketId,body:body.value.trim(),status:state.value},message,()=>serviceDetail(ticketId));});
    const progress=el('form',undefined,'form-grid'),nextState=field(progress,'답변 없이 상태 변경','select'),reason=field(progress,'변경 사유','input',{maxLength:1000,required:true});options(nextState,Object.entries(SERVICE_STATES));nextState.value=ticket.status;const progressFeedback=status(progress,''),progressSave=button('처리 상태 저장',null,'small-button');progressSave.type='submit';progress.append(progressSave);modal.body.append(progress);progress.addEventListener('submit',async event=>{event.preventDefault();await mutate(progress,run,'admin_service_update',{ticketId,status:nextState.value,reason:reason.value.trim()},progressFeedback,()=>serviceDetail(ticketId));});
  }catch(error){if(hasAdminAccess()&&modal.current(run))feedback.textContent=error.message||'문의 내용을 확인하지 못했습니다.';}
}
async function mutate(form,run,operation,payload,feedback,after){
  if(busy||!hasAdminAccess()||!modal.current(run))return;busy=true;const controls=[...form.querySelectorAll('button')];controls.forEach(b=>b.disabled=true);feedback.textContent='저장하고 있습니다.';
  try{await communityAdminRequest(operation,{requestId:commandId(form,operation,payload),...payload});if(!hasAdminAccess()||!modal.current(run))return;commands.delete(form);feedback.textContent='저장했습니다.';await after?.();}
  catch(error){if(hasAdminAccess()&&modal.current(run)){feedback.textContent=error.message||'저장하지 못했습니다. 같은 버튼으로 다시 확인해 주세요.';feedback.dataset.error='true';}}
  finally{busy=false;controls.forEach(b=>{if(b.isConnected)b.disabled=false;});}
}
async function revenueForm(){
  const run=modal.show('실제 수납 기록','입금·결제 완료를 직접 확인한 금액만 기록합니다.'),feedback=status(modal.body,'기업 목록을 확인하고 있습니다.');
  try{const data=await communityAdminRequest('admin_commercial_overview',{});if(!hasAdminAccess()||!modal.current(run))return;feedback.remove();const form=el('form',undefined,'form-grid'),enterprise=field(form,'기업','select',{required:true});options(enterprise,[['','기업 선택'],...(data.enterprises||[]).map(r=>[r.enterpriseId,r.name])]);const kind=field(form,'서비스','select');options(kind,[['GROUP_BUY','공동구매'],['ADVERTISING','광고'],['SPONSOR','스폰서']]);const amount=field(form,'확인된 수납액 (원)','input',{type:'number',min:1,max:1e12,step:1,required:true}),received=field(form,'입금 확인일 · 한국 시간','input',{type:'date',max:dailyRange().to,required:true}),reference=field(form,'확인 근거·참조','input',{maxLength:120,required:true,placeholder:'예: 입금 확인 일지 번호'}),note=field(form,'메모 (선택)','textarea',{maxLength:1000,rows:3});note.parentElement.className='wide';const confirm=field(form,'실제 수납을 확인했습니다.','input',{type:'checkbox',required:true});confirm.parentElement.className='wide receipt-confirm';const message=status(form,''),save=button('수납 기록 저장',null,'primary');save.type='submit';form.append(save);modal.body.append(form);form.addEventListener('submit',async event=>{event.preventDefault();if(!confirm.checked)return;await mutate(form,run,'admin_revenue_record',{enterpriseId:enterprise.value,kind:kind.value,amountKrw:Number(amount.value),receivedOn:received.value,reference:reference.value.trim(),...(note.value.trim()?{note:note.value.trim()}:{})},message,async()=>{modal.close();await show('REVENUE');});});
  }catch(error){if(hasAdminAccess()&&modal.current(run))feedback.textContent=error.message||'기업 목록을 확인하지 못했습니다.';}
}
function voidRevenue(row){const run=modal.show('수납 기록 취소',(row.enterpriseName||'기업')+' · '+numeric(row.amountKrw)+'원. 원래 기록과 취소 사유는 남습니다.'),form=el('form',undefined,'form-grid'),reason=field(form,'취소 사유','textarea',{maxLength:1000,required:true,rows:3}),feedback=status(form,''),submit=button('기록 취소',null,'danger');reason.parentElement.className='wide';submit.type='submit';form.append(submit);modal.body.append(form);form.addEventListener('submit',async event=>{event.preventDefault();await mutate(form,run,'admin_revenue_void',{recordId:row.id,reason:reason.value.trim()},feedback,async()=>{modal.close();await show('REVENUE');});});}
for(const tab of document.querySelectorAll('[data-admin-section]'))tab.addEventListener('click',()=>void show(tab.dataset.adminSection));
window.addEventListener('doctorpet-admin-access',event=>{if(event.detail?.allowed)void show(section);else clear();});
window.addEventListener('pagehide',clear);
void ready.then(allowed=>{if(allowed)void show('SUMMARY');});
