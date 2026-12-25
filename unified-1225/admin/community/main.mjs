import {ready,hasAdminAccess,communityAdminRequest} from '../access-gate.mjs?v=20261125-session-recovery1';

const by = id => document.getElementById(id);
const labels = {GROUP_BUY:'공동구매',ADVERTISING:'광고',SPONSOR:'스폰서',PENDING:'승인 대기',APPROVED:'승인',REJECTED:'반려'};
const validId = value => typeof value === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
const requests = new WeakMap();
let data = null, busy = false, generation = 0, loading = false;
function node(tag,text,className){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(className)el.className=className;return el;}
function date(value){const d=new Date(value);return Number.isFinite(d.getTime())?d.toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}):'확인 필요';}
function endDefault(){return new Date(Date.now()+30*86400000).toLocaleDateString('en-CA',{timeZone:'Asia/Seoul'});}
function message(text){by('status').textContent=text;}
function empty(host,text){host.replaceChildren(node('p',text,'empty'));}
function clear(){generation++;data=null;loading=false;by('request-list').replaceChildren();by('grant-list').replaceChildren();by('direct-grant').reset();message('');}
function lock(value){busy=value;document.querySelectorAll('#admin-protected-content button').forEach(b=>b.disabled=value);}
function commandKey(form,operation,payload){const signature=JSON.stringify({operation,payload});const saved=requests.get(form);if(saved?.signature===signature)return saved.id;const id=crypto.randomUUID();requests.set(form,{signature,id});return id;}
function scopeText(row){return row.scope==='PLATFORM'?'전체 소모임 광고 영역':row.roomName||'지정 소모임';}
function meta(row){const line=node('div',undefined,'meta');line.append(node('span',labels[row.kind]||row.kind,'tag'),node('span',scopeText(row),'tag'));const slots={MAIN:'메인 광고',TOP:'상단 광고',GROUP:'그룹 광고',SPONSOR:'스폰서 배너'};if(Object.hasOwn(slots,row.placement))line.append(node('span','희망 위치 · '+slots[row.placement],'tag'));if(row.status)line.append(node('span',labels[row.status]||row.status,'tag status-'+row.status));return line;}
function safeDestination(value){try{const u=new URL(value);if(u.protocol==='https:'&&!u.username&&!u.password)return u.href;}catch{}return null;}
function formLabel(text,control){const label=node('label',text);label.append(control);return label;}
function input(name,type,value){const el=node('input');el.name=name;el.type=type;el.required=true;if(value)el.value=value;return el;}
async function mutate(form,operation,payload){
  if(busy||!hasAdminAccess())return;
  const run=++generation;loading=false;lock(true);message('저장하고 있습니다.');
  try{
    const result=await communityAdminRequest(operation,{requestId:commandKey(form,operation,payload),...payload});
    if(run!==generation||!hasAdminAccess())return;
    const receipt=operation==='decide_commercial'?result?.application:result?.grant;
    if(!validId(receipt?.id))throw Error('저장 결과를 확인하지 못했습니다. 목록을 다시 확인해 주세요.');
    requests.delete(form);const refreshed=await load();if(hasAdminAccess())message(refreshed?'저장했습니다. 최신 신청과 권한을 다시 불러왔습니다.':'저장은 완료됐지만 목록을 다시 불러오지 못했습니다. 새로고침해 주세요.');
  }catch(error){if(run===generation&&hasAdminAccess())message(error.message||'저장하지 못했습니다. 같은 내용으로 다시 시도해 주세요.');}
  finally{lock(false);}
}
function renderRequests(){
  const host=by('request-list');host.replaceChildren();const filter=by('request-filter').value;
  const rows=(data?.requests||[]).filter(row=>filter==='ALL'||row.status===filter);
  if(!rows.length){empty(host,filter==='PENDING'?'승인 대기 중인 신청이 없습니다.':'해당 상태의 신청이 없습니다.');return;}
  for(const row of rows){
    if(!validId(row.id))continue;
    const card=node('article',undefined,'card');card.append(node('h3',row.enterpriseName||'기업 신청'),meta(row),node('h4',row.title||''),node('p',row.description||''),node('time',date(row.createdAt)));
    const destination=safeDestination(row.destinationUrl);if(destination){const link=node('a','신청한 연결 페이지 확인');link.href=destination;link.target='_blank';link.rel='noopener noreferrer';const line=node('p');line.append(link);card.append(line);}
    if(row.reason)card.append(node('p','처리 사유: '+row.reason,'feedback'));
    if(row.status==='PENDING'){
      const form=node('form',undefined,'form-grid review-form');const select=node('select');select.name='decision';
      for(const [value,label]of [['APPROVE','승인하고 권한 부여'],['REJECT','반려']]){const o=node('option',label);o.value=value;select.append(o);}
      const expires=input('expiresDate','date',endDefault());const expiryLabel=formLabel('종료일 · 한국 시간',expires);
      const reason=node('textarea');reason.name='reason';reason.rows=2;reason.maxLength=500;reason.required=true;reason.placeholder='판단 사유와 적용 조건을 적어 주세요.';const reasonLabel=formLabel('처리 사유',reason);reasonLabel.className='wide';
      const button=node('button','심사 결과 저장','primary');button.type='submit';form.append(formLabel('심사 결과',select),expiryLabel,reasonLabel,button);
      select.addEventListener('change',()=>{expiryLabel.hidden=select.value==='REJECT';expires.required=select.value==='APPROVE';});
      form.addEventListener('submit',e=>{e.preventDefault();const payload={applicationId:row.id,decision:select.value,reason:reason.value.trim()};if(select.value==='APPROVE')payload.expiresAt=new Date(expires.value+'T23:59:59+09:00').toISOString();void mutate(form,'decide_commercial',payload);});
      card.append(form);
    }
    host.append(card);
  }
}
function renderGrants(){
  const host=by('grant-list');host.replaceChildren();const rows=data?.grants||[];
  if(!rows.length){empty(host,'부여한 공동구매·광고 권한이 없습니다.');return;}
  for(const row of rows){
    if(!validId(row.id))continue;const active=!row.revokedAt&&new Date(row.expiresAt).getTime()>Date.now();
    const card=node('article',undefined,'card');card.append(node('h3',row.enterpriseName||'기업'),meta(row),node('p',row.revokedAt?'회수됨':active?'이용 가능':'기간 만료'),node('p','종료: '+date(row.expiresAt)));
    if(active){const form=node('form',undefined,'form-grid');const reason=input('reason','text');reason.maxLength=500;reason.placeholder='회수 사유';const btn=node('button','권한 회수','danger');btn.type='submit';form.append(formLabel('회수 사유',reason),btn);form.addEventListener('submit',e=>{e.preventDefault();void mutate(form,'revoke_commercial',{grantId:row.id,reason:reason.value.trim()});});card.append(form);}
    host.append(card);
  }
}
function syncScope(){const form=by('direct-grant'),scope=form.elements.scope;scope.querySelector('[value="PLATFORM"]').disabled=['GROUP_BUY','SPONSOR'].includes(form.elements.kind.value);if(['GROUP_BUY','SPONSOR'].includes(form.elements.kind.value))scope.value='ROOM';const room=scope.value==='ROOM';by('direct-room-label').hidden=!room;form.elements.roomId.required=room;}
function renderDirect(){const form=by('direct-grant');for(const [name,rows,idKey]of [['enterpriseId',data?.enterprises||[],'enterpriseId'],['roomId',data?.rooms||[],'roomId']]){const select=form.elements[name],previous=select.value;select.replaceChildren();const blank=node('option',name==='enterpriseId'?'기업 선택':'소모임 선택');blank.value='';select.append(blank);for(const row of rows){if(!validId(row[idKey]))continue;const option=node('option',row.name);option.value=row[idKey];select.append(option);}select.value=previous;}if(!form.elements.expiresDate.value)form.elements.expiresDate.value=endDefault();syncScope();}
async function load(){
  if(loading||!hasAdminAccess())return false;const run=++generation;loading=true;message('신청과 권한을 확인하고 있습니다.');
  try{const next=await communityAdminRequest('admin_commercial_overview',{});if(run!==generation||!hasAdminAccess())return;
    if(!Array.isArray(next.requests)||!Array.isArray(next.grants)||!Array.isArray(next.enterprises)||!Array.isArray(next.rooms))throw Error('목록 응답을 확인할 수 없습니다.');data=next;renderRequests();renderGrants();renderDirect();by('more-requests').hidden=!validId(next.nextCursor);message('최신 신청과 권한을 불러왔습니다.');return true;
  }catch(error){if(run===generation&&hasAdminAccess()){data=null;empty(by('request-list'),'목록을 다시 불러와 주세요.');empty(by('grant-list'),'목록을 다시 불러와 주세요.');message(error.message||'목록을 확인하지 못했습니다.');}}
  finally{if(run===generation)loading=false;}
  return false;
}
async function loadMore(){
  if(loading||busy||!hasAdminAccess()||!validId(data?.nextCursor))return;
  const cursor=data.nextCursor,run=++generation;loading=true;by('more-requests').disabled=true;
  try{const next=await communityAdminRequest('admin_commercial_overview',{cursor});if(run!==generation||!hasAdminAccess())return;
    if(!Array.isArray(next.requests))throw Error('이전 신청을 확인하지 못했습니다.');
    const merged=new Map(data.requests.map(row=>[row.id,row]));for(const row of next.requests)merged.set(row.id,row);
    data={...data,requests:[...merged.values()],nextCursor:next.nextCursor};renderRequests();by('more-requests').hidden=!validId(next.nextCursor);message('이전 신청을 추가로 불러왔습니다.');
  }catch(error){if(run===generation&&hasAdminAccess())message(error.message||'이전 신청을 확인하지 못했습니다.');}
  finally{if(run===generation)loading=false;by('more-requests').disabled=busy;}
}
document.querySelectorAll('[data-tab]').forEach(button=>button.addEventListener('click',()=>{document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));document.querySelectorAll('.tab-panel').forEach(p=>p.hidden=p.id!==button.dataset.tab);}));
by('refresh').addEventListener('click',()=>void load());by('request-filter').addEventListener('change',renderRequests);
by('more-requests').addEventListener('click',()=>void loadMore());
by('direct-grant').elements.kind.addEventListener('change',syncScope);by('direct-grant').elements.scope.addEventListener('change',syncScope);
by('direct-grant').addEventListener('submit',event=>{event.preventDefault();const form=event.currentTarget,f=form.elements;const payload={enterpriseId:f.enterpriseId.value,kind:f.kind.value,scope:f.scope.value,reason:f.reason.value.trim(),expiresAt:new Date(f.expiresDate.value+'T23:59:59+09:00').toISOString()};if(payload.scope==='ROOM')payload.roomId=f.roomId.value;void mutate(form,'grant_commercial',payload);});
window.addEventListener('doctorpet-admin-access',event=>{if(event.detail?.allowed)void load();else clear();});
window.addEventListener('pagehide',clear);
void ready.then(allowed=>{if(allowed)void load();});
