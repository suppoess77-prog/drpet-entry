import {STAFF_SITE_ROOT} from '../login/staff-homepage-contract.mjs?v=20261124-service-completion2';
const profileKeys=['PROFILE_EDIT','PROFILE_PUBLISH'];
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x);
const equalPermissions=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&[...a].sort().join() === [...b].sort().join();
const kstInput=iso=>{const time=Date.parse(iso);return Number.isFinite(time)?new Date(time+9*3600000).toISOString().slice(0,16):'';};
const failText=e=>e?.status===503?'홈페이지 직원 위임 연결을 준비 중입니다.':(e?.status===401 && e.authRequired !== false)?'로그인이 만료됐습니다. 다시 로그인해 주세요.':e?.status===403?'현재 원장 권한과 직원의 소속을 다시 확인해 주세요.':e?.status===409?'권한 또는 위임 상태가 변경되었습니다. 직원 목록을 새로고침해 주세요.':'처리 결과를 확인하지 못했습니다. 같은 요청으로 다시 확인할 수 있습니다.';

export async function mountStaffHomepageEntry({host,client,organization,personId,isCurrent,signal}){
  if(organization?.type!=='HOSPITAL'||organization.role==='OWNER'||!uuid(personId)||!profileKeys.some(k=>organization.permissions?.includes(k)))return;
  const authId=client.accountId;
  try{
    const response=await client.featureRequest('homepage_staff',STAFF_SITE_ROOT+'/site/context',{signal});
    if(!isCurrent()||!client.signedIn||client.accountId!==authId||signal?.aborted||!host.isConnected)return;
    if(response?.schema!=='DP_STAFF_SITE_CONTEXT_V1'||!Array.isArray(response.contexts))return;
    const targets=response.contexts.filter(s=>s.hospitalId===organization.hospitalId&&s.actorPersonId===personId&&uuid(s.roomId)&&uuid(s.approvalId)&&s.permissions&&(s.permissions.edit===true||s.permissions.publish===true));
    if(targets.length!==1)return;const target=targets[0],a=host.ownerDocument.createElement('a');
    a.href='/unified-1225/clinic-staff-site/?'+new URLSearchParams({hospitalId:target.hospitalId,roomId:target.roomId,approvalId:target.approvalId});a.textContent='위임받은 병원 홈페이지 관리';a.className='nw-button';host.append(a);
  }catch{/* An unavailable or revoked delegation never creates a working-service link. */}
}

export function mountHomepageDelegation({host,client,organization,member,request,isCurrent,signal,onDone}) {
  if(organization?.type!=='HOSPITAL'||organization.role!=='OWNER'||!organization.permissions?.includes('TEAM_MANAGE')||member?.role==='OWNER'||member?.status!=='ACTIVE'||!uuid(member.personId)||!uuid(organization.hospitalId))return null;
  const doc=host.ownerDocument,details=doc.createElement('details');host.append(details);
  const add=(tag,text,parent=details)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;parent.append(n);return n;};
  add('summary','홈페이지 편집·공개 위임');
  const feedback=add('p','원장님이 위임할 업무와 종료 시각을 직접 선택합니다.');feedback.setAttribute('role','status');
  const body=add('div');let loading=false,loaded=false,busy=false,pending=null,currentScope=null,currentApproval=null;
  const authId=client.accountId;
  const active=()=>isCurrent()&&client.signedIn&&client.accountId===authId&&!signal?.aborted&&details.isConnected;
  async function api(path,options={}){const r=await client.featureRequest('homepage_staff',STAFF_SITE_ROOT+path,{...options,signal});if(!active())throw new DOMException('화면 변경','AbortError');return r;}
  async function load(){
    if(!active()||loading||loaded)return;loading=true;feedback.textContent='현재 병원과 직원 위임 상태를 확인하고 있습니다.';
    try{
      const account=await client.status();if(!active())return;
      const rooms=(account?.rooms??[]).filter(r=>r.room_type==='HOSPITAL_PRIVATE'&&r.hospital_id===organization.hospitalId&&r.membership_role==='OWNER');
      if(rooms.length!==1||!uuid(rooms[0].id)||!uuid(account.personId))throw Object.assign(Error('OWNER_REQUIRED'),{status:403});
      const target={hospitalId:organization.hospitalId,roomId:rooms[0].id};
      const response=await api('/delegations?'+new URLSearchParams(target)),data=response?.data;
      if(response?.schema!=='DP_STAFF_DELEGATIONS_V1'||data?.actorAuthId!==authId||data.ownerPersonId!==account.personId||data.hospitalId!==target.hospitalId||data.roomId!==target.roomId||data.organizationId!==organization.organizationId||!uuid(data.siteId)||!Array.isArray(data.staff)||!Number.isFinite(Date.parse(data.maxExpiresAt)))throw Error('DELEGATION_RESPONSE_INVALID');
      const matches=data.staff.filter(m=>m.personId===member.personId);if(matches.length!==1)throw Object.assign(Error('STAFF_REQUIRED'),{status:403});
      const approval=matches[0].approval;
      if(approval!==null&&(!uuid(approval?.approvalId)||!Array.isArray(approval.permissions)||approval.permissions.some(k=>!profileKeys.includes(k))||approval.state!=='APPROVED'))throw Error('DELEGATION_RESPONSE_INVALID');
      currentScope={...target,ownerPersonId:data.ownerPersonId,siteId:data.siteId,maxExpiresAt:data.maxExpiresAt};currentApproval=approval;loaded=true;render();
    }catch(e){if(e.name!=='AbortError'&&active())feedback.textContent=failText(e);}finally{loading=false;}
  }
  function checkReceipt(r,command){
    if(r?.schema!=='DP_STAFF_DELEGATION_RECEIPT_V1'||r.operation!==command.operation||r.requestKey!==command.requestKey||r.personId!==member.personId||r.ownerPersonId!==currentScope.ownerPersonId||r.hospitalId!==currentScope.hospitalId||r.roomId!==currentScope.roomId||r.siteId!==currentScope.siteId||!uuid(r.approvalId)||r.reason!==command.reason)throw Error('DELEGATION_RECEIPT_INVALID');
    if(command.operation==='GRANT'&&(r.state!=='APPROVED'||!equalPermissions(r.permissions,command.permissions)||Date.parse(r.expiresAt)!==Date.parse(command.expiresAt)))throw Error('DELEGATION_RECEIPT_INVALID');
    if(command.operation==='REVOKE'&&(r.state!=='REVOKED'||r.approvalId!==command.approvalId))throw Error('DELEGATION_RECEIPT_INVALID');
  }
  function render(){
    body.replaceChildren();
    feedback.textContent=currentApproval?'현재 홈페이지 위임이 있습니다. 변경할 업무와 종료 시각을 확인해 주세요.':'현재 홈페이지 위임이 없습니다.';
    const form=add('form',undefined,body);form.className='org-form';const fields=add('fieldset',undefined,form);add('legend','홈페이지 업무',fields);
    const checks=new Map();
    for(const [key,label]of[['PROFILE_EDIT','홈페이지 내용 편집'],['PROFILE_PUBLISH','홈페이지 공개·공개 철회']]){const l=add('label',label,fields),input=add('input',undefined,l);input.type='checkbox';input.checked=currentApproval?.permissions.includes(key)??false;input.disabled=!organization.permissions.includes(key);checks.set(key,input);}
    const endLabel=add('label','위임 종료 시각 (한국 시간)',fields),expires=add('input',undefined,endLabel);expires.type='datetime-local';expires.value=currentApproval?kstInput(currentApproval.expiresAt):'';expires.max=kstInput(new Date(Math.min(Date.parse(currentScope.maxExpiresAt),Date.now()+365*86400000)).toISOString());
    const whyLabel=add('label','변경 사유',fields),reason=add('input',undefined,whyLabel);reason.required=true;reason.maxLength=500;
    add('p','편집과 공개는 별도 권한입니다. 모두 해제하면 홈페이지 위임을 종료합니다. 직원의 개인 계정과 자료는 유지됩니다.',fields);
    const submit=add('button','홈페이지 위임 저장',form);submit.type='submit';
    form.addEventListener('submit',async event=>{
      event.preventDefault();if(!active()||busy||!form.reportValidity())return;
      if(!pending){
        const permissions=[...checks].filter(([,c])=>c.checked).map(([key])=>key),why=reason.value.trim();
        if(!why)return;
        const newPermissions=[...new Set([...(member.permissions??[]).filter(k=>!profileKeys.includes(k)),...permissions])];
        let command=null;
        if(permissions.length){
          if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(expires.value)){feedback.textContent='위임 종료 시각을 선택해 주세요.';return;}
          const parsed=Date.parse(expires.value+':00+09:00');
          if(!Number.isFinite(parsed)||kstInput(new Date(parsed).toISOString())!==expires.value){feedback.textContent='유효한 종료 날짜와 시간을 선택해 주세요.';return;}
          const expiresAt=new Date(parsed).toISOString();
          if(Date.parse(expiresAt)<=Date.now()||Date.parse(expiresAt)>Date.parse(currentScope.maxExpiresAt)||Date.parse(expiresAt)>Date.now()+365*86400000){feedback.textContent='허용된 기간 안에서 앞으로의 종료 시각을 선택해 주세요.';return;}
          command={operation:'GRANT',hospitalId:currentScope.hospitalId,roomId:currentScope.roomId,personId:member.personId,permissions,expiresAt,requestKey:crypto.randomUUID(),expectedApprovalId:currentApproval?.approvalId??null,reason:why};
        }else if(currentApproval)command={operation:'REVOKE',hospitalId:currentScope.hospitalId,roomId:currentScope.roomId,approvalId:currentApproval.approvalId,requestKey:crypto.randomUUID(),reason:why};
        const needsOrg=!equalPermissions(newPermissions,member.permissions??[]);
        if(!command&&!needsOrg){feedback.textContent='변경할 홈페이지 위임이 없습니다.';return;}
        pending={command,org:needsOrg?{organizationId:organization.organizationId,personId:member.personId,expectedVersion:member.version,title:member.title??'',permissions:newPermissions,reason:why,requestId:crypto.randomUUID()}:null,orgDone:!needsOrg,delegationDone:!command};
      }
      busy=true;fields.disabled=submit.disabled=true;feedback.textContent='홈페이지 위임을 처리하고 있습니다.';
      try{
        // Removing delegated authority happens first. Adding it happens only after
        // the owner's explicit ordinary organization grant has been committed.
        if(pending.command?.operation==='REVOKE'&&!pending.delegationDone){const result=await api('/delegations',{method:'POST',body:pending.command});checkReceipt(result,pending.command);pending.delegationDone=true;}
        if(!pending.orgDone){await request('org_member_update',pending.org);if(!active())return;pending.orgDone=true;}
        if(!pending.delegationDone){const result=await api('/delegations',{method:'POST',body:pending.command});checkReceipt(result,pending.command);pending.delegationDone=true;}
        pending=null;feedback.textContent='홈페이지 위임을 저장했습니다.';await onDone();
      }catch(e){if(e.name!=='AbortError'&&active()){feedback.textContent=failText(e);submit.textContent='같은 위임 요청 다시 확인';}}
      finally{busy=false;if(active()){submit.disabled=false;if(!pending)fields.disabled=false;}}
    });
  }
  details.addEventListener('toggle',()=>{if(details.open)void load();});return details;
}
